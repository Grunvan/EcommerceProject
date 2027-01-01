import { getServerSession } from "next-auth";
import { mongooseConnect } from "@/lib/mongoose";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { Address } from "@/models/Address";

export default async function handle(req, res) {
  await mongooseConnect();
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.email) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const { user } = session;

  if (req.method === "PUT") {
    const { name, email, city, postalCode, streetAddress, country } = req.body || {};
    const payload = { name, email, city, postalCode, streetAddress, country };
    const address = await Address.findOne({ userEmail: user.email });
    if (address) {
      return res.json(
        await Address.findByIdAndUpdate(address._id, payload, { new: true })
      );
    }
    return res.json(await Address.create({ ...payload, userEmail: user.email }));
  }

  if (req.method === "GET") {
    const address = await Address.findOne({ userEmail: user.email });
    return res.json(address);
  }

  return res.status(405).json({ error: "Method not allowed" });
}
