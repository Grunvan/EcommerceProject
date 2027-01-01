import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

const mockGetServerSession = vi.fn();

vi.mock("next-auth", () => ({
  getServerSession: mockGetServerSession,
}));

vi.mock("@/pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));

const { Order } = await import("@/models/Order");
const { Product } = await import("@/models/Product");
const { WishedProduct } = await import("@/models/WishedProduct");
const { Address } = await import("@/models/Address");
const { default: ordersHandler } = await import("@/pages/api/orders");
const { default: wishlistHandler } = await import("@/pages/api/wishlist");
const { default: addressHandler } = await import("@/pages/api/address");

describe("Authenticated user routes (orders, wishlist, address)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    mockGetServerSession.mockReset();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("GET /api/orders returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const res = await invokeHandler(ordersHandler, { method: "GET" });
    expect(res.status).toBe(401);
  });

  it("GET /api/orders returns only the signed-in user's orders", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { email: "alice@example.com" } });
    await Order.create({ userEmail: "alice@example.com", name: "Alice", paid: true, line_items: [] });
    await Order.create({ userEmail: "bob@example.com", name: "Bob", paid: true, line_items: [] });

    const res = await invokeHandler(ordersHandler, { method: "GET" });
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].userEmail).toBe("alice@example.com");
  });

  it("GET /api/wishlist returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const res = await invokeHandler(wishlistHandler, { method: "GET" });
    expect(res.status).toBe(401);
  });

  it("POST /api/wishlist toggles wished product on and off", async () => {
    const prod = await Product.create({ title: "Headphones", price: 500 });
    mockGetServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });

    const addRes = await invokeHandler(wishlistHandler, {
      method: "POST",
      body: { product: prod._id.toString() },
    });
    expect(addRes.status).toBe(200);
    expect(await WishedProduct.countDocuments()).toBe(1);

    const listRes = await invokeHandler(wishlistHandler, { method: "GET" });
    expect(listRes.status).toBe(200);
    expect(listRes.data).toHaveLength(1);
    expect(listRes.data[0].product.title).toBe("Headphones");

    const removeRes = await invokeHandler(wishlistHandler, {
      method: "POST",
      body: { product: prod._id.toString() },
    });
    expect(removeRes.status).toBe(200);
    expect(await WishedProduct.countDocuments()).toBe(0);
  });

  it("POST /api/wishlist returns 400 for invalid product ObjectId", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { email: "alice@example.com" } });
    const res = await invokeHandler(wishlistHandler, {
      method: "POST",
      body: { product: "invalid-id" },
    });
    expect(res.status).toBe(400);
  });

  it("GET /api/address returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const res = await invokeHandler(addressHandler, { method: "GET" });
    expect(res.status).toBe(401);
  });

  it("PUT /api/address creates and updates address without allowing userEmail override", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });

    const createRes = await invokeHandler(addressHandler, {
      method: "PUT",
      body: {
        name: "Alice",
        city: "SPb",
        userEmail: "attacker@example.com",
      },
    });
    expect(createRes.status).toBe(200);
    expect(createRes.data.userEmail).toBe("alice@example.com");
    expect(createRes.data.city).toBe("SPb");

    const updateRes = await invokeHandler(addressHandler, {
      method: "PUT",
      body: {
        name: "Alice Updated",
        city: "Moscow",
        userEmail: "attacker@example.com",
      },
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.data.city).toBe("Moscow");
    expect(updateRes.data.userEmail).toBe("alice@example.com");

    const saved = await Address.findOne({ userEmail: "alice@example.com" });
    expect(saved.city).toBe("Moscow");
  });

  it("GET /api/address returns saved address for signed-in user", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { email: "alice@example.com" } });
    await Address.create({ userEmail: "alice@example.com", name: "Alice", city: "SPb" });

    const res = await invokeHandler(addressHandler, { method: "GET" });
    expect(res.status).toBe(200);
    expect(res.data.city).toBe("SPb");
  });
});
