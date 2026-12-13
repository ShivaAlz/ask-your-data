-- How reported prevalence changed by decade of publication, per region (line / grouped bar).
SELECT
  region,
  (year_published / 10) * 10                     AS decade,
  COUNT(*)                                       AS studies,
  SUM(prevalence_per_1000)                       AS prevalence_sum,
  ROUND(AVG(prevalence_per_1000), 2)             AS avg_prevalence_per_1000,
  ROUND(approx_percentile(prevalence_per_1000, 0.5), 2) AS median_prevalence_per_1000
FROM ask_your_data.autism_prevalence
GROUP BY region, (year_published / 10) * 10
ORDER BY decade, region;
