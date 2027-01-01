import mongoose from "mongoose";
import { mongooseConnect } from "@/lib/mongoose";
import { isAdminRequest } from "@/pages/api/auth/[...nextauth]";
import { Admin } from "@/models/Admin";

export default async function handle(req, res) {
  await mongooseConnect();
  if (!(await isAdminRequest(req, res))) return;

  if (req.method === "POST") {
    const { email } = req.body || {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
      return res.status(400).json({ message: "Некорректный email" });
    }
    if (await Admin.findOne({ email })) {
      return res.status(400).json({ message: "Администратор с таким email уже существует!" });
    }
    return res.json(await Admin.create({ email }));
  }

  if (req.method === "DELETE") {
    const { _id } = req.query || {};
    if (!_id || !mongoose.Types.ObjectId.isValid(_id)) {
      return res.status(400).json({ error: "Valid admin _id is required" });
    }
    await Admin.findByIdAndDelete(_id);
    return res.json(true);
  }

  if (req.method === "GET") {
    return res.json(await Admin.find());
  }

  return res.status(405).json({ error: "Method not allowed" });
}
