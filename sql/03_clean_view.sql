-- Clean view on top of the raw table: real number types, fixed country typos,
-- a world region, study start/end year, and the confidence interval split in two.
-- The raw CSV stays untouched in S3; this view is what the dashboard and the Ask page query.

CREATE OR REPLACE VIEW ask_your_data.autism_prevalence AS
WITH fixed AS (
  SELECT
    r.*,
    CASE TRIM(r.country)
      WHEN 'United Kindgom'        THEN 'United Kingdom'
      WHEN 'United Kindgon'        THEN 'United Kingdom'
      WHEN 'Korea'                 THEN 'South Korea'
      WHEN 'Basque Country, Spain' THEN 'Spain'
      ELSE TRIM(r.country)
    END AS country_clean,
    -- CI cells look like "0.32 - 0.62", with a few typos ("15.1 - 15. 7", "7.2 - 8;7")
    REPLACE(REPLACE(r.confidence_interval, ' ', ''), ';', '.') AS ci_text,
    regexp_extract_all(r.study_years, '\d{4}') AS study_year_list
  FROM ask_your_data.autism_prevalence_raw r
)
SELECT
  author,
  title,
  TRY_CAST(year_published AS INTEGER)                       AS year_published,
  country_clean                                             AS country,
  CASE
    WHEN country_clean IN ('England', 'Scotland', 'Wales', 'United Kingdom', 'Ireland',
                           'Denmark', 'Sweden', 'Norway', 'Finland', 'Iceland', 'Germany',
                           'France', 'Spain', 'Portugal', 'Italy', 'Greece', 'Poland')
      THEN 'Europe'
    WHEN country_clean IN ('USA', 'Canada')
      THEN 'North America'
    WHEN country_clean IN ('Mexico', 'Venezuela', 'Brazil', 'Ecuador', 'Caribbean')
      THEN 'Latin America & Caribbean'
    WHEN country_clean IN ('Iran', 'Oman', 'United Arab Emirates', 'Bahrain', 'Qatar',
                           'Saudi Arabia', 'Lebanon', 'Israel')
      THEN 'Middle East'
    WHEN country_clean IN ('India', 'Nepal', 'Bangladesh', 'Sri Lanka')
      THEN 'South Asia'
    WHEN country_clean IN ('China', 'Japan', 'Taiwan', 'South Korea', 'Vietnam', 'Indonesia')
      THEN 'East & Southeast Asia'
    WHEN country_clean IN ('Nigeria', 'Uganda')
      THEN 'Africa'
    WHEN country_clean IN ('Australia')
      THEN 'Oceania'
    ELSE 'Other'
  END                                                       AS region,
  area,
  age_range,
  study_years,
  TRY_CAST(element_at(study_year_list, 1)  AS INTEGER)      AS study_start_year,
  TRY_CAST(element_at(study_year_list, -1) AS INTEGER)      AS study_end_year,
  case_identification_method,
  case_criterion,
  TRY_CAST(sample_size AS BIGINT)                           AS sample_size,
  TRY_CAST(number_of_cases AS BIGINT)                       AS number_of_cases,
  TRY_CAST(prevalence_per_1000 AS DOUBLE)                   AS prevalence_per_1000,
  TRY_CAST(regexp_extract(ci_text, '^([0-9.]+)-', 1) AS DOUBLE) AS ci_lower,
  TRY_CAST(regexp_extract(ci_text, '-([0-9.]+)$', 1) AS DOUBLE) AS ci_upper,
  TRY_CAST(male_female_ratio AS DOUBLE)                     AS male_female_ratio,
  TRY_CAST(iq_below_70_pct AS DOUBLE)                       AS iq_below_70_pct,
  autism_types_included,
  publication_link
FROM fixed;
