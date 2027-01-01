import Stripe from "stripe";
import { buffer } from "micro";
import { mongooseConnect } from "@/lib/mongoose";
import { Order } from "@/models/Order";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!endpointSecret) {
    return res.status(500).json({ error: "Webhook secret is not configured" });
  }

  await mongooseConnect();
  const sig = req.headers["stripe-signature"];
  const stripe = new Stripe(process.env.STRIPE_SK);

  let event;
  try {
    event = stripe.webhooks.constructEvent(await buffer(req), sig, endpointSecret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const data = event.data.object;
    const orderId = data.metadata?.orderId;
    const paid = data.payment_status === "paid";
    if (orderId && paid) {
      await Order.findByIdAndUpdate(orderId, { paid: true });
    }
  }

  return res.status(200).send("ok");
}

export const config = {
  api: { bodyParser: false },
};
