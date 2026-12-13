"""What explains the differences between autism prevalence studies?

Reads  data/analysis/features.csv  (from prepare_features.py)
Writes data/analysis/model_results.json and web/public/data/model.json

The target is log(prevalence per 1,000), because study results span three
orders of magnitude and the effects are multiplicative ("2x higher").

Three questions, three steps:
1. How well can study features predict the reported prevalence at all?
   Repeated 5-fold cross-validation, a linear model against gradient boosting
   and a baseline that always guesses the mean.
2. How much does each factor add? Drop one factor group, refit, and measure
   how much cross-validated R² is lost. Factors that overlap (year and
   diagnostic criterion do) share credit, so the loss is a lower bound.
3. How big is each effect? An OLS fit on all studies, reported as
   "times higher than the reference group, with everything else held fixed".
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import KFold, RepeatedKFold, cross_val_predict, cross_validate
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data/analysis/features.csv"
RESULTS = ROOT / "data/analysis/model_results.json"
WEB_RESULTS = ROOT / "web/public/data/model.json"

TARGET = "log_prevalence"
NUMERIC = ["year_published", "log_sample_size", "age_min", "age_max"]
CATEGORICAL = ["criterion_group", "method_group", "region"]

# Columns that belong to one factor, so dropping a factor drops all of them.
FACTORS = {
    "Publication year": ["year_published"],
    "Diagnostic criterion": ["criterion_group"],
    "How cases were found": ["method_group"],
    "Region": ["region"],
    "Sample size": ["log_sample_size"],
    "Age of children": ["age_min", "age_max"],
}

CV = RepeatedKFold(n_splits=5, n_repeats=20, random_state=7)


def make_linear(numeric: list[str], categorical: list[str]):
    columns = ColumnTransformer([
        ("num", make_pipeline(SimpleImputer(strategy="median"), StandardScaler()), numeric),
        ("cat", OneHotEncoder(handle_unknown="ignore", drop="first"), categorical),
    ])
    return make_pipeline(columns, RidgeCV(alphas=np.logspace(-2, 3, 30)))


def make_boosting(numeric: list[str], categorical: list[str]):
    columns = ColumnTransformer([
        ("num", "passthrough", numeric),
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical),
    ])
    # Small trees and strong regularisation: there are only about 190 rows.
    booster = HistGradientBoostingRegressor(
        max_depth=3, learning_rate=0.05, max_iter=200, min_samples_leaf=10,
        l2_regularization=1.0, random_state=7,
    )
    return make_pipeline(columns, booster)


def cross_validated(model, X: pd.DataFrame, y: pd.Series) -> dict:
    scores = cross_validate(model, X, y, cv=CV, scoring=("r2", "neg_mean_absolute_error"))
    r2 = scores["test_r2"]
    mae = -scores["test_neg_mean_absolute_error"]
    return {
        "r2": round(float(r2.mean()), 3),
        "r2_sd": round(float(r2.std()), 3),
        # On the log scale, exp(MAE) reads as "typically off by a factor of N".
        "typical_factor_off": round(float(np.exp(mae.mean())), 2),
    }


def compare_models(X: pd.DataFrame, y: pd.Series) -> dict:
    return {
        "Always guess the average": cross_validated(DummyRegressor(), X, y),
        "Year only (linear)": cross_validated(make_linear(["year_published"], []), X, y),
        "Linear, all factors": cross_validated(make_linear(NUMERIC, CATEGORICAL), X, y),
        "Gradient boosting, all factors": cross_validated(make_boosting(NUMERIC, CATEGORICAL), X, y),
    }


def factor_contributions(X: pd.DataFrame, y: pd.Series, full_r2: float) -> list[dict]:
    rows = []
    for factor, columns in FACTORS.items():
        numeric = [c for c in NUMERIC if c not in columns]
        categorical = [c for c in CATEGORICAL if c not in columns]
        without = cross_validated(make_linear(numeric, categorical), X, y)
        alone = cross_validated(
            make_linear([c for c in columns if c in NUMERIC], [c for c in columns if c in CATEGORICAL]), X, y,
        )
        rows.append({
            "factor": factor,
            "r2_alone": alone["r2"],
            "r2_lost_when_dropped": round(full_r2 - without["r2"], 3),
        })
    return sorted(rows, key=lambda row: row["r2_lost_when_dropped"], reverse=True)


REFERENCES = {
    "criterion_group": "DSM-IV",
    "method_group": "Health, school or service records",
    "region": "Europe",
}


def fit_ols(data: pd.DataFrame):
    terms = " + ".join(f"C({col}, Treatment({ref!r}))" for col, ref in REFERENCES.items())
    return smf.ols(f"{TARGET} ~ year_published + log_sample_size + {terms}", data).fit()


def coefficients(fit) -> dict:
    """The OLS fit on the log scale, so the page can predict any combination."""
    levels: dict[str, dict[str, float]] = {col: {ref: 0.0} for col, ref in REFERENCES.items()}
    for name, value in fit.params.items():
        if "[T." in name:
            column = name.split(",")[0].removeprefix("C(")
            levels[column][name.split("[T.")[1].rstrip("]")] = round(float(value), 4)
    return {
        "intercept": round(float(fit.params["Intercept"]), 4),
        "year_published": round(float(fit.params["year_published"]), 4),
        "log_sample_size": round(float(fit.params["log_sample_size"]), 4),
        "levels": levels,
        "residual_sd": round(float(np.sqrt(fit.mse_resid)), 4),
    }


def held_out_predictions(data: pd.DataFrame) -> list[dict]:
    """Each study's prediction from a model that never saw it (one 5-fold run)."""
    X = data[NUMERIC + CATEGORICAL]
    predicted = cross_val_predict(make_linear(NUMERIC, CATEGORICAL), X, data[TARGET], cv=KFold(5, shuffle=True, random_state=7))
    return [
        {
            "author": row.author,
            "year": int(row.year_published),
            "country": row.country,
            "region": row.region,
            "sample_size": int(row.sample_size),
            "criterion_group": row.criterion_group,
            "method_group": row.method_group,
            "actual": round(float(row.prevalence_per_1000), 2),
            "predicted": round(float(np.exp(p)), 2),
        }
        for row, p in zip(data.itertuples(), predicted)
    ]


