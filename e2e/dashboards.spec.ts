import { expect, test } from "@playwright/test";

test.describe("provider and operations dashboards (desktop)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/ops");
    await page.evaluate(() => localStorage.clear());
  });

  test("provider production view separates planned from locked and shows add-ons", async ({ page }) => {
    await page.goto("/provider");
    await expect(page.getByTestId("kpi-projected")).toBeVisible();
    await expect(page.getByTestId("kpi-locked")).toHaveText("0");
    await expect(page.getByTestId("lock-status")).toContainText("Locks at 8:00 AM");
    await expect(page.getByTestId("addon-row-a_annapurna_banana")).toBeVisible();
    await page.screenshot({ path: "test-results/shots/provider-production.png", fullPage: true });
    await page.getByRole("button", { name: "Earnings" }).click();
    await expect(page.getByText("Recent settlement lines")).toBeVisible();
  });

  test("ops shows delivery classes and the threshold calculator", async ({ page }) => {
    await page.goto("/ops");
    await expect(page.getByTestId("ops-meals-tomorrow")).toBeVisible();
    await page.screenshot({ path: "test-results/shots/ops-overview.png", fullPage: true });
    await page.getByRole("button", { name: "Delivery batches" }).click();
    await expect(page.getByText(/Fee-only break-even|Contribution-supported|Reserve-funded|Provider-managed/).first()).toBeVisible();
    await page.getByRole("button", { name: "Clusters" }).click();
    await expect(page.getByTestId("offer-of_ann_lunch")).toContainText("live");
    await expect(page.getByTestId("offer-of_sr_dinner")).toContainText("waitlist");
    await expect(page.getByTestId("offer-of_sp_lunch")).toContainText("watch");
    await page.getByRole("button", { name: "Density scenarios" }).click();
    await expect(page.getByTestId("suggested-threshold")).toBeVisible();
    await page.screenshot({ path: "test-results/shots/ops-scenarios.png", fullPage: true });
  });

  test("changing an assumption recalculates the economics and keeps the illustrative label (AC-21)", async ({ page }) => {
    await page.goto("/ops");
    await page.getByRole("button", { name: "Unit economics" }).click();
    const before = await page.getByText("Contribution per subscriber-month").locator("xpath=following-sibling::td[2]").innerText();
    await page.getByRole("button", { name: "Assumptions" }).click();
    await expect(page.getByText(/Concept prototype\. Not a live Swiggy product/).first()).toBeVisible();
    await page.getByTestId("cfg-techFeePct").fill("6");
    await page.getByTestId("save-config").click();
    await page.getByRole("button", { name: "Unit economics" }).click();
    const after = await page.getByText("Contribution per subscriber-month").locator("xpath=following-sibling::td[2]").innerText();
    expect(after).not.toBe(before);
    await expect(page.getByText(/illustrative pilot hypotheses/).first()).toBeVisible();
  });
});
