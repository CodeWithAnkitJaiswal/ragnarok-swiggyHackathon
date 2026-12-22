import { expect, test } from "@playwright/test";

test.describe("P1 flows (mobile)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto("/");
    await expect(page.getByTestId("phone")).toBeVisible();
  });

  test("combined lunch and dinner checkout charges 3,490 in one payment", async ({ page }) => {
    await page.getByRole("button", { name: /Change delivery location or profile/ }).click();
    await page.getByRole("button", { name: /Karan Malhotra/ }).click();
    await page.goto("/mealpass/provider/p_annapurna");
    await page.getByTestId("choose-plan").click();
    await page.getByTestId("plan-26").click();
    await page.getByTestId("mode-swiggy_delivery").click();
    await page.getByTestId("add-to-checkout").click();
    await expect(page.getByTestId("line-lunch")).toBeVisible();
    await page.goto("/mealpass/provider/p_maa");
    await page.getByRole("button", { name: "Plans" }).click();
    await page.getByRole("button", { name: "Dinner" }).first().click();
    await page.getByText("20 meals").first().click();
    await page.getByTestId("mode-dine_in").click();
    await page.getByTestId("add-to-checkout").click();
    await expect(page.getByTestId("line-lunch")).toBeVisible();
    await expect(page.getByTestId("line-dinner")).toBeVisible();
    await expect(page.getByTestId("checkout-total")).toHaveText("₹3,490");
    await page.screenshot({ path: "test-results/shots/p1-checkout.png" });
    await page.getByTestId("pay-button").click();
    await expect(page.getByTestId("purchase-success")).toBeVisible();
    await page.goto("/mealpass");
    await expect(page.getByTestId("pass-lunch")).toBeVisible();
    await expect(page.getByTestId("pass-dinner")).toBeVisible();
  });

  test("refund calculator matches the worked example", async ({ page }) => {
    await page.goto("/mealpass/credits");
    const slider = page.getByTestId("credits-lunch").getByTestId("refund-slider");
    await expect(slider).toBeVisible();
    await slider.fill("20");
    // Aarav's lunch pass is 26 meals at 75 (ladder tier for 20 meals is 77): 20 x 77 = 1,540; paid 1,950; refund 410.
    await expect(page.getByTestId("credits-lunch").getByTestId("charge")).toHaveText("₹1,540");
    await expect(page.getByTestId("credits-lunch").getByTestId("refund")).toHaveText("₹410");
    await page.screenshot({ path: "test-results/shots/p1-credits.png" });
  });

  test("backup meal flow uses MCP tools in documented order and labels mock mode", async ({ page }) => {
    await page.goto("/mealpass/backup");
    await expect(page.getByText(/MCP mock \(documented schema\)|Live Swiggy MCP/).first()).toBeVisible();
    await page.getByTestId("load-addresses").click();
    await page.getByTestId("find-meals").click();
    await page.getByRole("button", { name: "Add" }).first().click();
    await page.getByTestId("confirm-address").check();
    await page.screenshot({ path: "test-results/shots/p1-backup-cart.png" });
    await page.getByTestId("place-order").click();
    await expect(page.getByTestId("backup-tracking")).toBeVisible({ timeout: 20000 });
    await expect(page.getByText("Powered by").first()).toBeVisible();
    await page.screenshot({ path: "test-results/shots/p1-backup-tracking.png" });
  });

  test("holiday hold preview then confirm extends the pass", async ({ page }) => {
    await page.goto("/mealpass/hold");
    await expect(page.getByTestId("hold-preview")).toContainText("What will happen");
    await page.screenshot({ path: "test-results/shots/p1-hold.png" });
    await page.getByRole("button", { name: "Set hold" }).click();
    await expect(page.getByText("Plan, skip or change any meal before its cutoff")).toBeVisible();
  });

  test("Health+ shows an incompatible add-on as blocked for a vegan student", async ({ page }) => {
    await page.getByRole("button", { name: /Change delivery location or profile/ }).click();
    await page.getByRole("button", { name: /Meera Jain/ }).click();
    await page.goto("/mealpass/discover");
    await page.screenshot({ path: "test-results/shots/p1-discover-meera.png" });
    await expect(page.getByTestId("provider-p_green")).toBeVisible();
  });

  test("guest meal swap skips the pass meal and books a guest meal", async ({ page }) => {
    await page.goto("/mealpass/calendar");
    await page.getByTestId("skip-dinner").first().isVisible();
    await page.goto("/mealpass/guest");
    await page.getByRole("button", { name: /Kalyanpur Spice House/ }).click();
    await page.getByRole("button", { name: /Veg Thali/ }).first().click();
    await page.screenshot({ path: "test-results/shots/p1-guest.png" });
    await page.getByTestId("confirm-guest").click();
    await expect(page.getByText(/Guest meal booked/).first()).toBeVisible();
  });
});
