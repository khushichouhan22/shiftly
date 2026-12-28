import { expect, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "demo1234";

export const ACCOUNTS = {
  employee: "aarohi@shiftly.demo",
  manager: "manager.a@shiftly.demo",
  admin: "admin@shiftly.demo",
} as const;

export async function waitForStreamedContent(page: Page): Promise<void> {
  // Next.js cacheComponents streams <Suspense> content after initial shell paint.
  await page
    .locator('[role="status"]:has-text("Loading")')
    .first()
    .waitFor({ state: "detached", timeout: 15_000 })
    .catch(() => {});
  await page.waitForFunction(
    () => document.body.innerText.trim().length > 20,
    undefined,
    { timeout: 15_000 },
  );
}

export async function loginAs(
  page: Page,
  email: string,
  password: string = DEMO_PASSWORD,
): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith("/login"), {
      timeout: 15_000,
    }),
    page.locator('button[type="submit"]').click(),
  ]);
  await waitForStreamedContent(page);
  await dismissCelebrations(page);
}

export async function logout(page: Page): Promise<void> {
  await dismissCelebrations(page);
  const logoutBtn = page
    .locator('button[type="submit"]', { hasText: /Log out/i })
    .first();
  if ((await logoutBtn.count()) > 0 && (await logoutBtn.isVisible())) {
    await Promise.all([
      page.waitForURL(
        (u) =>
          u.pathname.startsWith("/login") || u.pathname.startsWith("/welcome"),
        { timeout: 15_000 },
      ),
      logoutBtn.click(),
    ]);
    await waitForStreamedContent(page);
    return;
  }
  await page.context().clearCookies();
}

export async function dismissCelebrations(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) {
    const dialog = page.locator('[role="dialog"]').filter({
      hasText: /LEVEL|NEW|STREAK|QUEST|HABIT/i,
    });
    if ((await dialog.count()) === 0) break;
    const btn = dialog
      .first()
      .locator("button", { hasText: /Nice!|Keep it going/i });
    if ((await btn.count()) > 0 && (await btn.first().isVisible())) {
      await btn.first().click();
      await page.waitForTimeout(250);
    } else {
      break;
    }
  }
}

export async function assertNoOverflow(
  page: Page,
  label: string,
): Promise<void> {
  await waitForStreamedContent(page);
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    textLen: document.body.innerText.trim().length,
  }));
  expect(metrics.textLen, `${label}: body text should not be empty`).toBeGreaterThan(20);
  expect(
    metrics.scrollWidth,
    `${label}: horizontal overflow (${metrics.scrollWidth} > ${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

/**
 * Plays an open guided scenario from the first question through to the ResultScreen.
 */
export async function playGuidedScenarioToResult(page: Page): Promise<void> {
  const resultSection = page.locator('section[aria-label="Scenario result"]');
  const choiceButtons = page
    .locator("ul li button")
    .filter({ hasNotText: /Try again/i });

  for (let step = 0; step < 10; step++) {
    await expect(choiceButtons.first().or(resultSection)).toBeVisible({
      timeout: 15_000,
    });

    if (await resultSection.isVisible()) {
      break;
    }

    await choiceButtons.first().click();

    const nextBtn = page.locator("button", { hasText: /Continue|See result/i });
    await expect(nextBtn).toBeVisible({ timeout: 10_000 });
    await nextBtn.click();

    await page.waitForTimeout(300);
  }

  await expect(resultSection).toBeVisible({ timeout: 15_000 });
  await dismissCelebrations(page);
}
