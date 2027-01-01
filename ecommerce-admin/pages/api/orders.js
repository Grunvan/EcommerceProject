import { mongooseConnect } from "@/lib/mongoose";
import { Order } from "@/models/Order";
import { isAdminRequest } from "./auth/[...nextauth]";

export default async function handler(req, res) {
  await mongooseConnect();
  if (!(await isAdminRequest(req, res))) return;
  return res.json(await Order.find().sort({ createdAt: -1 }));
}
