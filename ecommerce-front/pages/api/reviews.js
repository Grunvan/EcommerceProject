import mongoose from "mongoose";
import { mongooseConnect } from "@/lib/mongoose";
import { Review } from "@/models/Review";

export default async function handle(req, res) {
  await mongooseConnect();

  if (req.method === "POST") {
    const { title, description, stars, product } = req.body || {};
    if (!product || !mongoose.Types.ObjectId.isValid(product)) {
      return res.status(400).json({ error: "Valid product id is required" });
    }
    const numericStars = Number(stars);
    if (!Number.isInteger(numericStars) || numericStars < 1 || numericStars > 5) {
      return res.status(400).json({ error: "stars must be an integer between 1 and 5" });
    }
    return res.json(
      await Review.create({ title, description, stars: numericStars, product })
    );
  }

  if (req.method === "GET") {
    const { product } = req.query || {};
    if (!product || !mongoose.Types.ObjectId.isValid(product)) {
      return res.status(400).json({ error: "Valid product id is required" });
    }
    return res.json(await Review.find({ product }, null, { sort: { createdAt: -1 } }));
  }

  return res.status(405).json({ error: "Method not allowed" });
}
