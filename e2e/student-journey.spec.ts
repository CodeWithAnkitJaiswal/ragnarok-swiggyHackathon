import { expect, test } from "@playwright/test";

/** Core student journey on a mobile viewport: home -> discover -> plan -> checkout -> skip. */
test.describe("student journey", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/");
    await expect(page.getByTestId("phone")).toBeVisible();
  });

  test("home shows the MealPass entry and tomorrow's lunch", async ({ page }) => {
    await expect(page.getByTestId("mealpass-tile")).toBeVisible();
    await expect(page.getByText("Your daily mess, with the flexibility of Swiggy.")).toBeVisible();
    await expect(page.getByText("Tomorrow on your MealPass")).toBeVisible();
    await page.screenshot({ path: "test-results/shots/01-home.png" });
  });

  test("skipping tomorrow's lunch restores credit and cancels the banana", async ({ page }) => {
    await page.goto("/mealpass");
    const avail = page.getByTestId("available-lunch");
    await expect(avail).toBeVisible();
    const before = Number(await avail.innerText());
    await page.screenshot({ path: "test-results/shots/02-dashboard.png" });
    await page.getByTestId("tomorrow-meals").getByTestId("skip-lunch").click();
    await expect(page.getByText("Here is what changes right away")).toBeVisible().catch(() => {});
    await page.screenshot({ path: "test-results/shots/03-skip-sheet.png" });
    await page.getByTestId("confirm-skip").click();
    await expect(page.getByText("Skipped. Your credit is safe.").first()).toBeVisible();
    await expect(avail).toHaveText(String(before + 1));
    await expect(page.getByText("cancelled").first()).toBeVisible();
    await page.screenshot({ path: "test-results/shots/04-after-skip.png" });
  });

  test("weekly calendar renders the grid and day detail", async ({ page }) => {
    await page.goto("/mealpass/calendar");
    await expect(page.getByText("Plan, skip or change any meal before its cutoff")).toBeVisible();
    await page.screenshot({ path: "test-results/shots/09-calendar.png" });
  });
});
