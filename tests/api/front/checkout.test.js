import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

const mockCreateSession = vi.fn();
const mockGetServerSession = vi.fn();

vi.mock("stripe", () => ({
  default: vi.fn(() => ({
    checkout: {
      sessions: {
        create: mockCreateSession,
      },
    },
  })),
}));

vi.mock("next-auth", () => ({
  getServerSession: mockGetServerSession,
}));

vi.mock("@/pages/api/auth/[...nextauth]", () => ({
  authOptions: {},
}));

const { Product } = await import("@/models/Product");
const { Order } = await import("@/models/Order");
const { Setting } = await import("@/models/Setting");
const { default: checkoutHandler } = await import("@/pages/api/checkout");

describe("POST /api/checkout (ecommerce-front)", () => {
  let phone;
  let caseItem;

  beforeAll(async () => {
    process.env.PUBLIC_URL = "http://localhost:3000";
    process.env.STRIPE_SK = "sk_test_dummy";
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    mockCreateSession.mockReset();
    mockCreateSession.mockResolvedValue({ url: "https://checkout.stripe.test/session_123" });
    mockGetServerSession.mockReset();
    mockGetServerSession.mockResolvedValue({ user: { email: "buyer@example.com" } });

    phone = await Product.create({ title: "Smartphone X", price: 1000 });
    caseItem = await Product.create({ title: "Silicone Case", price: 250 });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("returns 405 on non-POST requests", async () => {
    const res = await invokeHandler(checkoutHandler, { method: "GET" });
    expect(res.status).toBe(405);
  });

  it("returns 400 when cartProducts is empty or missing", async () => {
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: { name: "Ivan", email: "ivan@example.com", cartProducts: [] },
    });
    expect(res.status).toBe(400);
    expect(await Order.countDocuments()).toBe(0);
  });

  it("returns 400 when required customer fields are missing", async () => {
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: { name: "", email: "", cartProducts: [phone._id.toString()] },
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 when cart contains only non-existent or invalid product IDs", async () => {
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: {
        name: "Ivan",
        email: "ivan@example.com",
        cartProducts: ["not-an-object-id"],
      },
    });
    expect(res.status).toBe(400);
  });

  it("computes per-unit unit_amount (not quantity^2) when buying multiple units", async () => {
    await Setting.create({ name: "shippingFee", value: "300" });
    const phoneId = phone._id.toString();
    const caseId = caseItem._id.toString();

    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: {
        name: "Ivan",
        email: "ivan@example.com",
        city: "SPb",
        postalCode: "190000",
        streetAddress: "Nevsky 1",
        country: "Russia",
        cartProducts: [phoneId, phoneId, phoneId, caseId],
      },
    });

    expect(res.status).toBe(200);
    expect(res.data).toEqual({ url: "https://checkout.stripe.test/session_123" });

    const stripeArg = mockCreateSession.mock.calls[0][0];
    const phoneLine = stripeArg.line_items.find((i) => i.price_data.product_data.name === "Smartphone X");
    const caseLine = stripeArg.line_items.find((i) => i.price_data.product_data.name === "Silicone Case");

    expect(phoneLine.quantity).toBe(3);
    expect(phoneLine.price_data.unit_amount).toBe(1000 * 100);
    expect(caseLine.quantity).toBe(1);
    expect(caseLine.price_data.unit_amount).toBe(250 * 100);
  });

  it("uses matching currency across line_items and shipping_options", async () => {
    await Setting.create({ name: "shippingFee", value: "150" });
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: {
        name: "Ivan",
        email: "ivan@example.com",
        cartProducts: [phone._id.toString()],
      },
    });

    expect(res.status).toBe(200);
    const stripeArg = mockCreateSession.mock.calls[0][0];
    const itemCurrency = stripeArg.line_items[0].price_data.currency;
    const shipCurrency = stripeArg.shipping_options[0].shipping_rate_data.fixed_amount.currency;
    expect(shipCurrency).toBe(itemCurrency);
    expect(stripeArg.shipping_options[0].shipping_rate_data.fixed_amount.amount).toBe(15000);
  });

  it("does not crash when shippingFee setting is absent in DB", async () => {
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: {
        name: "Ivan",
        email: "ivan@example.com",
        cartProducts: [phone._id.toString()],
      },
    });

    expect(res.status).toBe(200);
    const stripeArg = mockCreateSession.mock.calls[0][0];
    expect(stripeArg.shipping_options[0].shipping_rate_data.fixed_amount.amount).toBe(0);
  });

  it("creates an unpaid order linked to the authenticated user", async () => {
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: {
        name: "Ivan",
        email: "ivan@example.com",
        city: "SPb",
        postalCode: "190000",
        streetAddress: "Nevsky 1",
        country: "Russia",
        cartProducts: [phone._id.toString()],
      },
    });

    expect(res.status).toBe(200);
    const orders = await Order.find();
    expect(orders).toHaveLength(1);
    expect(orders[0].paid).toBe(false);
    expect(orders[0].userEmail).toBe("buyer@example.com");
  });

  it("supports guest checkout when no NextAuth session exists", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const res = await invokeHandler(checkoutHandler, {
      method: "POST",
      body: {
        name: "Guest",
        email: "guest@example.com",
        cartProducts: [phone._id.toString()],
      },
    });

    expect(res.status).toBe(200);
    const order = await Order.findOne({ email: "guest@example.com" });
    expect(order).not.toBeNull();
    expect(order.userEmail).toBeUndefined();
  });

  it("returns local mock payment redirect when TEST_MOCK_STRIPE=1", async () => {
    process.env.TEST_MOCK_STRIPE = "1";
    try {
      const res = await invokeHandler(checkoutHandler, {
        method: "POST",
        body: {
          name: "E2E User",
          email: "e2e@example.com",
          cartProducts: [phone._id.toString()],
        },
      });
      expect(res.status).toBe(200);
      expect(res.data.url).toContain("/cart?success=1");
      expect(mockCreateSession).not.toHaveBeenCalled();
    } finally {
      delete process.env.TEST_MOCK_STRIPE;
    }
  });
});
