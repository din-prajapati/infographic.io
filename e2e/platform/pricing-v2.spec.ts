import { test, expect, type Page } from "@playwright/test";

// US-PAY-131 — pricing page v2. Vite only: /payments/plans is mocked (annual off unless a test turns it on); every
// other call falls through. AC5 (Gate 2): 375 px and 1440 px, light and dark, no horizontal overflow.
const TIERS = ["FREE", "STARTER", "SOLO", "PRO", "TEAM", "AGENCY"];
const SHOTS = process.env.PRICING_SHOTS_DIR;
const PRICES: Record<string, [number, number]> = {
  FREE: [0, 0], STARTER: [1499, 14399], SOLO: [2999, 28799], PRO: [5999, 57599], TEAM: [11999, 115199], AGENCY: [24999, 239999],
};

async function open(page: Page, opts: { theme?: "light" | "dark"; annualEnabled?: boolean } = {}) {
  await page.addInitScript(theme => localStorage.setItem("theme", theme), opts.theme ?? "light");
  await page.route("**/api/v1/payments/plans", route =>
    route.fulfill({ json: { plans: [], annualEnabled: opts.annualEnabled ?? false } }));
  // The server-resolved prices (GET /pricing), at the v2 list prices.
  await page.route("**/api/v1/pricing", route => route.fulfill({ json: { plans: TIERS.map(tier => ({
    tier,
    monthly: { regularPrice: PRICES[tier][0], effectivePrice: PRICES[tier][0], campaignId: null },
    annual: { regularPrice: PRICES[tier][1], effectivePrice: PRICES[tier][1], campaignId: null },
  })) } }));
  await page.goto("/pricing", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("plan-card-AGENCY")).toBeVisible({ timeout: 30_000 });
}

test("TC-PAY-131-01 six plans with price + 18% GST, credits, ≈ designs and seats; no Brokerage", async ({ page }) => {
  await open(page);
  for (const tier of TIERS) await expect(page.getByTestId(`plan-card-${tier}`)).toBeVisible();
  await expect(page.locator('[data-testid^="plan-card-"]')).toHaveCount(6);
  await expect(page.getByTestId("plan-card-BROKERAGE")).toHaveCount(0);
  await expect(page.getByTestId("plan-card-STARTER")).toContainText("₹1,499");
  await expect(page.getByTestId("plan-card-AGENCY")).toContainText("₹24,999");
  await expect(page.getByTestId("gst-note-STARTER")).toHaveText(/\+18% GST/);
  await expect(page.getByTestId("gst-note-FREE")).toHaveCount(0);
  await expect(page.getByTestId("plan-credits-STARTER")).toHaveText("100 credits / mo");
  await expect(page.getByTestId("plan-designs-STARTER")).toContainText("≈ 10 designs");
  await expect(page.getByTestId("plan-seats-TEAM")).toHaveText("5 seats + shared pool");
  await expect(page.getByTestId("plan-seats-AGENCY")).toHaveText("10 seats + shared pool");
  await expect(page.getByTestId("plan-watermark-FREE")).toHaveText("Exports carry a small Buildographic mark");
  await expect(page.getByTestId("plan-watermark-SOLO")).toHaveText("Watermark-free export");
  await expect(page.locator("#plans-grid")).not.toContainText("Ultra");
});

test("AC2 launch pricing label and terms", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("launch-pricing")).toHaveText(/Launch pricing/i);
  await expect(page.getByTestId("launch-pricing-terms")).toContainText("Models and credit costs may change with 30 days' notice; credits already granted for a month are kept; we use third-party AI models.");
});

test("AC3 the annual toggle appears only when annual plans are on sale", async ({ page }) => {
  await open(page, { annualEnabled: false });
  await expect(page.getByTestId("billing-period-toggle")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, { annualEnabled: true });
  await expect(page.getByTestId("billing-period-toggle")).toBeVisible();
});

for (const width of [375, 1440]) {
  for (const theme of ["light", "dark"] as const) {
    test(`AC5 ${width}px ${theme}: no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, { theme });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      // Each card fits inside the viewport.
      for (const tier of TIERS) {
        const box = await page.getByTestId(`plan-card-${tier}`).boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(-1);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      }
      if (SHOTS) await page.locator("#plans-grid").screenshot({ path: `${SHOTS}/pricing-${width}-${theme}.png` });
    });
  }
}
