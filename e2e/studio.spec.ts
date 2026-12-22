import { expect, test } from "@playwright/test";

test.describe("Demo Studio: one skip, every view updates", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/studio");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/studio");
    await expect(page.getByTestId("phone-frame")).toBeVisible();
  });

  test("skipping tomorrow's lunch propagates to the kitchen and operations windows", async ({ page }) => {
    const provider = page.frameLocator('[data-testid="provider-frame"]');
    const ops = page.frameLocator('[data-testid="ops-frame"]');
    const phone = page.frameLocator('[data-testid="phone-frame"]');

    // Kitchen view: tomorrow's lunch at Annapurna.
    const planned = provider.getByTestId("kpi-planned");
    const projected = provider.getByTestId("kpi-projected");
    const locked = provider.getByTestId("kpi-locked");
    await expect(planned).toBeVisible();
    const plannedBefore = Number(await planned.innerText());
    const projectedBefore = Number(await projected.innerText());
    const bananaRow = provider.getByTestId("addon-qty-a_annapurna_banana");
    const bananaBefore = Number(await bananaRow.innerText());
    const earningsBefore = await provider.getByTestId("projected-earnings").innerText();
    await expect(locked).toHaveText("0");

    const opsSkippedBefore = Number(await ops.getByTestId("ops-skipped-tomorrow").innerText());
    const opsMealsBefore = Number(await ops.getByTestId("ops-meals-tomorrow").innerText());

    await page.screenshot({ path: "test-results/shots/studio-before.png" });
    await page.getByTestId("scripted-skip").click();

    await expect(planned).toHaveText(String(plannedBefore - 1));
    await expect(projected).toHaveText(String(projectedBefore - 1));
    await expect(bananaRow).toHaveText(String(bananaBefore - 1));
    await expect(locked).toHaveText("0"); // binding production unchanged before the cutoff
    await expect(provider.getByTestId("projected-earnings")).not.toHaveText(earningsBefore);
    await expect(ops.getByTestId("ops-skipped-tomorrow")).toHaveText(String(opsSkippedBefore + 1));
    await expect(ops.getByTestId("ops-meals-tomorrow")).toHaveText(String(opsMealsBefore - 1));
    await expect(page.getByTestId("effects-panel")).toBeVisible();
    await expect(phone.getByText("Skipped").first()).toBeVisible();
    await page.screenshot({ path: "test-results/shots/studio-after.png" });
  });

  test("moving past the cutoff locks production and Reset restores the demo", async ({ page }) => {
    const provider = page.frameLocator('[data-testid="provider-frame"]');
    await expect(provider.getByTestId("kpi-locked")).toHaveText("0");
    // Jump to the next events until tomorrow's lunch locks (08:00 on 23 Dec).
    for (let i = 0; i < 25; i++) {
      const status = await provider.getByTestId("lock-status").innerText();
      if (/Locked at/.test(status)) break;
      await page.getByTestId("next-event").click();
      await page.waitForTimeout(250);
    }
    await expect(provider.getByTestId("lock-status")).toContainText("Locked at 8:00 AM");
    await expect(provider.getByTestId("kpi-locked")).not.toHaveText("0");
    await page.screenshot({ path: "test-results/shots/studio-locked.png" });
    await page.getByTestId("reset-button").click();
    await expect(page.getByTestId("clock")).toContainText("Tue 22 Dec");
    await expect(provider.getByTestId("kpi-locked")).toHaveText("0");
  });
});
