-- First query: how many studies per country, and their average prevalence per 1,000.
SELECT
  country,
  COUNT(*)                                                    AS studies,
  ROUND(AVG(TRY_CAST(prevalence_per_1000 AS DOUBLE)), 2)      AS avg_prevalence_per_1000
FROM ask_your_data.autism_prevalence_raw
GROUP BY country
ORDER BY studies DESC
LIMIT 10;
