import { expect, test } from "@playwright/test";
import { ACCOUNTS, assertNoOverflow, loginAs, logout } from "./helpers";

test.describe("Authentication & role-based access control", () => {
  test("employee logs in to Home and is blocked from /manager and /admin", async ({
    page,
  }) => {
    await loginAs(page, ACCOUNTS.employee);
    await expect(page).toHaveURL(/\/$/);
    await assertNoOverflow(page, "employee-home-desktop");

    await page.goto("/manager", { waitUntil: "domcontentloaded" });
    await page.waitForURL((u) => !u.pathname.startsWith("/manager"));
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await page.waitForURL((u) => !u.pathname.startsWith("/admin"));
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/profile");
    await logout(page);
  });

  test("manager logs in to /manager and is blocked from /admin", async ({
    page,
  }) => {
    await loginAs(page, ACCOUNTS.manager);
    await expect(page).toHaveURL(/\/manager$/);
    await expect(page.getByText(/Support Team A/i).first()).toBeVisible();
    await assertNoOverflow(page, "manager-dashboard-desktop");

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await page.waitForURL((u) => u.pathname.startsWith("/manager"));
    await expect(page).toHaveURL(/\/manager$/);

    await logout(page);
  });

  test("admin logs in to /admin and can open /manager", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText(/Recent attempts/i)).toBeVisible();
    await assertNoOverflow(page, "admin-overview-desktop");

    await page.locator('aside a[href="/manager"]').click();
    await expect(page).toHaveURL(/\/manager$/);
    await expect(page.getByText(/Admin view/i)).toBeVisible();
    await assertNoOverflow(page, "manager-from-admin-desktop");

    await logout(page);
  });
});
