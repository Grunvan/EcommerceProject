import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

const mockGetServerSession = vi.fn();

vi.mock("next-auth", () => ({
  default: vi.fn(() => vi.fn()),
  getServerSession: mockGetServerSession,
}));

vi.mock("@/lib/mongodb", () => ({
  default: Promise.resolve({ db: () => ({ collection: () => ({}) }) }),
}));

vi.mock("@next-auth/mongodb-adapter", () => ({
  MongoDBAdapter: vi.fn(() => ({})),
}));

const { Admin } = await import("@/models/Admin");
const { Order } = await import("@/models/Order");
const { default: productsHandler } = await import("@/pages/api/products");
const { default: categoriesHandler } = await import("@/pages/api/categories");
const { default: ordersHandler } = await import("@/pages/api/orders");
const { default: adminsHandler } = await import("@/pages/api/admins");
const { default: settingsHandler } = await import("@/pages/api/settings");

describe("Admin API auth enforcement and /api/orders", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    delete process.env.TEST_ADMIN_BYPASS;
    mockGetServerSession.mockReset();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("blocks unauthenticated requests with 401 on all admin endpoints", async () => {
    mockGetServerSession.mockResolvedValue(null);

    for (const handler of [
      productsHandler,
      categoriesHandler,
      ordersHandler,
      adminsHandler,
      settingsHandler,
    ]) {
      const res = await invokeHandler(handler, { method: "GET" });
      expect(res.status).toBe(401);
    }
  });

  it("blocks non-admin authenticated users with 401", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "random@example.com" } });

    const res = await invokeHandler(ordersHandler, { method: "GET" });
    expect(res.status).toBe(401);
  });

  it("allows default admin email to read orders sorted newest first", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "grunvan@gmail.com" } });
    await Order.create({ name: "First", email: "a@test.com", paid: true, line_items: [] });
    await Order.create({ name: "Second", email: "b@test.com", paid: false, line_items: [] });

    const res = await invokeHandler(ordersHandler, { method: "GET" });
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(2);
    expect(res.data[0].name).toBe("Second");
  });

  it("allows dynamically added Admin collection member", async () => {
    await Admin.create({ email: "co-admin@example.com" });
    mockGetServerSession.mockResolvedValue({ user: { email: "co-admin@example.com" } });

    const res = await invokeHandler(ordersHandler, { method: "GET" });
    expect(res.status).toBe(200);
  });

  it("allows test bypass when TEST_ADMIN_BYPASS=1 is set", async () => {
    process.env.TEST_ADMIN_BYPASS = "1";
    mockGetServerSession.mockResolvedValue(null);

    const res = await invokeHandler(ordersHandler, { method: "GET" });
    expect(res.status).toBe(200);
  });
});
