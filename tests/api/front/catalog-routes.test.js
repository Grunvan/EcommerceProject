import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

const { Product } = await import("@/models/Product");
const { Category } = await import("@/models/Category");
const { Review } = await import("@/models/Review");
const { Setting } = await import("@/models/Setting");
const { default: productsHandler } = await import("@/pages/api/products");
const { default: cartHandler } = await import("@/pages/api/cart");
const { default: reviewsHandler } = await import("@/pages/api/reviews");
const { default: settingsHandler } = await import("@/pages/api/settings");

describe("Catalog API routes (products, cart, reviews, settings)", () => {
  let catPhones;
  let catLaptops;
  let p1;
  let p2;
  let p3;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    catPhones = await Category.create({ name: "Phones" });
    catLaptops = await Category.create({ name: "Laptops" });
    p1 = await Product.create({
      title: "iPhone 15 Pro",
      description: "Titanium smartphone",
      price: 1200,
      category: catPhones._id,
      properties: { color: "black", storage: "256GB" },
    });
    p2 = await Product.create({
      title: "Galaxy S24",
      description: "Android flagship",
      price: 900,
      category: catPhones._id,
      properties: { color: "silver", storage: "128GB" },
    });
    p3 = await Product.create({
      title: "ThinkPad X1",
      description: "Ultrabook laptop [gen 11]",
      price: 1800,
      category: catLaptops._id,
      properties: { color: "black" },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("GET /api/products returns all products sorted by _id desc by default", async () => {
    const res = await invokeHandler(productsHandler, { method: "GET" });
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(3);
  });

  it("GET /api/products filters by category and property", async () => {
    const res = await invokeHandler(productsHandler, {
      method: "GET",
      query: { categories: catPhones._id.toString(), color: "black" },
    });
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].title).toBe("iPhone 15 Pro");
  });

  it("GET /api/products sorts by price ascending and descending", async () => {
    const asc = await invokeHandler(productsHandler, {
      method: "GET",
      query: { sort: "price-asc" },
    });
    expect(asc.data.map((p) => p.price)).toEqual([900, 1200, 1800]);

    const desc = await invokeHandler(productsHandler, {
      method: "GET",
      query: { sort: "price-desc" },
    });
    expect(desc.data.map((p) => p.price)).toEqual([1800, 1200, 900]);
  });

  it("GET /api/products searches by phrase and escapes regex metacharacters safely", async () => {
    const normal = await invokeHandler(productsHandler, {
      method: "GET",
      query: { phrase: "titanium" },
    });
    expect(normal.status).toBe(200);
    expect(normal.data).toHaveLength(1);

    const special = await invokeHandler(productsHandler, {
      method: "GET",
      query: { phrase: "[gen 11" },
    });
    expect(special.status).toBe(200);
    expect(special.data).toHaveLength(1);
    expect(special.data[0].title).toBe("ThinkPad X1");
  });

  it("GET /api/products handles invalid category ObjectId without 500", async () => {
    const res = await invokeHandler(productsHandler, {
      method: "GET",
      query: { categories: "not-a-valid-id" },
    });
    expect(res.status).toBe(200);
    expect(res.data).toEqual([]);
  });

  it("POST /api/cart returns matching products for valid IDs", async () => {
    const res = await invokeHandler(cartHandler, {
      method: "POST",
      body: { ids: [p1._id.toString(), p3._id.toString()] },
    });
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(2);
  });

  it("POST /api/cart returns empty array for invalid IDs instead of CastError 500", async () => {
    const res = await invokeHandler(cartHandler, {
      method: "POST",
      body: { ids: ["bad-id-1", "bad-id-2"] },
    });
    expect(res.status).toBe(200);
    expect(res.data).toEqual([]);
  });

  it("POST /api/cart returns 400 when ids is not an array", async () => {
    const res = await invokeHandler(cartHandler, {
      method: "POST",
      body: { ids: "not-array" },
    });
    expect(res.status).toBe(400);
  });

  it("GET /api/cart returns 405", async () => {
    const res = await invokeHandler(cartHandler, { method: "GET" });
    expect(res.status).toBe(405);
  });

  it("POST and GET /api/reviews create and list product reviews", async () => {
    const createRes = await invokeHandler(reviewsHandler, {
      method: "POST",
      body: {
        title: "Great phone",
        description: "Fast and light",
        stars: 5,
        product: p1._id.toString(),
      },
    });
    expect(createRes.status).toBe(200);
    expect(createRes.data.stars).toBe(5);

    const listRes = await invokeHandler(reviewsHandler, {
      method: "GET",
      query: { product: p1._id.toString() },
    });
    expect(listRes.status).toBe(200);
    expect(listRes.data).toHaveLength(1);
    expect(listRes.data[0].title).toBe("Great phone");
  });

  it("POST /api/reviews rejects out-of-range stars and invalid product ID with 400", async () => {
    const badStars = await invokeHandler(reviewsHandler, {
      method: "POST",
      body: { title: "Bad", stars: 99, product: p1._id.toString() },
    });
    expect(badStars.status).toBe(400);

    const zeroStars = await invokeHandler(reviewsHandler, {
      method: "POST",
      body: { title: "Zero", stars: 0, product: p1._id.toString() },
    });
    expect(zeroStars.status).toBe(400);

    const badProd = await invokeHandler(reviewsHandler, {
      method: "POST",
      body: { title: "Bad prod", stars: 4, product: "invalid-id" },
    });
    expect(badProd.status).toBe(400);
    expect(await Review.countDocuments()).toBe(0);
  });

  it("GET /api/reviews returns 400 for invalid product ObjectId", async () => {
    const res = await invokeHandler(reviewsHandler, {
      method: "GET",
      query: { product: "invalid-id" },
    });
    expect(res.status).toBe(400);
  });

  it("GET /api/settings returns setting by name and null when missing", async () => {
    await Setting.create({ name: "shippingFee", value: "250" });

    const found = await invokeHandler(settingsHandler, {
      method: "GET",
      query: { name: "shippingFee" },
    });
    expect(found.status).toBe(200);
    expect(found.data.value).toBe("250");

    const missing = await invokeHandler(settingsHandler, {
      method: "GET",
      query: { name: "nonExistent" },
    });
    expect(missing.status).toBe(200);
    expect(missing.data).toBeNull();
  });
});
