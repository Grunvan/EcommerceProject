import mongoose from "mongoose";
import { Product } from "@/models/Product";
import { mongooseConnect } from "@/lib/mongoose";
import { isAdminRequest } from "./auth/[...nextauth]";

export default async function handle(req, res) {
  const { method } = req;
  await mongooseConnect();
  if (!(await isAdminRequest(req, res))) return;

  if (method === "GET") {
    if (req.query?.id) {
      if (!mongoose.Types.ObjectId.isValid(req.query.id)) {
        return res.status(400).json({ error: "Invalid product id" });
      }
      return res.json(await Product.findOne({ _id: req.query.id }));
    }
    return res.json(await Product.find());
  }

  if (method === "POST") {
    const { title, description, price, images, category, properties } = req.body || {};
    const numericPrice = Number(price);
    if (!title?.trim() || Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: "Valid title and non-negative price are required" });
    }
    const productDoc = await Product.create({
      title: title.trim(),
      description,
      price: numericPrice,
      images,
      category: category || undefined,
      properties,
    });
    return res.json(productDoc);
  }

  if (method === "PUT") {
    const { title, description, price, images, category, properties, _id } = req.body || {};
    if (!_id || !mongoose.Types.ObjectId.isValid(_id)) {
      return res.status(400).json({ error: "Valid product _id is required" });
    }
    const numericPrice = Number(price);
    if (!title?.trim() || Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: "Valid title and non-negative price are required" });
    }
    await Product.updateOne(
      { _id },
      {
        title: title.trim(),
        description,
        price: numericPrice,
        images,
        category: category || undefined,
        properties,
      }
    );
    return res.json(true);
  }

  if (method === "DELETE") {
    if (!req.query?.id || !mongoose.Types.ObjectId.isValid(req.query.id)) {
      return res.status(400).json({ error: "Valid product id is required" });
    }
    await Product.deleteOne({ _id: req.query.id });
    return res.json(true);
  }

  return res.status(405).json({ error: "Method not allowed" });
}
