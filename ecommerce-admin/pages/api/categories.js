import mongoose from "mongoose";
import { mongooseConnect } from "@/lib/mongoose";
import { Category } from "@/models/Category";
import { isAdminRequest } from "./auth/[...nextauth]";

export default async function handle(req, res) {
  const { method } = req;
  await mongooseConnect();
  if (!(await isAdminRequest(req, res))) return;

  if (method === "GET") {
    return res.json(await Category.find().populate("parent"));
  }

  if (method === "POST") {
    const { name, parentCategory, properties } = req.body || {};
    if (!name?.trim()) {
      return res.status(400).json({ error: "Category name is required" });
    }
    const categoryDoc = await Category.create({
      name: name.trim(),
      parent: parentCategory || undefined,
      properties,
    });
    return res.json(categoryDoc);
  }

  if (method === "PUT") {
    const { name, parentCategory, properties, _id } = req.body || {};
    if (!_id || !mongoose.Types.ObjectId.isValid(_id) || !name?.trim()) {
      return res.status(400).json({ error: "Valid _id and category name are required" });
    }
    const categoryDoc = await Category.updateOne(
      { _id },
      {
        name: name.trim(),
        parent: parentCategory || undefined,
        properties,
      }
    );
    return res.json(categoryDoc);
  }

  if (method === "DELETE") {
    const { _id } = req.query || {};
    if (!_id || !mongoose.Types.ObjectId.isValid(_id)) {
      return res.status(400).json({ error: "Valid category _id is required" });
    }
    await Category.deleteOne({ _id });
    return res.json("ok");
  }

  return res.status(405).json({ error: "Method not allowed" });
}
