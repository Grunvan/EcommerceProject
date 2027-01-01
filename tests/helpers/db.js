import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let memServer = null;

export async function connectTestDb() {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    memServer = await MongoMemoryServer.create();
    uri = memServer.getUri();
    process.env.MONGODB_URI = uri;
  }
  await mongoose.connect(uri);
}

export async function clearTestDb() {
  if (mongoose.connection.readyState !== 1) return;
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function disconnectTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memServer) {
    await memServer.stop();
    memServer = null;
    delete process.env.MONGODB_URI;
  }
}
