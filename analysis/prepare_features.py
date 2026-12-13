"""Turn the clean study table into model features.

Reads  data/analysis/studies_clean.csv  (export of ask_your_data.autism_prevalence)
Writes data/analysis/features.csv

The free-text columns are grouped by hand-written rules. Each rule is a regex on
the lower-cased text, so the grouping can be checked line by line.
"""

import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data/analysis/studies_clean.csv"
TARGET = ROOT / "data/analysis/features.csv"


def has(pattern: str, text: str) -> bool:
    return re.search(pattern, text) is not None


# Order matters: a study that lists several criteria lands in the first group
# that matches. Questionnaires and records decide who is counted more than the
# manual named next to them, so they come first.
CRITERION_RULES = [
    ("Parent or self report", r"parental report|self-report|survey \(phone\)|aq-10|m-chat"),
    ("Services or school records", r"special education|autism.specific services|billing codes|department of education|government services"),
    ("DSM-5", r"dsm-5"),
    ("DSM-IV", r"d[sm]{2}-iv"),
    ("ICD-10", r"icd-10"),
    ("DSM-III or ICD-9", r"dsm-iii|icd-9|icd-8"),
    ("Kanner or Rutter", r"kanner|rutter"),
]
CRITERION_FALLBACK = "Clinical judgement or autism test"


def criterion_group(text: str) -> str:
    text = text.lower()
    for group, pattern in CRITERION_RULES:
        if has(pattern, text):
            return group
    return CRITERION_FALLBACK


def method_group(text: str) -> str:
    text = text.lower()
    survey = has(r"survey|parent interview|parental report|screening", text)
    registry = has(r"registry|census", text)
    records = has(r"records|administra|insurance|education data|referral|media", text)
    if survey and not (registry or records):
        return "Survey only"
    if survey:
        return "Survey plus records"
    if registry and not records:
        return "Registry"
    return "Health, school or service records"


def age_bounds(text: object) -> tuple[float, float]:
    if not isinstance(text, str):
        return (np.nan, np.nan)
    numbers = [float(n) for n in re.findall(r"\d+(?:\s?\.\d+)?", text.replace(" .", "."))]
    if not numbers:
        return (np.nan, np.nan)
    if "≥" in text:
        return (numbers[0], np.nan)
    return (min(numbers), max(numbers))


def main() -> None:
    studies = pd.read_csv(SOURCE)

    features = pd.DataFrame({
        "author": studies["author"],
        "year_published": studies["year_published"],
        "region": studies["region"],
        "country": studies["country"],
        "sample_size": studies["sample_size"],
        "prevalence_per_1000": studies["prevalence_per_1000"],
        "criterion_raw": studies["case_criterion"],
        "criterion_group": studies["case_criterion"].map(criterion_group),
        "uses_autism_test": studies["case_criterion"].str.lower().str.contains(r"adi|ados|cars|disco|k-sads|kiddie|abc\)"),
        "method_raw": studies["case_identification_method"],
        "method_group": studies["case_identification_method"].map(method_group),
        "age_raw": studies["age_range"],
    })
    bounds = studies["age_range"].map(age_bounds)
    features["age_min"] = [lo for lo, _ in bounds]
    features["age_max"] = [hi for _, hi in bounds]
    features["includes_adults"] = features["age_max"] >= 18
    features["log_prevalence"] = np.log(features["prevalence_per_1000"])
    features["log_sample_size"] = np.log10(features["sample_size"])

    features.to_csv(TARGET, index=False)
    print(f"wrote {len(features)} rows to {TARGET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
