-- One row per study: feeds the "prevalence by publication year" scatter plot
-- (x = year, y = prevalence, size = sample size) and the region / year filters.
SELECT
  year_published,
  country,
  region,
  prevalence_per_1000,
  ci_lower,
  ci_upper,
  sample_size,
  author,
  title,
  publication_link
FROM ask_your_data.autism_prevalence
ORDER BY year_published;
