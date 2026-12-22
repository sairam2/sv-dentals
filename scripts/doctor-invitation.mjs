import { randomBytes } from "node:crypto";
import { digest } from "../app/staff/store.mjs";

export async function inviteDoctor(db, email, name) {
  const users = db.collection("users");
  if (await users.findOne({ email }, { projection: { _id: 1 } })) return null;

  const token = randomBytes(32).toString("hex");
  const createdAt = new Date();
  let result;
  try {
    result = await users.insertOne({
      email, name, role: "doctor", status: "invited", revision: 0,
      invite: digest(token), createdAt,
      until: new Date(createdAt.getTime() + 86_400_000),
    });
  } catch (error) {
    // A signup or another invitation may have won the unique email index race.
    if (error.code === 11000 && error.keyPattern?.email === 1) return null;
    throw error;
  }
  try {
    await db.collection("auditEvents").insertOne({
      action: "doctor.invited", actor: "deployment-admin", at: createdAt,
      target: result.insertedId,
    });
  } catch (error) {
    await users.deleteOne({ _id: result.insertedId, status: "invited", invite: digest(token) });
    throw error;
  }
  return token;
}
