-- Do small and large studies report different prevalence? (bar chart by sample size band)
SELECT
  region,
  CASE
    WHEN sample_size IS NULL     THEN 'unknown'
    WHEN sample_size < 10000     THEN '< 10k'
    WHEN sample_size < 100000    THEN '10k - 100k'
    WHEN sample_size < 1000000   THEN '100k - 1M'
    ELSE '1M+'
  END                                   AS sample_size_band,
  COUNT(*)                              AS studies,
  SUM(prevalence_per_1000)              AS prevalence_sum,
  ROUND(AVG(prevalence_per_1000), 2)    AS avg_prevalence_per_1000
FROM ask_your_data.autism_prevalence
GROUP BY 1, 2
ORDER BY 1, 2;
