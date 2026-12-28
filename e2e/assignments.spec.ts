import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  assertNoOverflow,
  loginAs,
  logout,
  playGuidedScenarioToResult,
} from "./helpers";

test.describe("Assignments flow (manager assigns -> employee finishes)", () => {
  test("manager assigns Problem Solving Level 1 and employee sees and finishes it", async ({
    page,
  }) => {
    await loginAs(page, ACCOUNTS.manager);
    await expect(page).toHaveURL(/\/manager$/);

    await page.goto("/manager/assignments", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#assign-scenario-select")).toBeVisible({
      timeout: 15_000,
    });
    await assertNoOverflow(page, "manager-assignments-desktop");

    // Select sc-ps-1 (Problem Solving Level 1 — unlocked for employee, not yet assigned to Team A)
    const select = page.locator("#assign-scenario-select");
    await select.selectOption("sc-ps-1");

    await page.getByRole("button", { name: /Assign scenario/i }).click();
    await expect(page.getByText(/Assigned "/i)).toBeVisible({ timeout: 10_000 });

    await logout(page);

    // Employee logs in and checks /assignments
    await loginAs(page, ACCOUNTS.employee);
    await page.goto("/assignments", { waitUntil: "domcontentloaded" });
    const psLink = page.locator('a[href="/training/problem-solving/1"]').first();
    await expect(psLink).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(page, "employee-assignments-desktop");
    await psLink.click();

    await page.waitForURL(/\/training\/problem-solving\/1$/);
    await playGuidedScenarioToResult(page);

    // Return to /assignments and verify it is now marked Done
    await page.goto("/assignments", { waitUntil: "domcontentloaded" });
    const doneSection = page.locator("section", { hasText: /Done/i }).first();
    await expect(doneSection).toBeVisible({ timeout: 15_000 });
    await expect(
      page.locator('a[href="/training/problem-solving/1"]').first(),
    ).toContainText(/Done/i);
  });
});
