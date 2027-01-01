import mongoose from "mongoose";
import { mongooseConnect } from "@/lib/mongoose";
import { Product } from "@/models/Product";

const ALLOWED_SORT_FIELDS = new Set(["_id", "price", "title", "createdAt"]);

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default async function handle(req, res) {
  await mongooseConnect();
  const { categories, sort, phrase, ...filters } = req.query || {};
  const [rawField, sortOrder] = (sort || "_id-desc").split("-");
  const sortField = ALLOWED_SORT_FIELDS.has(rawField) ? rawField : "_id";

  const productsQuery = {};
  if (categories) {
    const validCategories = String(categories)
      .split(",")
      .filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validCategories.length === 0) {
      return res.json([]);
    }
    productsQuery.category = validCategories;
  }
  if (phrase) {
    const safePhrase = escapeRegex(phrase);
    productsQuery.$or = [
      { title: { $regex: safePhrase, $options: "i" } },
      { description: { $regex: safePhrase, $options: "i" } },
    ];
  }
  if (Object.keys(filters).length > 0) {
    Object.keys(filters).forEach((filterName) => {
      productsQuery["properties." + filterName] = filters[filterName];
    });
  }

  return res.json(
    await Product.find(productsQuery, null, {
      sort: { [sortField]: sortOrder === "asc" ? 1 : -1 },
    })
  );
}
