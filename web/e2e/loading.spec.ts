import { expect, test } from "@playwright/test";
import savedAnswer from "../src/ask/exampleAnswer.json" with { type: "json" };

const CHART_FILE = /\/assets\/AnswerChart-.*\.js/;

test("the Ask page is ready before the chart arrives", async ({ page }) => {
  let sendChart = () => {};
  const held = new Promise<void>((resolve) => (sendChart = resolve));
  await page.route(CHART_FILE, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/#/ask");
  const sql = page.getByText("SQL that ran on Athena");

  await expect(page.getByLabel("Your question")).toBeEditable();
  await expect(page.getByText(savedAnswer.explanation)).toBeVisible();
  await expect(page.locator("svg.recharts-surface")).toHaveCount(0);
  const before = await sql.boundingBox();

  sendChart();
  await expect(page.locator("svg.recharts-surface").first()).toBeVisible();
  // The space was kept free, so nothing below the chart moved.
  expect((await sql.boundingBox())?.y).toBe(before?.y);
});

test("when a chart cannot load, the rest of the page still works", async ({ page }) => {
  await page.route(CHART_FILE, (route) => route.abort());
  await page.goto("/#/ask");

  await expect(page.getByRole("alert")).toContainText("This part did not load.");
  await expect(page.getByLabel("Your question")).toBeEditable();
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(page.getByRole("table")).toBeVisible();
});
