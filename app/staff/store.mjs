import { MongoClient } from "mongodb";
import { createHash } from "node:crypto";
import { patientSearchIndex } from "./patient-search.mjs";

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
    await db.collection("auditEvents").createIndex({actor:1,saveId:1},
      {unique:true,partialFilterExpression:{saveId:{$type:"string"}}});
    await db.collection("uploadTransfers").createIndex({actor:1,requestKey:1},{unique:true});
    await db.collection("uploadTransfers").createIndex({uploadId:1},{unique:true});
    // Equality prefixes also support queue counts. Match the dashboard's tie-break order.
    const newest = {createdAt:-1, _id:-1};
    await db.collection("uploadSnapshots").createIndexes([
      {key:{uploadId:1},partialFilterExpression:{uploadId:{$type:"string"}}},
      {key:{storageStatus:1,...newest}},
      {key:{storageStatus:1,processingStatus:1,...newest}},
      {key:{storageStatus:1,reviewStatus:1,...newest}},
      {key:{storageStatus:1,associationStatus:1,...newest}},
      {key:{processingStatus:1,queuedAt:1}},
      {key:{processingStatus:1,leaseUntil:1}},
      {key:{cardId:1,...newest}},
      {key:{"entryLinks.consultationId":1}},
      {key:newest},
      {key:{associationStatus:1, ...newest}},
      {key:{reviewStatus:1, ...newest}},
      {key:{processingStatus:1, ...newest}},
    ]);
    await db.collection("clinicalHistory").createIndex({consultationId:1,revision:-1});
    await db.collection("prescriptionCards").createIndexes([
      {key:{cardId:1},unique:true},
      {key:{patientId:1,_id:-1}}
    ]);
    await db.collection("consultations").createIndexes([
      {key:{consultationId:1},unique:true},
      {key:{cardId:1,_id:-1}}
    ]);
    await db.collection("patients").createIndexes([
      {key:{updatedAt:-1, _id:-1}},
      {key:{patientId:1}},
      {key:{normalizedPhone:1}},
      {key:patientSearchIndex},
    ]);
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

// Call after a successful staff write or upload creation/status transition.
// A cache failure must not turn a committed action into a failed response.
export async function invalidateTotals(db, scope) {
  try {
    await db.collection("statusTotals").deleteOne({_id:scope});
  } catch {
    console.warn("Status totals will refresh on expiry");
  }
}
