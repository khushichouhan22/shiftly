import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  assertNoOverflow,
  dismissCelebrations,
  loginAs,
} from "./helpers";

test.describe("Arcade (/arcade) & Skill Arcade (/games)", () => {
  test("opens /arcade and starts + pauses Shift Rush", async ({
    page,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await loginAs(page, ACCOUNTS.employee);

    await page.goto("/arcade", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Shift Rush")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Parcel Tower")).toBeVisible();
    await expect(page.getByText("Calm Cannon")).toBeVisible();
    await assertNoOverflow(page, `arcade-hub-${tag}`);

    await page.locator('a[href="/arcade/shift-rush"]').click();
    await page.waitForURL(/\/arcade\/shift-rush$/);
    await expect(
      page.locator('[role="dialog"]').getByRole("button", { name: /^Play$/ }),
    ).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(page, `arcade-shift-rush-intro-${tag}`);

    await page
      .locator('[role="dialog"]')
      .getByRole("button", { name: /^Play$/ })
      .click();
    const pauseBtn = page.getByRole("button", { name: /Pause/i });
    await expect(pauseBtn).toBeVisible({ timeout: 15_000 });
    await pauseBtn.click();

    const pauseDialog = page.locator('[role="dialog"][aria-label="Paused"]');
    await expect(pauseDialog).toBeVisible();
    await pauseDialog.locator('a[href="/arcade"]').click();
    await expect(page).toHaveURL(/\/arcade$/);
  });

  test("clicks through /games hub and all 5 mini-games", async ({
    page,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await loginAs(page, ACCOUNTS.employee);

    await page.goto("/games", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Team Shift Goal/i)).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("Ticket Blitz")).toBeVisible();
    await expect(page.getByText("Fix the Reply")).toBeVisible();
    await expect(page.getByText("Calm the Meter")).toBeVisible();
    await expect(page.getByText("Tone Match")).toBeVisible();
    await expect(page.getByText("Streak Chest")).toBeVisible();
    await assertNoOverflow(page, `games-hub-${tag}`);

    // 1. Ticket Blitz
    await page.locator('a[href="/games/ticket-blitz"]').click();
    await page.waitForURL(/\/games\/ticket-blitz$/);
    await expect(
      page.getByRole("button", { name: /Start 60s blitz/i }),
    ).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(page, `games-ticket-blitz-intro-${tag}`);
    await page.getByRole("button", { name: /Start 60s blitz/i }).click();
    await expect(
      page.getByRole("button", { name: /Apologize & Fix/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Apologize & Fix/i }).click();
    await assertNoOverflow(page, `games-ticket-blitz-play-${tag}`);

    // 2. Fix the Reply
    await page.goto("/games/fix-the-reply", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Step 1: Tap the bad line/i)).toBeVisible({
      timeout: 15_000,
    });
    await assertNoOverflow(page, `games-fix-reply-${tag}`);

    // 3. Calm the Meter (complete full 3-turn game after >=5.4s so server saves XP)
    await page.goto("/games/calm-the-meter", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Turn 1 \/ 3/i)).toBeVisible({
      timeout: 15_000,
    });
    const calmStart = Date.now();
    await assertNoOverflow(page, `games-calm-meter-${tag}`);
    const choiceCardButtons = page
      .locator("main button")
      .filter({ has: page.locator("span", { hasText: /^[ABC]$/ }) });
    for (let t = 0; t < 3; t++) {
      await expect(choiceCardButtons.first()).toBeVisible({ timeout: 10_000 });
      await choiceCardButtons.first().click();
      if (t === 2) {
        const elapsed = Date.now() - calmStart;
        if (elapsed < 5400) {
          await page.waitForTimeout(5400 - elapsed);
        }
      }
      const nextBtn = page
        .getByRole("button", { name: /Next turn|See final|Finish|Next/i })
        .first();
      await expect(nextBtn).toBeVisible({ timeout: 5_000 });
      await nextBtn.click();
    }
    await expect(page.getByText(/Final Customer Mood/i)).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/\+\d+ XP|Daily XP cap reached/i)).toBeVisible({
      timeout: 10_000,
    });
    await dismissCelebrations(page);
    await assertNoOverflow(page, `games-calm-meter-result-${tag}`);

    // 4. Tone Match
    await page.goto("/games/tone-match", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByText(/Pick the reply that fits this customer/i),
    ).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(page, `games-tone-match-${tag}`);

    // 5. Streak Chest
    await page.goto("/games/streak-chest", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/day streak/i)).toBeVisible({ timeout: 15_000 });
    const openChestBtn = page.getByRole("button", {
      name: /Open today's chest/i,
    });
    if ((await openChestBtn.count()) > 0 && (await openChestBtn.isVisible())) {
      await openChestBtn.click();
      await expect(page.getByText(/Chest/i).first()).toBeVisible();
      await dismissCelebrations(page);
    } else {
      await expect(page.getByText(/already claimed/i)).toBeVisible();
    }
    await assertNoOverflow(page, `games-streak-chest-${tag}`);
  });
});
