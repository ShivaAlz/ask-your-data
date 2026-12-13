-- Sanity check for the clean view.
-- Expected (from a local check of the CSV): 207 studies in total, region 'Other' = 0,
-- and 184 rows with a parsed CI (the other 23 have an empty CI cell).
SELECT
  region,
  COUNT(*)                 AS studies,
  COUNT(ci_lower)          AS with_ci,
  COUNT(study_start_year)  AS with_study_year
FROM ask_your_data.autism_prevalence
GROUP BY region
ORDER BY studies DESC;
