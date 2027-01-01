import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const mongoose = require(path.resolve("ecommerce-front/node_modules/mongoose"));

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/ecommerce_test";

async function seed() {
  await mongoose.connect(uri);

  const Category =
    mongoose.models.Category ||
    mongoose.model(
      "Category",
      new mongoose.Schema({
        name: { type: String, required: true },
        parent: { type: mongoose.Types.ObjectId, ref: "Category" },
        properties: [{ type: Object }],
      })
    );

  const Product =
    mongoose.models.Product ||
    mongoose.model(
      "Product",
      new mongoose.Schema(
        {
          title: { type: String, required: true },
          description: String,
          price: { type: Number, required: true },
          images: [{ type: String }],
          category: { type: mongoose.Types.ObjectId, ref: "Category" },
          properties: { type: Object },
        },
        { timestamps: true }
      )
    );

  const Setting =
    mongoose.models.Setting ||
    mongoose.model(
      "Setting",
      new mongoose.Schema(
        {
          name: { type: String, required: true, unique: true },
          value: { type: Object },
        },
        { timestamps: true }
      )
    );

  const Admin =
    mongoose.models.Admin ||
    mongoose.model(
      "Admin",
      new mongoose.Schema(
        {
          email: { type: String, required: true, unique: true },
        },
        { timestamps: true }
      )
    );

  await Promise.all([
    Category.deleteMany({}),
    Product.deleteMany({}),
    Setting.deleteMany({}),
    Admin.deleteMany({}),
  ]);

  const phonesCat = await Category.create({
    name: "Smartphones",
    properties: [{ name: "color", values: ["black", "silver"] }],
  });
  const laptopsCat = await Category.create({
    name: "Laptops",
    properties: [{ name: "ram", values: ["16GB", "32GB"] }],
  });

  const p1 = await Product.create({
    title: "iPhone 15 Pro",
    description: "Flagship titanium smartphone for E2E testing",
    price: 120000,
    images: [],
    category: phonesCat._id,
    properties: { color: "black" },
  });

  await Product.create({
    title: "Galaxy S24",
    description: "Compact Android smartphone",
    price: 85000,
    images: [],
    category: phonesCat._id,
    properties: { color: "silver" },
  });

  await Product.create({
    title: "ThinkPad X1 Carbon",
    description: "Lightweight business ultrabook",
    price: 150000,
    images: [],
    category: laptopsCat._id,
    properties: { ram: "16GB" },
  });

  await Setting.create({ name: "featuredProductId", value: p1._id.toString() });
  await Setting.create({ name: "shippingFee", value: "500" });
  await Admin.create({ email: "grunvan@gmail.com" });

  console.log("Seeded MongoDB:", {
    categories: 2,
    products: 3,
    featuredProductId: p1._id.toString(),
  });

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
