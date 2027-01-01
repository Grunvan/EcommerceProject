import { expect, test } from "@playwright/test";

const ADMIN_URL = process.env.ADMIN_URL || "http://127.0.0.1:3001";
const FRONT_URL = process.env.FRONT_URL || "http://127.0.0.1:3000";

test.describe("Admin Panel E2E (ecommerce-admin)", () => {
  test("admin products page loads with test session bypass", async ({ page }) => {
    await page.goto(`${ADMIN_URL}/products`);
    await expect(page.getByRole("link", { name: /Добавить новый продукт/i })).toBeVisible();
    await expect(page.getByText("iPhone 15 Pro")).toBeVisible();
  });

  test("categories CRUD: create, verify in table and delete via API/UI", async ({ page, request }) => {
    await page.goto(`${ADMIN_URL}/categories`);
    await expect(page.getByRole("cell", { name: "Smartphones" })).toBeVisible();

    const nameInput = page.locator("form input[type='text']").first();
    await nameInput.fill("E2E Accessories");
    await page.getByRole("button", { name: "Сохранить" }).click();

    await expect(page.getByRole("cell", { name: "E2E Accessories" })).toBeVisible();

    const listResp = await request.get(`${ADMIN_URL}/api/categories`);
    const cats = await listResp.json();
    const created = cats.find((c) => c.name === "E2E Accessories");
    expect(created).toBeTruthy();

    const delResp = await request.delete(`${ADMIN_URL}/api/categories?_id=${created._id}`);
    expect(delResp.status()).toBe(200);
  });

  test("products CRUD: create product in admin, verify on storefront and clean up", async ({ page, request }) => {
    await page.goto(`${ADMIN_URL}/products/new`);
    await page.locator('input[placeholder="product name"]').fill("Playwright Studio Headset");
    await page.locator('textarea[placeholder="description"]').fill("Created during Playwright E2E");
    await page.locator('input[placeholder="price"]').fill("4990");
    await page.getByRole("button", { name: "Сохранить" }).click();

    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByText("Playwright Studio Headset")).toBeVisible();

    const frontResp = await request.get(`${FRONT_URL}/api/products?phrase=Playwright`);
    expect(frontResp.status()).toBe(200);
    const frontItems = await frontResp.json();
    expect(frontItems.some((p) => p.title === "Playwright Studio Headset")).toBe(true);

    const createdId = frontItems.find((p) => p.title === "Playwright Studio Headset")._id;
    const delResp = await request.delete(`${ADMIN_URL}/api/products?id=${createdId}`);
    expect(delResp.status()).toBe(200);
  });

  test("orders page renders orders table", async ({ page }) => {
    await page.goto(`${ADMIN_URL}/orders`);
    await expect(page.locator("table")).toBeVisible();
  });

  test("settings page loads shipping fee setting", async ({ page }) => {
    await page.goto(`${ADMIN_URL}/settings`);
    await expect(page.locator("input[type='number']").first()).toHaveValue("500");
  });
});
