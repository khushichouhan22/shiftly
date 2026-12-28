import { expect, test } from "@playwright/test";
import { ACCOUNTS, assertNoOverflow, loginAs, logout } from "./helpers";

test.describe("Admin panel: users, scenario publish, badges", () => {
  test("creates/edits/deletes user, publishes scenario, and creates/edits/deletes badge", async ({
    page,
  }) => {
    await loginAs(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/admin$/);

    // 1. Users CRUD
    await page.locator('aside a[href="/admin/users"]').click();
    await expect(page).toHaveURL(/\/admin\/users$/);
    await expect(
      page.getByRole("table", { name: "Users directory" }),
    ).toBeVisible();
    await assertNoOverflow(page, "admin-users");

    await page.getByRole("button", { name: /Add user/i }).click();
    const userModal = page.locator('[role="dialog"]');
    await userModal.locator('input[name="name"]').fill("E2E User");
    await userModal.locator('input[name="email"]').fill("e2e.user@shiftly.demo");
    await userModal.locator('input[name="password"]').fill("Password123!");
    await userModal.getByRole("button", { name: /^Create user$/i }).click();
    await expect(page.getByText("Created E2E User.")).toBeVisible();

    const userRow = page.locator("tr", { hasText: "e2e.user@shiftly.demo" });
    await userRow.getByRole("button", { name: /^Edit$/i }).click();
    await page.locator('[role="dialog"] input[name="name"]').fill("E2E User Edited");
    await page.locator('[role="dialog"]').getByRole("button", { name: /^Save changes$/i }).click();
    await expect(page.getByText("Updated E2E User Edited.")).toBeVisible();

    const editedRow = page.locator("tr", { hasText: "e2e.user@shiftly.demo" });
    await editedRow.getByRole("button", { name: /^Delete$/i }).click();
    await page
      .locator('[role="dialog"]')
      .getByRole("button", { name: /^Delete user$/i })
      .click();
    await expect(page.getByText("Deleted E2E User Edited.")).toBeVisible();

    // 2. Scenario draft -> add step -> save -> publish
    await page.locator('aside a[href="/admin/scenarios"]').click();
    await expect(page).toHaveURL(/\/admin\/scenarios$/);
    await expect(
      page.getByRole("table", { name: /Scenarios/i }),
    ).toBeVisible();
    await assertNoOverflow(page, "admin-scenarios");

    await page.getByRole("button", { name: /New draft/i }).click();
    const dialog = page.locator('[role="dialog"]');
    await dialog
      .locator('input[placeholder*="damaged"]')
      .fill("E2E [Custom] Scenario");
    await dialog
      .locator("select")
      .nth(0)
      .selectOption({ label: "Problem Solving" })
      .catch(() => {});
    await dialog.locator("select").nth(1).selectOption("4");
    await dialog
      .locator('textarea[placeholder*="customer context"]')
      .fill("Customer needs a quick billing adjustment.");
    await dialog.getByRole("button", { name: /^Create draft$/i }).click();

    await page.waitForURL(/\/admin\/scenarios\/.+/, { timeout: 10_000 });
    await expect(page.getByText(/Scenario details/i)).toBeVisible();

    await page.getByRole("button", { name: /\+ Add step/i }).click();
    await page
      .locator('textarea[placeholder*="customer says"]')
      .fill("Can you fix my duplicate invoice right now?");
    const choiceTextareas = page.locator(
      'textarea[placeholder="Employee reply option..."]',
    );
    await choiceTextareas
      .nth(0)
      .fill("I am sorry about that—I am issuing the adjustment today.");
    await choiceTextareas.nth(1).fill("Please email billing later.");
    const feedbackTextareas = page.locator(
      'textarea[placeholder*="Coaching feedback"]',
    );
    await feedbackTextareas.nth(0).fill("Clear ownership and fast action.");
    await feedbackTextareas.nth(1).fill("Too slow and passive.");

    await page.getByRole("button", { name: /^Save changes$/i }).click();
    await expect(page.getByText("Scenario saved.")).toBeVisible();

    await page
      .locator('header button:has-text("Publish"), main button:has-text("Publish")')
      .first()
      .click();
    await page
      .locator('[role="dialog"]')
      .getByRole("button", { name: /Save & publish/i })
      .click();
    await expect(page.getByText("Published!")).toBeVisible();
    await assertNoOverflow(page, "admin-scenario-editor");

    // 3. Badges CRUD
    await page.locator('aside a[href="/admin/badges"]').click();
    await expect(page).toHaveURL(/\/admin\/badges$/);
    await expect(page.getByRole("table", { name: /Badges/i })).toBeVisible();
    await assertNoOverflow(page, "admin-badges");

    await page.getByRole("button", { name: /New badge/i }).click();
    await page
      .locator('input[placeholder*="Quick Responder"]')
      .fill("E2E Champion");
    await page
      .locator('textarea[placeholder*="Explain how"]')
      .fill("Awarded for passing end-to-end verification.");
    await page
      .locator('[role="dialog"]')
      .getByRole("button", { name: /^Create badge$/i })
      .click();
    await expect(page.getByText('Created badge "E2E Champion".')).toBeVisible();

    const badgeRow = page.locator("tr", { hasText: "E2E Champion" });
    await badgeRow.getByRole("button", { name: /^Edit$/i }).click();
    await page
      .locator('input[placeholder*="Quick Responder"]')
      .fill("E2E Champion Edited");
    await page
      .locator('[role="dialog"]')
      .getByRole("button", { name: /^Save changes$/i })
      .click();
    await expect(
      page.getByText('Saved changes to "E2E Champion Edited".'),
    ).toBeVisible();

    const badgeEditedRow = page.locator("tr", {
      hasText: "E2E Champion Edited",
    });
    await badgeEditedRow.getByRole("button", { name: /^Delete$/i }).click();
    await page
      .locator('[role="dialog"]')
      .getByRole("button", { name: /^Delete badge$/i })
      .click();
    await expect(
      page.getByText('Deleted badge "E2E Champion Edited".'),
    ).toBeVisible();

    await logout(page);
  });
});
