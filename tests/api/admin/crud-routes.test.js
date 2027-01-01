import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

vi.mock("next-auth", () => ({
  default: vi.fn(() => vi.fn()),
  getServerSession: vi.fn().mockResolvedValue({ user: { email: "grunvan@gmail.com" } }),
}));

vi.mock("@/lib/mongodb", () => ({
  default: Promise.resolve({ db: () => ({ collection: () => ({}) }) }),
}));

const { Product } = await import("@/models/Product");
const { Category } = await import("@/models/Category");
const { Admin } = await import("@/models/Admin");
const { Setting } = await import("@/models/Setting");
const { default: productsHandler } = await import("@/pages/api/products");
const { default: categoriesHandler } = await import("@/pages/api/categories");
const { default: adminsHandler } = await import("@/pages/api/admins");
const { default: settingsHandler } = await import("@/pages/api/settings");

describe("Admin CRUD API routes (products, categories, admins, settings)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("POST /api/products creates product and GET lists / fetches by id", async () => {
    const createRes = await invokeHandler(productsHandler, {
      method: "POST",
      body: { title: "MacBook Pro", description: "M3 laptop", price: 2500 },
    });
    expect(createRes.status).toBe(200);
    expect(createRes.data.title).toBe("MacBook Pro");

    const listRes = await invokeHandler(productsHandler, { method: "GET" });
    expect(listRes.status).toBe(200);
    expect(listRes.data).toHaveLength(1);

    const oneRes = await invokeHandler(productsHandler, {
      method: "GET",
      query: { id: createRes.data._id },
    });
    expect(oneRes.status).toBe(200);
    expect(oneRes.data.price).toBe(2500);
  });

  it("POST /api/products rejects missing title or negative price with 400", async () => {
    const noTitle = await invokeHandler(productsHandler, {
      method: "POST",
      body: { title: "", price: 100 },
    });
    expect(noTitle.status).toBe(400);

    const negPrice = await invokeHandler(productsHandler, {
      method: "POST",
      body: { title: "Bad Item", price: -50 },
    });
    expect(negPrice.status).toBe(400);
  });

  it("GET/PUT/DELETE /api/products reject invalid ObjectId with 400", async () => {
    const badGet = await invokeHandler(productsHandler, {
      method: "GET",
      query: { id: "not-valid" },
    });
    expect(badGet.status).toBe(400);

    const badPut = await invokeHandler(productsHandler, {
      method: "PUT",
      body: { _id: "not-valid", title: "X", price: 10 },
    });
    expect(badPut.status).toBe(400);

    const badDel = await invokeHandler(productsHandler, {
      method: "DELETE",
      query: { id: "not-valid" },
    });
    expect(badDel.status).toBe(400);
  });

  it("PUT and DELETE /api/products update and remove product", async () => {
    const prod = await Product.create({ title: "Old Title", price: 100 });

    const putRes = await invokeHandler(productsHandler, {
      method: "PUT",
      body: { _id: prod._id.toString(), title: "New Title", price: 150 },
    });
    expect(putRes.status).toBe(200);
    const updated = await Product.findById(prod._id);
    expect(updated.title).toBe("New Title");
    expect(updated.price).toBe(150);

    const delRes = await invokeHandler(productsHandler, {
      method: "DELETE",
      query: { id: prod._id.toString() },
    });
    expect(delRes.status).toBe(200);
    expect(await Product.countDocuments()).toBe(0);
  });

  it("CRUD /api/categories creates parent/child, updates and deletes", async () => {
    const parentRes = await invokeHandler(categoriesHandler, {
      method: "POST",
      body: { name: "Electronics", properties: [] },
    });
    expect(parentRes.status).toBe(200);

    const childRes = await invokeHandler(categoriesHandler, {
      method: "POST",
      body: { name: "Phones", parentCategory: parentRes.data._id, properties: [{ name: "color", values: ["black"] }] },
    });
    expect(childRes.status).toBe(200);

    const listRes = await invokeHandler(categoriesHandler, { method: "GET" });
    expect(listRes.status).toBe(200);
    expect(listRes.data).toHaveLength(2);

    const putRes = await invokeHandler(categoriesHandler, {
      method: "PUT",
      body: { _id: childRes.data._id, name: "Smartphones", parentCategory: parentRes.data._id, properties: [] },
    });
    expect(putRes.status).toBe(200);
    expect((await Category.findById(childRes.data._id)).name).toBe("Smartphones");

    const delRes = await invokeHandler(categoriesHandler, {
      method: "DELETE",
      query: { _id: childRes.data._id },
    });
    expect(delRes.status).toBe(200);
    expect(await Category.countDocuments()).toBe(1);
  });

  it("POST/PUT/DELETE /api/categories reject missing name or invalid ObjectId with 400", async () => {
    const badPost = await invokeHandler(categoriesHandler, {
      method: "POST",
      body: { name: "   " },
    });
    expect(badPost.status).toBe(400);

    const badDel = await invokeHandler(categoriesHandler, {
      method: "DELETE",
      query: { _id: "bad-id" },
    });
    expect(badDel.status).toBe(400);
  });

  it("CRUD /api/admins creates, prevents duplicates, lists and deletes", async () => {
    const createRes = await invokeHandler(adminsHandler, {
      method: "POST",
      body: { email: "newadmin@example.com" },
    });
    expect(createRes.status).toBe(200);

    const dupRes = await invokeHandler(adminsHandler, {
      method: "POST",
      body: { email: "newadmin@example.com" },
    });
    expect(dupRes.status).toBe(400);

    const listRes = await invokeHandler(adminsHandler, { method: "GET" });
    expect(listRes.status).toBe(200);
    expect(listRes.data).toHaveLength(1);

    const delRes = await invokeHandler(adminsHandler, {
      method: "DELETE",
      query: { _id: createRes.data._id },
    });
    expect(delRes.status).toBe(200);
    expect(await Admin.countDocuments()).toBe(0);
  });

  it("POST/DELETE /api/admins reject invalid email and invalid ObjectId with 400", async () => {
    const badEmail = await invokeHandler(adminsHandler, {
      method: "POST",
      body: { email: "not-an-email" },
    });
    expect(badEmail.status).toBe(400);

    const badDel = await invokeHandler(adminsHandler, {
      method: "DELETE",
      query: { _id: "bad-id" },
    });
    expect(badDel.status).toBe(400);
  });

  it("PUT and GET /api/settings upsert setting and reject missing name", async () => {
    const badPut = await invokeHandler(settingsHandler, {
      method: "PUT",
      body: { name: "", value: "100" },
    });
    expect(badPut.status).toBe(400);

    const createRes = await invokeHandler(settingsHandler, {
      method: "PUT",
      body: { name: "shippingFee", value: "200" },
    });
    expect(createRes.status).toBe(200);
    expect(createRes.data.value).toBe("200");

    const updateRes = await invokeHandler(settingsHandler, {
      method: "PUT",
      body: { name: "shippingFee", value: "350" },
    });
    expect(updateRes.status).toBe(200);
    expect((await Setting.findOne({ name: "shippingFee" })).value).toBe("350");

    const getRes = await invokeHandler(settingsHandler, {
      method: "GET",
      query: { name: "shippingFee" },
    });
    expect(getRes.status).toBe(200);
    expect(getRes.data.value).toBe("350");
  });
});
