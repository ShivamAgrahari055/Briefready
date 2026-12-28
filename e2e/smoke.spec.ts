import { test, expect } from "@playwright/test";

test.describe("BriefReady & ScopeGuard Smoke Journeys", () => {
  test("BriefReady home renders sample preview banner and validates short input", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/EXAMPLE PREVIEW/i)).toBeVisible();

    const textarea = page.locator("#client-request");
    await textarea.fill("Too short");
    await page.getByRole("button", { name: /Analyse/i }).click();

    await expect(page.getByText(/between 30 and 12,000|at least 30/i)).toBeVisible();
  });

  test("ScopeGuard loads, opens Create New Project modal, and closes cleanly", async ({ page }) => {
    await page.goto("/scopeguard");
    await expect(page.getByText(/How to Use ScopeGuard/i)).toBeVisible();

    await page.getByRole("button", { name: /Create New Project/i }).click();
    await expect(page.getByLabel(/PROJECT NAME/i)).toBeVisible();

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByLabel(/PROJECT NAME/i)).not.toBeVisible();
  });

  test("Shareable brief route handles unknown version gracefully", async ({ page }) => {
    await page.goto("/brief/nonexistent-version-id");
    await expect(page.getByText(/Brief Unavailable/i)).toBeVisible();
  });
});
