import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { mongooseConnect } from "@/lib/mongoose";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { WishedProduct } from "@/models/WishedProduct";

export default async function handle(req, res) {
  await mongooseConnect();
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.email) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const { user } = session;

  if (req.method === "POST") {
    const { product } = req.body || {};
    if (!product || !mongoose.Types.ObjectId.isValid(product)) {
      return res.status(400).json({ error: "Valid product id is required" });
    }
    const wishedDoc = await WishedProduct.findOne({ userEmail: user.email, product });
    if (wishedDoc) {
      await WishedProduct.findByIdAndDelete(wishedDoc._id);
      return res.json({ wishedDoc });
    }
    await WishedProduct.create({ userEmail: user.email, product });
    return res.json("created");
  }

  if (req.method === "GET") {
    return res.json(await WishedProduct.find({ userEmail: user.email }).populate("product"));
  }

  return res.status(405).json({ error: "Method not allowed" });
}
