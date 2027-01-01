import { getServerSession } from "next-auth";
import { mongooseConnect } from "@/lib/mongoose";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { Order } from "@/models/Order";

export default async function handle(req, res) {
  await mongooseConnect();
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.email) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return res.json(await Order.find({ userEmail: session.user.email }));
}
