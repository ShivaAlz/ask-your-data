-- Male:female ratio by decade, only for studies that report it (68 of 207 do not).
SELECT
  region,
  (year_published / 10) * 10           AS decade,
  COUNT(male_female_ratio)             AS studies_with_ratio,
  SUM(male_female_ratio)               AS ratio_sum,
  ROUND(AVG(male_female_ratio), 2)     AS avg_male_female_ratio
FROM ask_your_data.autism_prevalence
WHERE male_female_ratio IS NOT NULL
GROUP BY region, (year_published / 10) * 10
ORDER BY decade, region;
