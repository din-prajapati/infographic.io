import { test, expect, type Page } from "@playwright/test";

// US-PAY-130 AC4 — annual plans sell only when ANNUAL_PLANS_ENABLED is on. The pricing page reads the flag from
// GET /payments/plans (`annualEnabled`) and hides the Monthly / Yearly toggle while it is off; turning it on needs no
// code change. Vite only: /payments/plans is mocked, every other API call falls through to the dev server.
async function pricing(page: Page, annualEnabled: boolean | undefined) {
  await page.route("**/api/v1/payments/plans", route =>
    route.fulfill({ json: { plans: [], ...(annualEnabled === undefined ? {} : { annualEnabled }) } }));
  await page.goto("/pricing", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Solo", exact: true })).toBeVisible({ timeout: 30_000 });
}

test("TC-PAY-130-05 flag off: no Monthly / Yearly toggle", async ({ page }) => {
  await pricing(page, false);
  await expect(page.getByTestId("billing-period-toggle")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Yearly/ })).toHaveCount(0);
});

test("TC-PAY-130-05 unknown flag (older API): the toggle stays hidden", async ({ page }) => {
  await pricing(page, undefined);
  await expect(page.getByTestId("billing-period-toggle")).toHaveCount(0);
});

test("TC-PAY-130-05 flag on: the toggle is shown", async ({ page }) => {
  await pricing(page, true);
  await expect(page.getByTestId("billing-period-toggle")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Yearly/ })).toBeVisible();
});
