import { expect, test } from "@playwright/test";

test("a visitor guesses first, then sees the model's guess and the real number", async ({ page }) => {
  // The order of the studies is random, so the test leaves only one of them.
  await page.route("**/data/model.json", async (route) => {
    const response = await route.fetch();
    const results = await response.json();
    const study = { ...results.predictions[0], actual: 10, predicted: 5 };
    await route.fulfill({ response, json: { ...results, predictions: [study] } });
  });
  await page.goto("/#/model");
  const game = page.locator(".guess");
  const guess = game.getByRole("slider", { name: "Your guess" });

  await expect(game.locator(".guess-dot")).toHaveCount(0);
  await expect(guess).toHaveAttribute("aria-valuetext", "1.0 per 1,000");
  await game.getByRole("button", { name: "Show the answer" }).click();

  await expect(game.getByRole("status")).toContainText("The model was closer.");
  await expect(game.getByRole("status")).toContainText("You were 10× too low, the model 2.0× too low.");
  await expect(game.getByRole("status")).toContainText("you 0, the model 1");
  await expect(guess).toBeDisabled();

  await game.getByRole("button", { name: "Next study" }).click();
  await expect(guess).toBeEnabled();
  await expect(game.locator(".guess-dot")).toHaveCount(0);

  // The far right is 50.
  await guess.press("End");
  await game.getByRole("button", { name: "Show the answer" }).click();
  await expect(game.getByRole("status")).toContainText("You were 5.0× too high, the model 2.0× too low.");
});

test("the charts are there once the closed section is opened", async ({ page }) => {
  await page.goto("/#/model");
  const chart = page.getByRole("heading", { name: "The simple linear model beats gradient boosting" });

  await expect(chart).toBeHidden();
  await page.getByRole("heading", { name: "How the model works" }).click();
  await expect(chart).toBeVisible();
  // Two numbers for each of the six factors, also where a bar is 0.
  await expect(page.locator(".foldout .card", { hasText: "Publication year matters most" }).locator(".recharts-label-list text")).toHaveCount(12);
  // Every one of the 192 studies has a dot inside the plot, and one more mark circles the biggest miss.
  const closeness = page.locator(".foldout .card", { hasText: "How close does the model get?" });
  await expect(closeness).toContainText("135 of 192");
  await expect(closeness.locator(".recharts-scatter-symbol")).toHaveCount(193);
  // Recharts measures its own width, which is 0 while the section is closed.
  for (const svg of await page.locator(".foldout svg.recharts-surface").all()) {
    expect((await svg.boundingBox())?.width).toBeGreaterThan(300);
  }
});

test("the effects that are not clear stay hidden until someone asks for them", async ({ page }) => {
  await page.goto("/#/model");
  await page.getByRole("heading", { name: "How the model works" }).click();
  const rows = page.locator(".effects li");

  await expect(rows).toHaveCount(9);
  await expect(rows.first()).toContainText("South Asia");
  await expect(rows.last()).toContainText("Published 10 years later");
  await page.getByRole("button", { name: "Show 10 unclear ones" }).click();
  await expect(rows).toHaveCount(19);
});
