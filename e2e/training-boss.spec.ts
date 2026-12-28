import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  assertNoOverflow,
  dismissCelebrations,
  loginAs,
  playGuidedScenarioToResult,
} from "./helpers";

test.describe("Employee training & AI boss chat", () => {
  test("plays guided scenarios start-to-result and completes AI boss call", async ({
    page,
  }, testInfo) => {
    await loginAs(page, ACCOUNTS.employee);

    await page.goto("/training", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Handling Complaints/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await assertNoOverflow(page, `training-${testInfo.project.name}`);

    await page.goto("/training/handling-complaints", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("heading", { name: /Handling Complaints/i }),
    ).toBeVisible({ timeout: 15_000 });
    await assertNoOverflow(
      page,
      `training-category-${testInfo.project.name}`,
    );

    // Ensure levels 3 & 4 are completed to unlock Level 5 (Boss), or replay Level 1 if already unlocked.
    const level4Link = page.locator(
      'a[href="/training/handling-complaints/4"]',
    );
    const bossLink = page.locator(
      'a[href="/training/handling-complaints/boss"]',
    );

    if ((await bossLink.count()) === 0) {
      if ((await level4Link.count()) === 0) {
        await page.goto("/training/handling-complaints/3", {
          waitUntil: "networkidle",
        });
        await playGuidedScenarioToResult(page);
      }
      await page.goto("/training/handling-complaints/4", {
        waitUntil: "networkidle",
      });
      await playGuidedScenarioToResult(page);
    } else {
      await page.goto("/training/handling-complaints/1", {
        waitUntil: "networkidle",
      });
      await playGuidedScenarioToResult(page);
    }

    // Verify result screen shows score & XP
    await expect(page.getByText(/XP earned/i)).toBeVisible();
    await assertNoOverflow(page, `training-result-${testInfo.project.name}`);

    // Now open Boss Level
    await page.goto("/training/handling-complaints/boss", {
      waitUntil: "networkidle",
    });
    await expect(
      page.getByRole("button", { name: /Start call/i }),
    ).toBeVisible({ timeout: 10_000 });
    await assertNoOverflow(page, `boss-intro-${testInfo.project.name}`);

    await page.getByRole("button", { name: /Start call/i }).click();
    const replyBox = page.locator('textarea[aria-label="Your reply"]');
    await expect(replyBox).toBeVisible({ timeout: 10_000 });

    const replies = [
      "I am really sorry this happened. I understand how frustrating this must be and I will personally check this right now.",
      "I take full ownership of this mistake and I will process your full refund today and follow up with a reference number.",
      "I apologize again for the inconvenience. Your replacement and refund are confirmed today so you do not have to wait.",
      "Thank you for bearing with me. I have escalated and fixed this personally today with a follow-up call scheduled.",
      "I completely understand why you feel this way. I am personally sending your refund confirmation and reference right now.",
      "I am sorry for all the trouble earlier. Let me confirm your refund is settled today and I will call you back to verify.",
      "You are right to expect better. I take ownership and have guaranteed the refund and replacement within today.",
      "I appreciate your patience. Everything is confirmed today with a reference number and my direct follow-up.",
    ];

    for (const msg of replies) {
      const seeResultBtn = page.getByRole("button", { name: /See result/i });
      if ((await seeResultBtn.count()) > 0 && (await seeResultBtn.isVisible())) {
        break;
      }
      await expect(replyBox).toBeEnabled({ timeout: 15_000 });
      await replyBox.fill(msg);
      await page.getByRole("button", { name: /Send reply/i }).click();
      // Wait for assistant reply stream to finish (textarea re-enabled or See result appears)
      await Promise.race([
        page
          .getByRole("button", { name: /See result/i })
          .waitFor({ state: "visible", timeout: 15_000 }),
        expect(replyBox).toBeEnabled({ timeout: 15_000 }),
      ]);
      await page.waitForTimeout(200);
    }

    const seeResultBtn = page.getByRole("button", { name: /See result/i });
    await expect(seeResultBtn).toBeVisible({ timeout: 15_000 });
    await seeResultBtn.click();

    await expect(
      page.locator('section[aria-label="Boss result"]'),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/How you did/i)).toBeVisible();
    await assertNoOverflow(page, `boss-result-${testInfo.project.name}`);
    await dismissCelebrations(page);
  });
});
