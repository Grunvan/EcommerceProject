import { mongooseConnect } from "@/lib/mongoose";
import { isAdminRequest } from "@/pages/api/auth/[...nextauth]";
import { Setting } from "@/models/Setting";

export default async function handle(req, res) {
  await mongooseConnect();
  if (!(await isAdminRequest(req, res))) return;

  if (req.method === "PUT") {
    const { name, value } = req.body || {};
    if (!name?.trim()) {
      return res.status(400).json({ error: "Setting name is required" });
    }
    const settingDoc = await Setting.findOne({ name });
    if (settingDoc) {
      settingDoc.value = value;
      await settingDoc.save();
      return res.json(settingDoc);
    }
    return res.json(await Setting.create({ name: name.trim(), value }));
  }

  if (req.method === "GET") {
    const { name } = req.query || {};
    return res.json(await Setting.findOne({ name }));
  }

  return res.status(405).json({ error: "Method not allowed" });
}
