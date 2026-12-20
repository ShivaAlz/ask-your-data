# Ask your data: plan

A small web app on top of a public autism prevalence dataset:
- a **Dashboard** with a few fixed charts (precomputed JSON, fast and free)
- an **Ask** page where you type a question in plain English, Claude on Amazon Bedrock writes the SQL, Athena runs it, and the answer comes back as a chart with the SQL shown underneath.

## Dataset

CDC, *Autism Prevalence Studies* data table: https://data.cdc.gov/d/9mw4-6adp
- 207 peer-reviewed prevalence studies, 1966 to 2022, from many countries
- columns include country, study years, sample size, number of cases, prevalence per 1,000, confidence interval, male:female ratio, case identification method
- US government data (CDC), public domain. Cite the CDC as the source.
- Source last updated 2026-09-09, downloaded 2026-12-10 to `data/raw/autism_prevalence_studies.csv`

## AWS setup so far

| What | Value |
|---|---|
| Region | `eu-central-1` (Frankfurt) for everything |
| S3 bucket | `ask-your-data-shiva-2026` |
| Raw data | `s3://ask-your-data-shiva-2026/autism_prevalence/autism_prevalence_studies.csv` |
| Athena results | `s3://ask-your-data-shiva-2026/athena-results/` |
| Athena database | `ask_your_data` |
| Athena table | `autism_prevalence_raw` (all columns STRING, see `sql/01_create_table.sql`) |
| Budgets | Monthly cost budget for all services, 10 USD; plus an AI cost budget, 10 USD |

## Round 1 (done)

- [x] Budget alert (AI cost budget, 10 USD)
- [x] Pick dataset: CDC autism prevalence studies
- [x] Upload CSV to S3
- [x] Athena database + table
- [x] First query (`sql/02_first_query.sql`): studies per country. USA 59 studies with an average of 12.14 per 1,000, then England 16 and Sweden 14. This matches a local check of the CSV.

Finished later in round 1:
- [x] Add a second budget for **all** services (Monthly cost budget, 10 USD). The current one only counts AI services.
- [x] Confirm the budget alert email.

## Round 2: clean data + dashboard queries (done)

- [x] Clean view `ask_your_data.autism_prevalence` (`sql/03_clean_view.sql`): number types, fixed country typos (`United Kindgom`, `United Kindgon`, `Korea`, `Basque Country, Spain`), a `region` column, study start/end year, CI split into `ci_lower` / `ci_upper`. Checked with `sql/04_check_view.sql`: 207 studies, Europe 77, North America 70, 184 with a CI.
- [x] Five dashboard queries in `sql/dashboard/`: studies (one row each), by country, by decade, male:female ratio, by sample size band. Each is grouped by region so the frontend can filter by region and re-average using the `*_sum` columns.
- [x] AWS CLI v2 installed; IAM user `shiva.alemzadeh` (no console access) with `AmazonAthenaFullAccess` + inline policy `ask-your-data-bucket` (`infra/iam-dev-user-policy.json`); `aws configure` set to `eu-central-1`.
- [x] `scripts/export-dashboard.ts` runs the queries and writes `data/dashboard/*.json` (`cd scripts && npm run export-dashboard`). Each query scans about 78 KB.

Data quality notes (left as they are in the source, worth a sentence in the README):
- 4 studies have a CI that does not contain the estimate or is reversed: Wing et al. (4.48, CI 0.27–0.84), Steffenberg et al. (0.66, CI 0.32–0.62), Saito et al. (32.2, CI 26.6–3.76), Roman-Urrestarazu et al. (17.6, CI 16.9–17.1).
- England, Scotland and Wales are separate countries in the source; "United Kingdom" is used by a few studies.
- 68 studies do not report a male:female ratio, 15 do not report a sample size.

## Round 3: frontend (Dashboard page) (done)

- [x] Vite + React + TypeScript + Recharts app in `web/` (`npm run dev`)
- [x] Dashboard: headline insight, "1 in N children" pictogram, boys:girls figures, scatter with DSM editions, world map, decade and ratio lines, country and sample size bars; region highlight (selected vs all studies); every chart has a table view; light and dark mode
- [x] Ask page placeholder with example questions; hash routing (`#/`, `#/ask`) for GitHub Pages
- [x] Export script now writes straight to `web/public/data/`
- [x] GitHub Actions workflow `.github/workflows/deploy-pages.yml`
- [x] GitHub repo ShivaAlz/ask-your-data, Pages from GitHub Actions. Live: https://shivaalz.github.io/ask-your-data/

## Round 4: Ask page backend (done)

