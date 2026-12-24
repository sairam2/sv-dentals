import "server-only";
import { ObjectId, type Db } from "mongodb";
import { database } from "../store.mjs";
import { cachedTotals, staffTotals } from "../totals";

export const queues = {
  identify: { label: "Needs identification", filter: { associationStatus: "needs_identification" } },
  review: { label: "Pending review", filter: { reviewStatus: "pending" } },
  processing: { label: "Processing", filter: { processingStatus: "processing" } },
  failed: { label: "Failed", filter: { processingStatus: "failed" } },
};
export type Queue = keyof typeof queues;
export type Upload = {
  uploadId: string;
  createdAt: Date;
  patientId?: string;
  processingStatus?: string;
  associationStatus?: string;
  reviewStatus?: string;
};
type Patient = {patientId: string; name?: string; updatedAt: Date};

export async function summary(actor: string, doctor: boolean, selected: Queue | null) {
  const db: Db = await database();
  const snapshots = db.collection<Upload>("uploadSnapshots");
  const filters = Object.values(queues).map(q => q.filter);
  const projection = {uploadId:1, createdAt:1, patientId:1, processingStatus:1, associationStatus:1, reviewStatus:1};
  const recent = (filter: object) => snapshots.find(filter, {projection})
    .sort({createdAt:-1, _id:-1}).limit(5).toArray();
  const [patients, uploads, work, counts, requests] = await Promise.all([
    db.collection<Patient>("patients").find({}, {projection:{patientId:1, name:1}})
      .sort({updatedAt:-1, _id:-1}).limit(5).toArray(),
    recent({}),
    recent(selected ? queues[selected].filter : {$or:filters}),
    cachedTotals(db,"uploads",async () => Object.fromEntries(await Promise.all(
      Object.entries(queues).map(async ([key,q])=>[key,await snapshots.countDocuments(q.filter)] as const)
    ))),
    doctor ? staffTotals(db).then(totals=>totals.pending ?? 0) : null,
  ]);
  const ids = work.flatMap(row => row.patientId ? [row.patientId] : []);
  const linked = ids.length ? await db.collection<Patient>("patients")
    .find({patientId:{$in:ids}}, {projection:{patientId:1,name:1}}).limit(5).toArray() : [];
  const names = new Map(linked.map(row => [row.patientId,row.name]));
  if (patients.length || uploads.length || work.length) {
    await db.collection("auditEvents").insertOne({
      action:"dashboard.read", actor:new ObjectId(actor), at:new Date(),
      patients:[...patients,...linked].map(row=>row._id),
      uploads:[...uploads,...work].map(row=>row._id),
    });
  }
  return {patients, uploads, work, counts, requests, names};
}
