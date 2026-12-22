import { test, expect } from "@playwright/test";
test("browse, add, reload and guard checkout", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Shop Now" }).click();
  await page.getByRole("button", { name: "Add to Cart", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Free shipping unlocked")).toBeVisible({
    timeout: 30000,
  });
  await dialog.getByText("View full cart", { exact: false }).click();
  await page.waitForURL("**/cart");
  await page.reload();
  await page.getByRole("link", { name: "Checkout", exact: true }).click();
  await expect(page).toHaveURL(/login.*checkout/);
});
test("load a product rail and switch slides", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(page.getByText("Small size.", { exact: true })).toBeVisible();
  const heading = page.getByRole("heading", { name: "Best Sellers" });
  await heading.scrollIntoViewIfNeeded();
  await page.getByLabel("Quick view").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
test("search, filter and mobile navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByPlaceholder("Search products").fill("aero");
  await page.getByRole("button", { name: "Submit search" }).click();
  await expect(page).toHaveURL(/search\?q=aero/);
  await expect(page.getByText("4 products")).toBeVisible();
  await page.getByLabel("max price").fill("7999");
  await page.getByText("Apply filters").click();
  await expect(page.getByText("2 products")).toBeVisible({ timeout: 15000 });
  await page.goto("/admin");
  await expect(page).toHaveURL(/login.*admin/);
});
