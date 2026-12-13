# Ask your data

Ask a question in plain English about 207 published autism prevalence studies, and get the answer as a chart, with the SQL that produced it.

**Live:** https://shivaalz.github.io/ask-your-data/ (Dashboard) · [Ask page](https://shivaalz.github.io/ask-your-data/#/ask)

![Typing a question on the Ask page and getting a bar chart with the SQL underneath](docs/ask-demo.gif)

The app has two pages:

- **Dashboard.** A handful of fixed charts that tell the main story of the data: reported prevalence rose sharply as the definition of autism widened. The charts read precomputed JSON, so the page needs no backend and costs nothing to view.
- **Ask.** Type a question. Claude on Amazon Bedrock turns it into one SQL query and picks a chart type. Amazon Athena runs the query on the data in S3, and the page draws the result. The SQL is always shown underneath, so you can check what was actually asked.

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
  L -- question --> B
  B -- SQL + chart spec --> L
  L --> T
  L -- checked SQL --> W --> S
  W -- rows --> L -- JSON --> A
```

1. The CDC CSV sits in S3. Athena reads it through a table with all columns as text, and a view (`sql/03_clean_view.sql`) cleans it: number types, a few fixed country typos, a world region, the confidence interval split into two columns.
2. For the Dashboard, `scripts/export-dashboard.ts` runs the queries in `sql/dashboard/` once and writes the results to `web/public/data/`. The page groups and filters them in the browser.
3. For the Ask page, the Lambda (`lambda/src/`) sends the question to Claude with a short description of the view. Claude answers with structured JSON: the SQL, a chart type (bar, line, scatter, single number or table), the columns for the axes, a title and a one-sentence explanation. Questions the data cannot answer (for example about causes) get a short "this data can't answer that" instead of a query.
4. The SQL is checked, run on Athena, and the rows go back to the page, which draws the chart Claude picked. Every chart can be switched to a table.

### Keeping the Ask page safe and cheap

The model writes SQL that runs on real infrastructure, so there are several limits, from the inside out:

- **SQL check** (`lambda/src/sqlGuard.ts`): only one `SELECT` or `WITH` statement, only on `ask_your_data.autism_prevalence`, no comments, and `LIMIT` capped at 200 rows.
- **Athena workgroup** with a 100 MB scan limit per query. The whole table is about 78 KB.
- **IAM role** for the Lambda that can only call this one model, run queries in this workgroup, read the data and update the counter. It cannot write to the data or touch anything else.
- **Daily limit** of 50 questions (UTC day), kept as a counter in DynamoDB, plus API Gateway throttling at about one request per second.
- **AWS budget alerts** at 10 USD per month.

## Example questions

These all work on the live page:

- Which countries have the most studies?
- How did average prevalence change per decade in Europe?
- Do larger studies report lower prevalence? (scatter, with a log axis for sample size)
- What is the male to female ratio in studies from Asia?
- Which region has the highest average prevalence since 2010?

A question usually takes 3–10 seconds; the first one after a quiet period can take up to about 20 seconds while the Lambda starts.

## Screenshots

| Dashboard | Ask answer |
|---|---|
| ![Dashboard headline: studies since 2015 report about 25 times the prevalence of studies before 1990](docs/dashboard.jpg) | ![Bar chart of average prevalence by region since 2010, with a tooltip and the SQL below](docs/ask-answer.jpg) |
| ![Scatter of prevalence per study over time with DSM edition lines](docs/dashboard-scatter.jpg) | ![World map of the number of studies per country](docs/dashboard-map.jpg) |

## The data

[CDC Autism Prevalence Studies](https://data.cdc.gov/d/9mw4-6adp), a public domain data table from the US Centers for Disease Control and Prevention: 207 studies published between 1966 and 2022, with country, study years, sample size, number of cases, prevalence per 1,000, confidence interval, male:female ratio and how cases were identified. Downloaded on 2026-12-10 (source last updated 2026-09-09).

Things to keep in mind when reading the charts:

- Each row is a **study**, not a population. An "average prevalence" is a plain average of study results; studies differ a lot in size, age group, method and case definition. The Ask page says so when it averages.
- England, Scotland and Wales are listed separately in the source, and a few studies use "United Kingdom". The map merges them into the UK.
- 68 studies do not report a male:female ratio and 15 do not report a sample size.
- 4 studies have a confidence interval that does not contain the estimate or is reversed (Wing et al., Steffenberg et al., Saito et al., Roman-Urrestarazu et al.). They are left as they are in the source.

## Repository layout

| Folder | What's in it |
|---|---|
| `sql/` | Athena table, clean view, checks, and the dashboard queries |
| `scripts/` | `export-dashboard.ts`: runs the dashboard queries and writes JSON for the web app |
| `web/` | Vite + React + TypeScript + Recharts app (Dashboard and Ask pages) |
| `lambda/` | The Ask backend: prompt, Claude call, SQL check, Athena, daily limit |
| `infra/` | IAM policies and `deploy.sh`, which creates or updates the AWS resources |
| `docs/` | Screenshots and the GIF in this README |

## Running it

The web app:

```bash
cd web
npm install
npm run dev
```

It talks to the deployed API by default; set `VITE_ASK_URL` to point it elsewhere.

The Ask backend from the terminal, with your own AWS credentials (Athena access, and Bedrock access to Claude in `eu-central-1`):

```bash
cd lambda
npm install
npm run ask -- "Which countries have the most studies?"
```

Deploying the backend (Git Bash, AWS CLI, an IAM user with `infra/iam-dev-user-deploy-policy.json`):

```bash
bash infra/deploy.sh
```

The script is safe to run again: it keeps what exists and updates the Lambda code and settings. The web app deploys to GitHub Pages on every push to `main`.

## Built with

TypeScript everywhere: React 19, Vite, Recharts, d3-geo for the map, Node.js 22 on AWS Lambda, the Anthropic Bedrock SDK (`@anthropic-ai/bedrock-sdk`) and AWS SDK v3. AWS services: S3, Athena, Glue Data Catalog, Bedrock, Lambda, API Gateway, DynamoDB, IAM, CloudWatch Logs.
