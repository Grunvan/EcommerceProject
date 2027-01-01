import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, connectTestDb, disconnectTestDb } from "../../helpers/db.js";
import { invokeHandler } from "../../helpers/http.js";

const mockConstructEvent = vi.fn();
const mockBuffer = vi.fn();

vi.mock("stripe", () => ({
  default: vi.fn(() => ({
    webhooks: {
      constructEvent: mockConstructEvent,
    },
  })),
}));

vi.mock("micro", () => ({
  buffer: mockBuffer,
}));

const { Order } = await import("@/models/Order");
const { default: webhookHandler } = await import("@/pages/api/webhook");

describe("POST /api/webhook (ecommerce-front)", () => {
  beforeAll(async () => {
    process.env.STRIPE_SK = "sk_test_dummy";
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_env_test_secret";
    mockConstructEvent.mockReset();
    mockBuffer.mockReset();
    mockBuffer.mockResolvedValue(Buffer.from("{}"));
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("returns 405 on non-POST requests", async () => {
    const res = await invokeHandler(webhookHandler, { method: "GET" });
    expect(res.status).toBe(405);
  });

  it("returns 500 when STRIPE_WEBHOOK_SECRET is not configured", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const res = await invokeHandler(webhookHandler, {
      method: "POST",
      headers: { "stripe-signature": "sig_1" },
    });
    expect(res.status).toBe(500);
  });

  it("returns 400 when Stripe signature verification fails", async () => {
    mockConstructEvent.mockImplementationOnce(() => {
      throw new Error("Invalid signature");
    });
    const res = await invokeHandler(webhookHandler, {
      method: "POST",
      headers: { "stripe-signature": "bad_sig" },
    });
    expect(res.status).toBe(400);
    expect(res.data).toContain("Invalid signature");
  });

  it("marks order as paid on checkout.session.completed with payment_status paid", async () => {
    const order = await Order.create({
      name: "Ivan",
      email: "ivan@example.com",
      paid: false,
      line_items: [],
    });
    mockConstructEvent.mockReturnValueOnce({
      type: "checkout.session.completed",
      data: {
        object: {
          metadata: { orderId: order._id.toString() },
          payment_status: "paid",
        },
      },
    });

    const res = await invokeHandler(webhookHandler, {
      method: "POST",
      headers: { "stripe-signature": "valid_sig" },
    });

    expect(res.status).toBe(200);
    expect(mockConstructEvent).toHaveBeenCalledWith(
      expect.any(Buffer),
      "valid_sig",
      "whsec_env_test_secret"
    );
    const updated = await Order.findById(order._id);
    expect(updated.paid).toBe(true);
  });

  it("keeps order unpaid when payment_status is not paid", async () => {
    const order = await Order.create({
      name: "Ivan",
      email: "ivan@example.com",
      paid: false,
      line_items: [],
    });
    mockConstructEvent.mockReturnValueOnce({
      type: "checkout.session.completed",
      data: {
        object: {
          metadata: { orderId: order._id.toString() },
          payment_status: "unpaid",
        },
      },
    });

    const res = await invokeHandler(webhookHandler, {
      method: "POST",
      headers: { "stripe-signature": "valid_sig" },
    });

    expect(res.status).toBe(200);
    const updated = await Order.findById(order._id);
    expect(updated.paid).toBe(false);
  });

  it("acknowledges unrelated Stripe event types with 200", async () => {
    mockConstructEvent.mockReturnValueOnce({
      type: "payment_intent.created",
      data: { object: {} },
    });

    const res = await invokeHandler(webhookHandler, {
      method: "POST",
      headers: { "stripe-signature": "valid_sig" },
    });
    expect(res.status).toBe(200);
  });
});
