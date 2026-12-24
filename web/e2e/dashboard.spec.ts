import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("All years: 207 studies")).toBeVisible();
});

test("Play goes through the decades and stops at the last one", async ({ page }) => {
  // Play slows down on a busy computer instead of skipping frames, so it gets more time than its usual 8 seconds.
  test.slow();
  await page.getByRole("button", { name: "Play" }).click();

  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByText("Before 1980: 5 studies")).toBeVisible();
  await expect(page.getByText("2020s: 23 studies")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "About 1 in 64 children" })).toBeVisible();
});

test("picking a region zooms the map and changes the charts below", async ({ page }) => {
  const map = page.locator(".map-view");
  const worldView = await map.getAttribute("style");

  await page.getByRole("button", { name: "Europe", exact: true }).click();

  await expect(page.getByText("Europe, all years: 77 studies")).toBeVisible();
  await expect(page.getByRole("heading", { name: "More about Europe" })).toBeVisible();
  await expect(map).not.toHaveAttribute("style", worldView ?? "");

  // Clear belongs to the panel, so the region stays until "All regions" is pressed.
  await page.getByRole("button", { name: "All regions" }).click();
  await expect(page.getByText("All years: 207 studies")).toBeVisible();
});

test("clicking a dot shows the paper behind it", async ({ page }) => {
  // The dots are in order of year, so the first one is the oldest study.
  await page.locator(".study-dot").first().click();

  await expect(page.getByRole("heading", { name: "Epidemiology of Autistic Conditions in Young Children" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the paper" })).toHaveAttribute("href", /10\.1007\/BF00584048/);

  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("The paper you click shows up here.")).toBeVisible();
});

test("the limits start closed and open with a click", async ({ page }) => {
  const limit = page.getByRole("heading", { name: "They are not national rates" });
  const title = page.getByRole("heading", { name: "What these numbers can't tell you" });

  await expect(title).toBeVisible();
  await expect(limit).toBeHidden();
  await title.click();
  await expect(limit).toBeVisible();
  await title.click();
  await expect(limit).toBeHidden();
});
