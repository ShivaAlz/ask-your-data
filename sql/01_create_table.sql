-- Run these in the Athena query editor (region eu-central-1), one statement at a time.

CREATE DATABASE IF NOT EXISTS ask_your_data;

-- All columns are STRING for now: the raw CSV has empty cells and text like "0.32 - 0.62".
-- We cast to numbers in queries (TRY_CAST) and will build a clean typed table later.
CREATE EXTERNAL TABLE IF NOT EXISTS ask_your_data.autism_prevalence_raw (
  author                       STRING,
  title                        STRING,
  year_published               STRING,
  country                      STRING,
  area                         STRING,
  age_range                    STRING,
  study_years                  STRING,
  case_identification_method   STRING,
  case_criterion               STRING,
  sample_size                  STRING,
  number_of_cases              STRING,
  prevalence_per_1000          STRING,
  confidence_interval          STRING,
  male_female_ratio            STRING,
  white_hispanic_ratio         STRING,
  white_black_ratio            STRING,
  diagnosis_age_range_months   STRING,
  diagnosis_mean_age_months    STRING,
  diagnosis_median_age_months  STRING,
  iq_below_70_pct              STRING,
  adaptive_below_70_pct        STRING,
  nonverbal_pct                STRING,
  cooccurring_conditions_pct   STRING,
  autism_types_included        STRING,
  publication_link             STRING,
  cdc_calculated_values        STRING
)
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES ('separatorChar' = ',', 'quoteChar' = '"')
LOCATION 's3://ask-your-data-shiva-2026/autism_prevalence/'
TBLPROPERTIES ('skip.header.line.count' = '1');
