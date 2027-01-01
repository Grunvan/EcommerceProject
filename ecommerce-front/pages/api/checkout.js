import mongoose from "mongoose";
import Stripe from "stripe";
import { getServerSession } from "next-auth";
import { mongooseConnect } from "@/lib/mongoose";
import { Product } from "@/models/Product";
import { Order } from "@/models/Order";
import { Setting } from "@/models/Setting";
import { authOptions } from "@/pages/api/auth/[...nextauth]";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    name,
    email,
    city,
    postalCode,
    streetAddress,
    country,
    cartProducts,
  } = req.body || {};

  if (!Array.isArray(cartProducts) || cartProducts.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }
  if (!name?.trim() || !email?.trim()) {
    return res.status(400).json({ error: "Name and email are required" });
  }

  const validIds = [...new Set(cartProducts)].filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  if (validIds.length === 0) {
    return res.status(400).json({ error: "No valid product IDs in cart" });
  }

  await mongooseConnect();
  const productsInfos = await Product.find({ _id: validIds });
  const currency = (process.env.STRIPE_CURRENCY || "RUB").toUpperCase();

  const line_items = [];
  for (const productId of validIds) {
    const productInfo = productsInfos.find((p) => p._id.toString() === productId);
    const quantity = cartProducts.filter((id) => id === productId).length;
    if (quantity > 0 && productInfo) {
      line_items.push({
        quantity,
        price_data: {
          currency,
          product_data: { name: productInfo.title },
          unit_amount: Math.round(productInfo.price * 100),
        },
      });
    }
  }

  if (line_items.length === 0) {
    return res.status(400).json({ error: "No matching products found" });
  }

  const session = await getServerSession(req, res, authOptions);

  const orderDoc = await Order.create({
    line_items,
    name: name.trim(),
    email: email.trim(),
    city,
    postalCode,
    streetAddress,
    country,
    paid: false,
    userEmail: session?.user?.email,
  });

  const shippingFeeSetting = await Setting.findOne({ name: "shippingFee" });
  const shippingFeeCents = Math.max(0, parseInt(shippingFeeSetting?.value || "0", 10) || 0) * 100;
  const publicUrl = process.env.PUBLIC_URL || "http://localhost:3000";

  if (process.env.TEST_MOCK_STRIPE === "1") {
    return res.json({
      url: `${publicUrl}/cart?success=1&orderId=${orderDoc._id.toString()}`,
    });
  }

  const stripe = new Stripe(process.env.STRIPE_SK);
  const stripeSession = await stripe.checkout.sessions.create({
    line_items,
    mode: "payment",
    customer_email: email.trim(),
    success_url: `${publicUrl}/cart?success=1`,
    cancel_url: `${publicUrl}/cart?canceled=1`,
    metadata: { orderId: orderDoc._id.toString() },
    allow_promotion_codes: true,
    shipping_options: [
      {
        shipping_rate_data: {
          display_name: "shipping fee",
          type: "fixed_amount",
          fixed_amount: { amount: shippingFeeCents, currency },
        },
      },
    ],
  });

  return res.json({ url: stripeSession.url });
}
