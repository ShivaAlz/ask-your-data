import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  { name: "Dashboard", path: "/#/" },
  { name: "Model", path: "/#/model" },
  { name: "Ask", path: "/#/ask" },
];

// axe finds things like low contrast, missing labels and controls the keyboard cannot use.
for (const { name, path } of PAGES) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${name} has no accessibility problems axe can find (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(path);
      // Closed sections would be skipped, so open them first.
      await expect(page.locator("h2").first()).toBeVisible();
      for (const closed of await page.locator("details:not([open]) > summary").all()) await closed.click();
      await expect(page.locator("svg.recharts-surface").first()).toBeVisible();

      const { violations } = await new AxeBuilder({ page }).analyze();

      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(" | ")}`)).toEqual([]);
    });
  }
}

test("the keyboard can walk through the dots and open a paper", async ({ page }) => {
  await page.goto("/");
  const chart = page.getByRole("slider", { name: "Studies on the chart" });

  await page.getByRole("combobox").focus();
  // Tab goes to the chart in a few presses, not in one per dot.
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(chart).toBeFocused({ timeout: 100 });
  }).toPass({ timeout: 5_000 });
  await expect(chart).toHaveAttribute("aria-valuetext", /\(1966\)/);

  await page.keyboard.press("ArrowRight");
  await expect(chart).toHaveAttribute("aria-valuetext", /\(1970\)/);
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Epidemiology of Autistic Conditions in Young Children" })).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Open the paper" })).toBeFocused();
  await page.getByRole("button", { name: "Close" }).press("Enter");
  await expect(chart).toBeFocused();
});
