import { expect, test } from "@playwright/test";
import { ACCOUNTS, assertNoOverflow, loginAs } from "./helpers";

test.describe("Employee pages: Habits, Leaderboard, Profile & PWA shell", () => {
  test("visits Habits, Leaderboard, Profile, Badges, and /offline", async ({
    page,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await loginAs(page, ACCOUNTS.employee);

    // Habits
    await page.goto("/habits", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('section[aria-label="Weekly coach note"]'),
    ).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(page, `habits-${tag}`);

    const habitDetailLink = page.locator('a[href^="/habits/"]').first();
    if ((await habitDetailLink.count()) > 0) {
      await habitDetailLink.click();
      await page.waitForURL(/\/habits\/.+/, { timeout: 10_000 });
      await assertNoOverflow(page, `habit-detail-${tag}`);
    }

    // Leaderboard
    await page.goto("/leaderboard", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Climb the/i)).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(page, `leaderboard-${tag}`);

    await page.getByRole("button", { name: /^Company$/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /^All time$/i }).click();
    await page.waitForTimeout(400);
    await assertNoOverflow(page, `leaderboard-company-all-${tag}`);

    // Profile & Buddy picker & Badges
    await page.goto("/profile", { waitUntil: "domcontentloaded" });
    await expect(page.locator('section[aria-label="Mastery"]')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('section[aria-label="Badges"]')).toBeVisible();
    await assertNoOverflow(page, `profile-${tag}`);

    await page.getByRole("button", { name: /Change your buddy/i }).click();
    const buddyDialog = page.locator('[role="dialog"]');
    await expect(buddyDialog).toBeVisible();
    const buddyOption = buddyDialog.locator("button").nth(1);
    if ((await buddyOption.count()) > 0) {
      await buddyOption.click();
    }
    const saveBuddyBtn = buddyDialog.getByRole("button", {
      name: /Save buddy/i,
    });
    await expect(saveBuddyBtn).toBeVisible();
    await saveBuddyBtn.click();
    await expect(buddyDialog).not.toBeVisible({ timeout: 10_000 });

    const allBadgesLink = page.locator('a[href="/profile/badges"]');
    if ((await allBadgesLink.count()) > 0) {
      await allBadgesLink.click();
      await page.waitForURL(/\/profile\/badges$/);
      await assertNoOverflow(page, `profile-badges-${tag}`);
    }

    // PWA manifest and /offline shell
    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    await page.goto("/offline", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/offline/i).first()).toBeVisible();
    await assertNoOverflow(page, `offline-${tag}`);
  });
});
