import { expect, test } from "@playwright/test";

const FRONT_URL = process.env.FRONT_URL || "http://127.0.0.1:3000";

test.describe("Storefront E2E (ecommerce-front)", () => {
  test("home page renders featured product and seeded catalog items", async ({ page }) => {
    await page.goto(FRONT_URL);
    await expect(page.getByText("iPhone 15 Pro").first()).toBeVisible();
    await expect(page.getByText("Galaxy S24").first()).toBeVisible();
    await expect(page.getByText("ThinkPad X1 Carbon").first()).toBeVisible();
  });

  test("catalog page lists products and opens product detail page", async ({ page }) => {
    await page.goto(`${FRONT_URL}/products`);
    await expect(page.getByRole("heading", { name: "All products" })).toBeVisible();

    await page.getByRole("link", { name: "ThinkPad X1 Carbon" }).first().click();
    await expect(page).toHaveURL(/\/product\/[a-f0-9]{24}/);
    await expect(page.getByRole("heading", { name: "ThinkPad X1 Carbon" })).toBeVisible();
    await expect(page.getByText("150000")).toBeVisible();
  });

  test("search page filters products dynamically by query", async ({ page }) => {
    await page.goto(`${FRONT_URL}/search`);
    const searchInput = page.locator("input").first();
    await searchInput.fill("ThinkPad");
    await expect(page.getByText("ThinkPad X1 Carbon")).toBeVisible();
    await expect(page.getByText("Galaxy S24")).not.toBeVisible();
  });

  test("categories page displays seeded categories", async ({ page }) => {
    await page.goto(`${FRONT_URL}/categories`);
    await expect(page.getByText("Smartphones").first()).toBeVisible();
    await expect(page.getByText("Laptops").first()).toBeVisible();
  });

  test("add item to cart, increment, decrement to empty and verify reload persistence", async ({ page }) => {
    await page.goto(`${FRONT_URL}/products`);
    await page.getByRole("link", { name: "Galaxy S24" }).first().click();
    await expect(page.getByRole("heading", { name: "Galaxy S24" })).toBeVisible();

    await page.getByRole("button", { name: /В корзину/i }).click();
    await page.goto(`${FRONT_URL}/cart`);
    await expect(page.getByRole("heading", { name: "Корзина" })).toBeVisible();
    await expect(page.getByText("Galaxy S24")).toBeVisible();

    await page.getByRole("button", { name: "+" }).first().click();
    await expect(page.getByText("170000").first()).toBeVisible();

    await page.getByRole("button", { name: "-" }).first().click();
    await page.getByRole("button", { name: "-" }).first().click();
    await expect(page.getByText("Ваша корзина пуста")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Ваша корзина пуста")).toBeVisible();
  });

  test("checkout flow submits order and redirects to mocked payment confirmation", async ({ page }) => {
    await page.goto(`${FRONT_URL}/products`);
    await page.getByRole("link", { name: "iPhone 15 Pro" }).first().click();
    await page.getByRole("button", { name: /В корзину/i }).click();

    await page.goto(`${FRONT_URL}/cart`);
    await expect(page.getByText("iPhone 15 Pro")).toBeVisible();

    await page.locator('input[name="name"]').fill("Ivan Grunin");
    await page.locator('input[name="country"]').fill("Russia");
    await page.locator('input[name="city"]').fill("Saint Petersburg");
    await page.locator('input[name="postalCode"]').fill("190000");
    await page.locator('input[name="streetAddress"]').fill("Nevsky 10");
    await page.locator('input[name="email"]').fill("ivan@example.com");

    await page.getByRole("button", { name: /Перейти к оплате/i }).click();
    await expect(page).toHaveURL(/\/cart\?success=1/);
    await expect(page.getByRole("heading", { name: /Thanks for your order/i })).toBeVisible();
  });

  test("product API serves seeded products over HTTP", async ({ request }) => {
    const resp = await request.get(`${FRONT_URL}/api/products?sort=price-asc`);
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.length).toBeGreaterThanOrEqual(3);
    expect(body[0].price).toBeLessThanOrEqual(body[1].price);
  });
});
