import { database, validEmail } from "../app/staff/store.mjs";
import { inviteDoctor } from "./doctor-invitation.mjs";

const [, , address, name] = process.argv;
const email = address?.trim().toLowerCase();
let db;
try {
  const origin = new URL(process.env.STAFF_ORIGIN);
  if (origin.protocol !== "https:" && origin.hostname !== "localhost") throw new Error();
  if (!email || !validEmail(email) || !name?.trim() || name.length > 100) throw new Error();
  db = await database();
  const token = await inviteDoctor(db, email, name.trim());
  if (token) {
    console.log(origin.origin + "/staff/setup#" + token);
  } else {
    console.error("Invitation rejected. An account already exists for this email.");
    process.exitCode = 1;
  }
} catch {
  console.error("Invitation failed. Check configuration, email, name and database access.");
  process.exitCode = 1;
} finally {
  await db?.client.close();
}
