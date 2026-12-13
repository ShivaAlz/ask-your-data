-- Studies and average prevalence per country (bar chart).
-- prevalence_sum lets the frontend recompute averages after filtering by region.
SELECT
  region,
  country,
  COUNT(*)                          AS studies,
  SUM(prevalence_per_1000)          AS prevalence_sum,
  ROUND(AVG(prevalence_per_1000), 2) AS avg_prevalence_per_1000,
  SUM(sample_size)                  AS total_sample_size
FROM ask_your_data.autism_prevalence
GROUP BY region, country
ORDER BY studies DESC;
