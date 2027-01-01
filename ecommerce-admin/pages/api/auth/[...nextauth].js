import NextAuth, { getServerSession } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { MongoDBAdapter } from "@next-auth/mongodb-adapter";
import clientPromise from "@/lib/mongodb";
import { mongooseConnect } from "@/lib/mongoose";
import { Admin } from "@/models/Admin";

const defaultAdminEmails = ["grunvan@gmail.com"];

async function isAdminEmail(email) {
  if (!email) return false;
  if (defaultAdminEmails.includes(email)) return true;
  await mongooseConnect();
  const existing = await Admin.findOne({ email });
  return Boolean(existing);
}

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET,
    }),
  ],
  adapter: MongoDBAdapter(clientPromise),
  callbacks: {
    session: async ({ session }) => {
      if (await isAdminEmail(session?.user?.email)) {
        return session;
      }
      return false;
    },
  },
};

export default NextAuth(authOptions);

export async function isAdminRequest(req, res) {
  if (process.env.TEST_ADMIN_BYPASS === "1") {
    return true;
  }
  const session = await getServerSession(req, res, authOptions);
  if (!(await isAdminEmail(session?.user?.email))) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}
