# Ask your data

You type a question about 207 published autism prevalence studies. You get back a chart and the SQL that made it.

Live at https://shivaalz.github.io/ask-your-data/, and the question box is on the [Ask page](https://shivaalz.github.io/ask-your-data/#/ask). I'm Shiva Alemzadeh, and my other work is at https://shivaalz.github.io/.

![Typing a question on the Ask page and getting a bar chart with the SQL underneath](docs/ask-demo.gif)

There are three pages. The Dashboard tells the main story of the data with a few fixed charts: reported prevalence went up a lot as the definition of autism got wider. You can play it decade by decade, zoom the map to a region, and click any dot to see the paper behind it. Those charts read JSON files I computed once, so the page has no backend and costs nothing to keep online.

![Playing the decades on the dashboard, zooming the map to Europe and clicking a dot to see its paper](docs/dashboard-demo.gif)

The Model page asks why studies disagree so much, and answers it with a small, cross-validated regression. More on that [below](#the-model-page).

The Ask page is the part I wanted to build. It runs a small agent: Claude on Amazon Bedrock can test SQL on Amazon Athena, search the abstracts of the studies, look at what comes back, and fix its query before it answers. The page draws the result, lists the studies Claude relied on, and shows the steps it took. I always show the SQL under the chart. A language model will sometimes read a question differently than you meant it, and the SQL is how you notice.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    D[Dashboard page]
    A[Ask page]
  end
  subgraph GitHub Pages
    J[(precomputed JSON)]
  end
  subgraph AWS eu-central-1
    G[API Gateway<br/>HTTP API]
    L[Lambda<br/>TypeScript]
    B[Bedrock<br/>Claude Opus 4.6]
    T[(DynamoDB<br/>daily counter)]
    W[Athena<br/>workgroup]
    S[(S3<br/>CDC CSV)]
  end
  D --> J
  A -- POST /ask --> G --> L
  L -- question + tool results --> B
  B -- tool calls --> L
  L -- search --> X[(study abstracts<br/>BM25, in memory)]
  L --> T
  L -- checked SQL --> W --> S
  W -- rows --> L -- JSON --> A
```

The raw CDC file sits in S3 untouched. Athena reads it as a table where every column is text, and a view in `sql/03_clean_view.sql` does the cleaning. It casts numbers, fixes a few country typos, adds a world region and splits the confidence interval into a lower and an upper column.

For the Dashboard, `scripts/export-dashboard.ts` runs the queries in `sql/dashboard/` and writes the results into `web/public/data/`. Filtering and highlighting by region then happen in the browser.

For the Ask page, the Lambda in `lambda/src/` runs an agent loop (`agent.ts`). Claude gets the question, a short description of the view and four tools:

- `run_sql` tests a query and returns the first 20 rows or the error. A failed query goes back to Claude as an error, so it can fix the SQL and try again.
- `search_studies` does a keyword (BM25) search over the titles and PubMed abstracts of the studies and returns the five best matches with their most relevant sentences. Claude uses it for "why" and "how" questions that the columns can't answer.
- `answer` gives the final SQL, a chart type (bar, line, scatter, a single number or a table), a short explanation and the studies it relied on.
- `cannot_answer` is for questions the data can't answer, like "what causes autism?".

The code runs every tool call, not Claude. Each question gets at most 4 queries, 2 searches and 22 seconds, because API Gateway cuts off at 30 seconds. A source only reaches the page if the search really returned that study, so the model can't invent a citation. Every chart can also be switched to a plain table.

The abstracts come from PubMed (`analysis/fetch_abstracts.py`, 192 of the 207 studies have one). They stay out of the repo because they belong to the publishers.

### How well it works

`evals/questions.json` holds 29 questions with known answers: 18 that need the right number from the table, 8 that need sources from the abstracts, and 3 the agent should refuse. `npm run eval` in `lambda/` runs them all and writes the results to `evals/results/`.

The eval caught real problems, and once it was wrong itself:

- The first run passed 25 of 26. A question about screening questionnaires was sometimes refused, although the search found them in the abstracts. I changed the instructions so that an answer from the abstracts counts, without naming that question.
- After going live, someone asked "is vaccination related to autism?" and the agent refused without searching. Five of the studies discuss vaccines. The old base prompt still told Claude to refuse questions about causes, and my eval had marked the vaccine question as "should refuse", so it passed a wrong answer. Now the agent searches first, says what each study found, says that these are prevalence studies and not studies of causes, and does not present one study's claim as settled. The eval checks that it cites one of the studies that tested the link.
- "Just list the reasons of autism" was still refused, because nobody can give a full list. Now a partial answer that says it is partial counts. Reading the new answers showed something the eval can't see: the agent counted a study as "found no link" that had never tested it. It now counts only studies that tested the question, and puts each study on its own line.

In the latest run all 29 passed, each asked once. In earlier repeats the screening question failed about one run in ten. A median question takes about 5.5 seconds and costs about 4 US cents; questions that search take 10 to 20 seconds.

## The model page

Published prevalence ranges from under 1 to over 40 per 1,000. I wanted to know how much of that spread comes from when, where and how a study was done, so I fit a model that predicts a study's log prevalence from six features: publication year, sample size, world region, diagnostic criterion, how cases were found, and the age range covered. The criterion and method columns are free text with 94 and 59 different spellings. `analysis/prepare_features.py` groups them into 8 and 4 groups with regex rules you can read line by line.

Every score comes from 5-fold cross-validation repeated 20 times, on the 192 studies that report a sample size.

| Model | R² on held-out studies |
|---|---|
| Always guess the average | 0 |
| Publication year only | 0.42 |
| Linear, all six features | 0.61 |
| Gradient boosting, all six features | 0.56 |

Gradient boosting lost to the linear model. With 192 rows I expected that, and I would rather show it than hide it.

What I found most interesting is what happens to the diagnostic criterion. On its own it explains 23% of the differences. Next to publication year it adds nothing, because each criterion belongs to its own era and the model can't tell the two apart. Holding everything else fixed, each later year adds about 8%, a study 10 times larger reports about half as much, and North America reports 1.4 times as much as Europe. These are associations between studies, not causes, and some regions have only a handful of studies, which the intervals on the page show.

| What each factor adds | Effects with 95% intervals |
|---|---|
| ![Bars showing how much each factor explains alone and how much is lost when it is left out](docs/model-factors.jpg) | ![Bars showing what makes a study report less or more, such as its region, size and year](docs/model-effects.jpg) |

The page opens with a guessing card. It shows a real study without its result, you guess what it reported, and then you see the model's held-out guess next to the real number. Below it is a small simulator. You pick a year, a study size, a region, a manual and a counting method, and it shows what the model expects such a study to report, as a number and as "1 in N children". A "Try a real study" button loads one of the 192 studies so you can compare the model's guess with what the study actually found. Another chart plots every study's held-out prediction against its real result: 70% land within 2×.

The analysis is in Python (pandas, scikit-learn, statsmodels). `analysis/model.py` writes the results to `web/public/data/model.json`, and the page draws them.

## Example questions

All of these work on the live page.

- Which countries have the most studies?
- How did average prevalence change per decade in Europe?
- Do larger studies report lower prevalence? This one gives a scatter, and the page switches the sample size axis to log scale because sizes go from a few hundred to 52 million.
- What is the male to female ratio in studies from Asia?
- Which region has the highest average prevalence since 2010?

Most answers take 3 to 10 seconds. The first question after a quiet period can take about 20, while the Lambda starts up.

## Screenshots

| Dashboard | Ask answer |
|---|---|
| ![Dashboard headline: studies since 2015 report about 25 times the prevalence of studies before 1990](docs/dashboard.jpg) | ![Bar chart of average prevalence by region since 2010, with a tooltip and the SQL below](docs/ask-answer.jpg) |
| ![Scatter of prevalence per study over time, with one dot clicked and its paper shown below](docs/dashboard-scatter.jpg) | ![The panel for Europe: the crowd of 1,000 children and the map zoomed to Europe](docs/dashboard-map.jpg) |

## The data

The source is the [CDC Autism Prevalence Studies](https://data.cdc.gov/d/9mw4-6adp) table, which is public domain. It lists 207 studies published between 1966 and 2022, with country, study years, sample size, number of cases, prevalence per 1,000, confidence interval, male to female ratio and how cases were found. I downloaded it on 2026-12-10. The CDC last updated it on 2026-09-09.

A few things change how you should read the charts.

- Each row is a study, not a country's population. An average prevalence here is a plain average over studies, and the studies differ a lot in size, age group, method and case definition. The Ask page says this whenever it averages, and the Oceania bar in the GIF is a good example of why it matters: every Oceania study in the table is from Australia.
- The source lists England, Scotland and Wales separately, and a few studies just say "United Kingdom". The map merges all four into the UK.
- 68 studies don't report a male to female ratio and 15 don't report a sample size.
- In 4 studies the confidence interval doesn't contain the estimate or is reversed: Wing et al., Steffenberg et al., Saito et al. and Roman-Urrestarazu et al. I left them as the source has them.

## What's in the repo

| Folder | Contents |
|---|---|
| `sql/` | Athena table, clean view, checks, dashboard queries |
| `analysis/` | Python: feature grouping and the cross-validated model behind the Model page |
| `scripts/` | `export-dashboard.ts`, which runs the dashboard queries and writes JSON for the web app |
| `web/` | Vite, React, TypeScript and Recharts app with the Dashboard and Ask pages |
| `lambda/` | The Ask backend: agent loop, tools, study search, SQL check, Athena, daily limit, eval runner |
| `evals/` | Eval questions with known answers, and the results of each run |
| `infra/` | IAM policies and `deploy.sh`, which creates or updates the AWS resources |
| `docs/` | Screenshots and the GIFs in this README |

## Running it

The web app talks to the deployed API by default. Set `VITE_ASK_URL` to point it somewhere else.

```bash
cd web
npm install
npm run dev
```

The page tests use Playwright. They click through the Dashboard and the Ask page the way a visitor would, against the production build. Ask gets a saved answer, so a run costs nothing. GitHub runs them on every push, and the site only updates when they pass.

```bash
npm run build
npm test          # uses Microsoft Edge on your machine
```

You can try the Ask backend from a terminal with your own AWS credentials. They need Athena access and Bedrock access to Claude in `eu-central-1`.

```bash
cd lambda
npm install
npm run ask -- "Which countries have the most studies?"
npm run eval      # the 29 eval questions, about 1.40 USD per run
npm run serve     # local API for the web app: VITE_ASK_URL=http://localhost:8787/ask npm run dev
```

The study search needs the abstracts first: `python analysis/fetch_abstracts.py` from the repo root writes `data/text/abstracts.json`.

To rerun the model, with Python 3.11 or newer:

```bash
cd analysis
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt   # .venv/bin/pip on macOS and Linux
.venv/Scripts/python prepare_features.py
.venv/Scripts/python model.py
```

To deploy the backend you need Git Bash, the AWS CLI and an IAM user with `infra/iam-dev-user-deploy-policy.json`.

```bash
bash infra/deploy.sh
```

Running the script again is safe. It keeps the resources that exist and updates the Lambda code and settings. The web app goes to GitHub Pages on every push to `main`.

## Stack

TypeScript for the app, Python for the model. React 19, Vite, Recharts and d3-geo for the map on the front end. Node.js 22 on AWS Lambda with the Anthropic Bedrock SDK and AWS SDK v3 on the back end. pandas, scikit-learn and statsmodels for the analysis. On AWS it uses S3, Athena, the Glue Data Catalog, Bedrock, Lambda, API Gateway, DynamoDB, IAM and CloudWatch Logs.

## How I built it

Pair programmed with Claude Code.
