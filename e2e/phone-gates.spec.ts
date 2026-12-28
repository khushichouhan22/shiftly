import { expect, test } from "@playwright/test";
import { ACCOUNTS, assertNoOverflow, loginAs } from "./helpers";

test.describe("Desktop-only panel gates on phone (390x844)", () => {
  test("manager and admin panels display desktop gate cleanly on phone", async ({
    page,
  }) => {
    await loginAs(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText(/Open this on a/i)).toBeVisible();
    await assertNoOverflow(page, "admin-phone-gate");

    await page.goto("/manager", { waitUntil: "networkidle" });
    await expect(page.getByText(/Open this on a/i)).toBeVisible();
    await assertNoOverflow(page, "manager-phone-gate");
  });
});