def effect_sizes(fit, data: pd.DataFrame) -> list[dict]:
    ci = fit.conf_int()
    rows = []
    for name in fit.params.index:
        if name == "Intercept":
            continue
        if name == "year_published":
            factor, level, reference = "Publication year", "One year later", "the year before"
        elif name == "log_sample_size":
            factor, level, reference = "Sample size", "10 times larger study", "a study 10 times smaller"
        else:
            column = name.split(",")[0].removeprefix("C(")
            factor = {"criterion_group": "Diagnostic criterion", "method_group": "How cases were found", "region": "Region"}[column]
            level = name.split("[T.")[1].rstrip("]")
            reference = REFERENCES[column]
        rows.append({
            "factor": factor,
            "level": level,
            "reference": reference,
            "times": round(float(np.exp(fit.params[name])), 2),
            "low": round(float(np.exp(ci.loc[name, 0])), 2),
            "high": round(float(np.exp(ci.loc[name, 1])), 2),
            "p": round(float(fit.pvalues[name]), 3),
            "studies": int((data[column] == level).sum()) if factor not in ("Publication year", "Sample size") else len(data),
        })
    return rows


def main() -> None:
    data = pd.read_csv(SOURCE).dropna(subset=["log_sample_size"])
    X, y = data[NUMERIC + CATEGORICAL], data[TARGET]

    models = compare_models(X, y)
    full_r2 = models["Linear, all factors"]["r2"]
    fit = fit_ols(data)
    results = {
        "studies": len(data),
        "studies_left_out": "15 studies without a sample size",
        "cv": "5-fold cross-validation, repeated 20 times",
        "target": "log of prevalence per 1,000",
        "models": models,
        "factors": factor_contributions(X, y, full_r2),
        "effects": effect_sizes(fit, data),
        "coefficients": coefficients(fit),
        "predictions": held_out_predictions(data),
    }

    for path in (RESULTS, WEB_RESULTS):
        path.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: results[k] for k in ("models", "factors")}, indent=2))


if __name__ == "__main__":
    main()
