# Ask your data

You type a question about 207 published autism prevalence studies. You get back a chart and the SQL that made it.

Live at https://shivaalz.github.io/ask-your-data/, and the question box is on the [Ask page](https://shivaalz.github.io/ask-your-data/#/ask).

![Typing a question on the Ask page and getting a bar chart with the SQL underneath](docs/ask-demo.gif)

There are two pages. The Dashboard tells the main story of the data with a few fixed charts: reported prevalence went up a lot as the definition of autism got wider. Those charts read JSON files I computed once, so the page has no backend and costs nothing to keep online.

The Ask page is the part I wanted to build. Claude on Amazon Bedrock turns your question into one SQL query and picks a chart type. Amazon Athena runs the query on the CSV in S3, and the page draws the result. I always show the SQL under the chart. A language model will sometimes read a question differently than you meant it, and the SQL is how you notice.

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

The raw CDC file sits in S3 untouched. Athena reads it as a table where every column is text, and a view in `sql/03_clean_view.sql` does the cleaning. It casts numbers, fixes a few country typos, adds a world region and splits the confidence interval into a lower and an upper column.

For the Dashboard, `scripts/export-dashboard.ts` runs the queries in `sql/dashboard/` and writes the results into `web/public/data/`. Filtering and highlighting by region then happen in the browser.

For the Ask page, the Lambda in `lambda/src/` sends the question to Claude together with a short description of the view. Claude replies with structured JSON: the SQL, a chart type, the columns for the axes, a title and one sentence explaining what the query does. The chart type is one of bar, line, scatter, a single number or a table. If the data can't answer the question, for example "what causes autism?", Claude says so and no query runs. Otherwise the Lambda checks the SQL, runs it on Athena and sends the rows back. Every chart can also be switched to a plain table.

### Limits on the Ask page

The model writes SQL that runs on real infrastructure with a real bill, so I put several limits around it.

- `lambda/src/sqlGuard.ts` accepts one `SELECT` or `WITH` statement on `ask_your_data.autism_prevalence` and nothing else. No comments, no second statement, and any `LIMIT` gets capped at 200 rows.
- The queries run in their own Athena workgroup, which stops any query that would scan more than 100 MB. The whole table is about 78 KB, so this only matters if something goes very wrong.
- The Lambda's IAM role can call this one model, run queries in this one workgroup, read the data and bump the counter. It can't write data or touch anything else in the account.
- A DynamoDB counter allows 50 questions per UTC day, and API Gateway throttles to about one request per second.
- AWS budget alerts email me at 10 USD a month.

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
| ![Scatter of prevalence per study over time with DSM edition lines](docs/dashboard-scatter.jpg) | ![World map of the number of studies per country](docs/dashboard-map.jpg) |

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
| `scripts/` | `export-dashboard.ts`, which runs the dashboard queries and writes JSON for the web app |
| `web/` | Vite, React, TypeScript and Recharts app with the Dashboard and Ask pages |
| `lambda/` | The Ask backend: prompt, Claude call, SQL check, Athena, daily limit |
| `infra/` | IAM policies and `deploy.sh`, which creates or updates the AWS resources |
| `docs/` | Screenshots and the GIF in this README |

## Running it

The web app talks to the deployed API by default. Set `VITE_ASK_URL` to point it somewhere else.

```bash
cd web
npm install
npm run dev
```

You can try the Ask backend from a terminal with your own AWS credentials. They need Athena access and Bedrock access to Claude in `eu-central-1`.

```bash
cd lambda
npm install
npm run ask -- "Which countries have the most studies?"
```

To deploy the backend you need Git Bash, the AWS CLI and an IAM user with `infra/iam-dev-user-deploy-policy.json`.

```bash
bash infra/deploy.sh
```

Running the script again is safe. It keeps the resources that exist and updates the Lambda code and settings. The web app goes to GitHub Pages on every push to `main`.

## Stack

All TypeScript. React 19, Vite, Recharts and d3-geo for the map on the front end. Node.js 22 on AWS Lambda with the Anthropic Bedrock SDK and AWS SDK v3 on the back end. On AWS it uses S3, Athena, the Glue Data Catalog, Bedrock, Lambda, API Gateway, DynamoDB, IAM and CloudWatch Logs.
