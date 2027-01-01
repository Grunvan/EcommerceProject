import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn().mockResolvedValue({ user: { email: "buyer@example.com" } }),
}));

vi.mock("@/pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));

const { Product } = await import("@/models/Product");
const { Category } = await import("@/models/Category");
const { Address } = await import("@/models/Address");
const { Setting } = await import("@/models/Setting");
const { default: wishlistHandler } = await import("@/pages/api/wishlist");
const { default: addressHandler } = await import("@/pages/api/address");
const { default: reviewsHandler } = await import("@/pages/api/reviews");

describe("Mongoose models validation and HTTP method guards", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("Product requires title and price", async () => {
    await expect(Product.create({ description: "no title" })).rejects.toThrow();
    await expect(Product.create({ title: "no price" })).rejects.toThrow();
  });

  it("Category requires name", async () => {
    await expect(Category.create({ properties: [] })).rejects.toThrow();
  });

  it("Address enforces required unique userEmail", async () => {
    await expect(Address.create({ city: "SPb" })).rejects.toThrow();
    await Address.create({ userEmail: "uniq@example.com", city: "SPb" });
    await Address.syncIndexes();
    await expect(Address.create({ userEmail: "uniq@example.com", city: "Moscow" })).rejects.toThrow();
  });

  it("Setting enforces required unique name", async () => {
    await expect(Setting.create({ value: "100" })).rejects.toThrow();
    await Setting.create({ name: "shippingFee", value: "100" });
    await Setting.syncIndexes();
    await expect(Setting.create({ name: "shippingFee", value: "200" })).rejects.toThrow();
  });

  it("returns 405 for unsupported methods on wishlist, address and reviews", async () => {
    const w = await invokeHandler(wishlistHandler, { method: "DELETE" });
    expect(w.status).toBe(405);

    const a = await invokeHandler(addressHandler, { method: "DELETE" });
    expect(a.status).toBe(405);

    const r = await invokeHandler(reviewsHandler, { method: "DELETE" });
    expect(r.status).toBe(405);
  });
});
