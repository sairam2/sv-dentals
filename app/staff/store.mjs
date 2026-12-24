import { MongoClient } from "mongodb";
import { createHash } from "node:crypto";

export const digest = value => createHash("sha256").update(value).digest("hex");
export const validEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

let connection;
async function connect() {
  if (!process.env.MONGODB_URI) throw new Error("Missing MongoDB configuration");
  const client = new MongoClient(process.env.MONGODB_URI, {serverSelectionTimeoutMS: 5000});
  const db = client.db();
  try {
    await db.collection("users").createIndex({email:1}, {unique:true});
    await db.collection("users").createIndex({role:1,status:1,createdAt:-1,_id:-1});
    for (const name of ["sessions","staffLimits"]) {
      await db.collection(name).createIndex({expiresAt:1}, {expireAfterSeconds:0});
    }
    return db;
  } catch (error) {
    await client.close();
    throw error;
  }
}
export function database() {
  return connection ??= connect().catch(error => {
    connection = undefined;
    throw error;
  });
}
