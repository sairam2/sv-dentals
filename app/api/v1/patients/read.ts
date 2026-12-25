import "server-only";
import { ObjectId, type Document } from "mongodb";
import { session } from "@/app/staff/auth";
import { can } from "@/app/staff/access";
import { patientPage, patientSearchIndex } from "@/app/staff/patient-search.mjs";
import { database } from "@/app/staff/store.mjs";

const pageSize = 10;
export const projection = {patientId:1,name:1,phone:1,normalizedPhone:1,email:1,verificationStatus:1,identityVersion:1};
const reply = (status:number, body:unknown=null) => Response.json(body,{
  status, headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}
});

export function identity(row:Document) {
  return {
    patientId:row.patientId, name:row.name?.trim() || null,
    phone:row.phone?.trim() || row.normalizedPhone || null, email:row.email?.trim() || null,
    identityVersion:row.identityVersion??0,
    verificationStatus:["verified","staff_reviewed"].includes(row.verificationStatus)?row.verificationStatus:"unverified"
  };
}

export async function readPatients(request:Request,id?:string) {
  try {
    const actor=await session();
    if (!actor) return reply(401);
    if (!can(actor,"read")) return reply(403);
    const db=await database();
    const patients=db.collection("patients");
    const audit=(action:string, rows:Document[])=>db.collection("auditEvents").insertOne({
      action,actor:new ObjectId(actor.id),at:new Date(),patients:rows.map(row=>row._id)
    });
    if (id!==undefined) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return reply(400);
      const rows=await patients.find({patientId:id},{projection}).limit(2).toArray();
      if (rows.length!==1) return reply(rows.length ? 409 : 404);
      await audit("patient.read",rows);
      return reply(200,identity(rows[0]));
    }
    const params=new URL(request.url).searchParams;
    // The UI keeps search text out of browser history and HTTP request URLs.
    const header=request.headers.get("X-Patient-Query");
    let q:string;
    try { q=(header===null ? params.get("q") ?? "" : decodeURIComponent(header)).trim(); }
    catch { return reply(400); }
    const cursor=params.get("cursor");
    if (!q || q.length>254 || q.includes("\0") || (cursor!==null && !/^[a-f\d]{24}$/.test(cursor))) return reply(400);
    // Never silently omit a shared-number match during an import or migration.
    const pending=await patients.findOne({searchKeys:null},{hint:patientSearchIndex,projection:{_id:1}});
    if (pending) return reply(503,{code:"PATIENT_INDEX_PENDING"});
    const rows:Document[]=await patientPage(patients,q,cursor ? new ObjectId(cursor) : null,projection)
      .limit(pageSize+1).toArray();
    const page=rows.slice(0,pageSize);
    await audit("patient.search",page);
    return reply(200,{items:page.map(identity),pageSize,nextCursor:rows.length>pageSize ? page[pageSize-1]._id.toString() : null});
  } catch { return reply(503); }
}