- [x] Claude on Bedrock (eu-central-1). Anthropic use case form submitted once for the account. Model: Claude Opus 4.6 through the EU inference profile `eu.anthropic.claude-opus-4-6-v1`, called on the `bedrock-runtime` endpoint with `AnthropicBedrock` from `@anthropic-ai/bedrock-sdk`. Newer Claude models and the `bedrock-mantle` endpoint said "not available for this account" when tested on 2026-12-13; the model is one setting (`MODEL_ID`) if that changes.
- [x] Lambda in TypeScript (`lambda/`): question → Claude (structured JSON output: SQL, chart type, x/y columns, title, explanation) → SQL check → Athena → rows. Try it locally with `npm run ask -- "question"`.
- [x] Guardrails: SQL check (one `SELECT`/`WITH` statement, only the one view, no comments, `LIMIT` capped at 200); Athena workgroup `ask-your-data` with a 100 MB scan limit per query; Lambda role can only call that one model, run queries in that workgroup, read the data and update the counter.
- [x] API Gateway HTTP API `POST /ask`, CORS for shivaalz.github.io and localhost, throttled to about 1 request/second (bursts of 5).
- [x] Daily limit: 50 questions per UTC day, counter in DynamoDB table `ask-your-data-daily-limit` (items expire after 3 days).
- [x] Ask page: question box, example questions, chart Claude picked (bar, line, scatter, single number or table), table view, SQL underneath with a copy button.
- Deploy: `bash infra/deploy.sh` (Git Bash). Safe to run again; it updates the code and settings.
- Measured: about 4–20 s per question (cold start is the slow end), about 78 KB scanned per query.

## Round 5: polish

- [x] README: what it is, GIF of the Ask page, Mermaid architecture diagram, guardrails, example questions, data caveats, how to run and deploy. Screenshots and GIF in `docs/`.
- Demo video: not for now. The script below is kept for later.
- [ ] Link from the portfolio site (shivaalz.github.io). It has no Projects section yet; it is a scroll story built in another session, so add it there.

### Demo video script (about 90 seconds)

1. **Dashboard, top (15 s).** "This is a small analytics app on a public CDC table of 207 autism prevalence studies. The headline: studies since 2015 report about 25 times the prevalence of studies before 1990." Point at the 1-in-84 pictogram.
2. **Scatter and map (15 s).** Scroll to the scatter: "Prevalence climbs as the definition widens; the lines are the DSM editions." Click one region chip to show highlight instead of filter. Show the map briefly.
3. **Ask page (35 s).** Type "Which region has the highest average prevalence since 2010?". While it loads: "Claude on Amazon Bedrock writes one SQL query and picks a chart; Athena runs it on the CSV in S3." Hover a bar, switch to Table, scroll to the SQL.
4. **A question it can't answer (10 s).** Ask "What causes autism?" and show the polite refusal: the data is about prevalence, not causes.
5. **Under the hood (15 s).** Show the README diagram: Lambda in TypeScript, SQL check, read-only role, Athena scan limit, 50 questions a day.

## Round 6: model page (done)

- [x] `sql/analysis/01_studies_for_model.sql` exported to `data/analysis/studies_clean.csv`
- [x] `analysis/prepare_features.py`: criterion (94 spellings to 8 groups), method (59 to 4), age min/max
- [x] `analysis/model.py`: repeated 5-fold CV. Linear R² 0.61, gradient boosting 0.56, year only 0.42. Drop-one-factor R² loss: year 0.25, sample size 0.10, region 0.07, the rest about 0. OLS effects with 95% intervals.
- [x] Model page (`#/model`): factor bars, forest plot, model comparison, method notes. Checked light, dark and mobile.

## Round 7: agent (done)

Goal: turn the one-shot Ask flow into a small agent with tools, evaluation and cost tracking.

- [x] Step 1: agent loop (`lambda/src/agent.ts`). Claude gets three tools: `run_sql` (test a query and see the first 20 rows or the error), `answer` and `cannot_answer`. A failed query (SQL check or Athena error) goes back to Claude as a tool error so it can fix the SQL. Limits: 4 queries, 22 s time budget (API Gateway cuts off at 30 s); when either runs out, `run_sql` is taken away so Claude has to answer. Same query is not run twice. The response now also has `steps`, and each request logs model calls, tokens and time.
  - Tested locally: UK count and average (2 model calls, 6 s), DSM-IV vs DSM-5 (3 calls, 12 s), "What causes autism?" (1 call, 3 s, not answerable), median by region (2 calls, 6 s).
  - Not deployed yet.
