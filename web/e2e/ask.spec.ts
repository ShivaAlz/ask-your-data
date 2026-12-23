import { expect, test } from "@playwright/test";
import savedAnswer from "../src/ask/exampleAnswer.json" with { type: "json" };

const API = "**/ask";
const EXAMPLES = "Example questions";

test("a question gets an answer with its chart, sources and SQL", async ({ page }) => {
  // A saved answer instead of the real API, so a test run costs nothing and does not use up the daily limit.
  const title = "Answer from the test";
  let asked: unknown;
  await page.route(API, async (route) => {
    asked = route.request().postDataJSON();
    await route.fulfill({ json: { ...savedAnswer, chart: { ...savedAnswer.chart, title } } });
  });
  await page.goto("/#/ask");

  await page.getByLabel("Your question").fill("How did prevalence change per decade?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();

  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  expect(asked).toEqual({ question: "How did prevalence change per decade?" });
  await expect(page.locator(".answers .chart svg").first()).toBeVisible();
  await expect(page.locator(".answers")).toContainText(savedAnswer.sources[0].title);
  await expect(page.locator(".answers")).toContainText("FROM ask_your_data.autism_prevalence");
});

test("when the daily limit is used up, the page says so", async ({ page }) => {
  const message = "The daily limit is used up.";
  await page.route(API, (route) => route.fulfill({ status: 429, json: { error: message } }));
  await page.goto("/#/ask");

  await page.getByRole("group", { name: EXAMPLES }).getByRole("button").first().click();

  await expect(page.getByText(message)).toBeVisible();
});

// A style change on the Dashboard once cut these off, because both pages used the same class.
test("every example question is fully visible", async ({ page }) => {
  await page.goto("/#/ask");
  const examples = page.getByRole("group", { name: EXAMPLES }).getByRole("button");

  await expect(examples).toHaveCount(4);
  for (const example of await examples.all()) await expect(example).toBeInViewport({ ratio: 1 });
});