- [x] Step 2: `search_studies` tool (RAG over the studies).
  - `analysis/fetch_abstracts.py` gets abstracts from PubMed (NCBI E-utilities): 198 of 207 studies have a PubMed ID, 192 have an abstract. Saved to `data/text/abstracts.json`, which is **not committed** (abstracts belong to the publishers); run the script once before `npm run build` or deploy.
  - `lambda/src/studySearch.ts`: BM25 keyword search over title and abstract, in memory, returns the top 5 studies with the two most relevant sentences. Chosen over embeddings because the dev IAM user has no access to embedding models and 200 short texts do not need a vector database.
  - The answer can list `sources`; only studies the search really returned are kept, so a made-up citation cannot reach the page.
  - Tested: "Why do registry-based studies report different prevalence than survey studies?" searched once, ran one query, cited Posserud et al. (2010); checked against the abstract (0.21% minimum vs 0.87% adjusted). "Which countries have the most studies?" did not search. Build bundles the abstracts (4.3 MB).
- [x] Step 3: the Ask page shows "From the studies" (sources with PubMed links) and a closed "How Claude got here" list of the agent's steps (searches, test queries, failed queries). The loading text now matches the agent ("Claude is planning…", "Testing queries and reading the studies…").
  - `toResponseBody` in `lambda/src/ask.ts` builds the JSON for both the Lambda and a new local dev server (`npm run serve` in `lambda/`, then `VITE_ASK_URL=http://localhost:8787/ask npm run dev` in `web/`), so the page can be tried before deploying.
  - Checked in the browser with "Why do registry-based studies report different prevalence than survey studies?": 3 steps, 3 sources (Bertrand 2001, Shenouda 2022, Parner 2011).
- [x] Step 4: eval set and cost/latency tracking.
  - `evals/questions.json`: 26 questions (18 table answers with known numbers from Athena, 4 that need sources, 4 to refuse). `npm run eval` scores them and writes `evals/results/<time>.json` with time, model calls, tokens and an estimated cost (5/25 USD per million tokens in/out; check Bedrock pricing).
  - First run 25/26: "Which screening questionnaires do the studies use?" was refused 1 time in 3 although the search found SCQ, ASSQ and CAST. Fix: instructions now say an answer from the abstracts counts, and the `cannot_answer` description says to use it only when neither table nor abstracts can answer. The example in the prompt is deliberately a different topic. After that: 3/3 on that question, refusals still 4/4, full run 26/26, median 4.9 s, slowest 15.3 s, 1.9 model calls and about 0.03 USD per question, 0.87 USD per run.
  - The Lambda already logs one JSON line per question (status, steps, model calls, tokens, ms) to CloudWatch.
- Fix after launch (2026-12-14): "is vaccination related to autism?" was refused without a search, although 5 abstracts discuss vaccines (Taylor 1999, Lingam 2003, Geier 2004, Fombonne 2006, Lazoff 2010). Cause: prompt.ts still listed "causes" as unanswerable, and the eval had the vaccine question as "refuse". Fix: new prompt section on cause questions (search first, report each study, say these are prevalence studies, never present one claim as settled). Eval: vaccines and causes moved to "search" (vaccines must cite Taylor, Lingam, Fombonne or Lazoff); new refusal "Which autism therapy works best?". Now 27 questions. Full run 26/27 (the miss was an ambiguous refusal test, since replaced; new refusals 3/3 three times). Screening question flaky, about 1 in 10. Slowest question 21 s, close to the 22 s budget: watch this.
- Deployed and pushed 2026-12-14. The deploy policy is attached to the dev user again; detach it when done.
- Left over: `lambda/src/truth.tmp.ts` (the queries used to get the eval answers) can be deleted.

## Round 8: keyword vs embedding search (in progress)

Goal: learn embeddings and find out, with numbers, whether they would beat the Ask agent's keyword search.

- [x] `rag/embedding_demo.py`: Titan Text Embeddings V2 on a few sentences and on all 187 abstracts (vectors cached in `data/text/`, git-ignored). The dev user's Bedrock policy now allows `amazon.titan-embed-text-v2:0`.
- [x] `rag/compare_search.py`: 12 questions (`evals/retrieval_questions.json`), BM25 (the live `studySearch.ts`) vs embeddings vs both merged with reciprocal rank fusion. Relevance by pooling: top 10 of each method judged by Claude Haiku 4.5, saved in `evals/retrieval_labels.json`. Spot-checked 3 questions by hand and fixed 2 misses (Geier 2004 for vaccines, Steffenberg 1986 for urban/rural).
  - Top 5: precision 47% / 53% / 55%, recall 54% / 66% / 63%, first result relevant 50% / 83% / 67% (BM25 / embeddings / hybrid).
  - BM25 wins when the question uses the paper's own words ("national registry"); embeddings win on paraphrase ("grown-ups", "cities and the countryside"). One paper with three rows (Atladottir 2015) filled the whole top 3 until results were de-duplicated by PubMed ID.
  - Haiku 4.5 needed a one-time Marketplace subscription by the root user; for some minutes after, calls failed now and then, and the new account throttled at about one call a second.
- [ ] Decide whether to switch the Ask agent's search to embeddings or hybrid, and rerun `npm run eval`.
