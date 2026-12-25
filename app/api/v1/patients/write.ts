import "server-only";
import {ObjectId,type Db,type ClientSession,type Document} from "mongodb";
import {session} from "@/app/staff/auth";
import {can} from "@/app/staff/access";
import {database,invalidateTotals,validEmail} from "@/app/staff/store.mjs";
import {patientSearchFields} from "@/app/staff/patient-search.mjs";
import {readManifest} from "../uploads/service";
import {identity,projection} from "./read";

type Operation="associate"|"edit"|"review";
const reply=(status:number,data:unknown=null)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
class Invalid extends Error {constructor(readonly status:number){super();}}
function requireValue(ok:unknown,status=400):asserts ok{
  if(!ok) throw new Invalid(status);
}
function fields(input:Document){
  const {name,phone,email}=input;
  for(const field of [name,phone,email]) requireValue(typeof field==="string" && !/[\u0000-\u001f\u007f]/.test(field));
  const n=name.trim(),p=phone.trim(),e=email.trim();
  requireValue(n || p,422);
  requireValue(!n || (n.length<=120 && /\p{L}/u.test(n) && /^[\p{L}\p{M} .’'-]+$/u.test(n)),422);
  const normalizedPhone=p.replace(/[ ().-]/g,"").replace(/^\+?91(?=\d{10}$)/,"");
  requireValue(!p || /^\d{10}$/.test(normalizedPhone),422);
  requireValue(!e || validEmail(e),422);
  return {name:n||null,phone:p||null,normalizedPhone:normalizedPhone||null,email:e||null};
}

async function findPatient(db:Db,tx:ClientSession,patientId:string,version:number){
  requireValue(typeof patientId==="string" && /^[\w-]{1,128}$/.test(patientId));
  const rows=await db.collection("patients").find({patientId},{session:tx,projection:{...projection,identityReview:1}}).limit(2).toArray();
  requireValue(rows.length===1 && (rows[0].identityVersion??0)===version,409);
  return rows[0];
}

async function save(db:Db,tx:ClientSession,actor:ObjectId,id:string,op:Operation,input:Document){
  const patients=db.collection("patients");
  const uploads=db.collection<{uploadId:string;storageStatus:string;patientId?:string;associationStatus:string;
    cardId?:string;associationVersion?:number;updatedAt:Date;history:Document[]}>("uploadSnapshots");
  const options={session:tx};
  const at=new Date();
  const {action,identityVersion,associationVersion}=input;
  const meta={actor,at,action:"identity."+action};
  if(op==="associate"){
    requireValue(/^UP-[A-F0-9]{16}$/.test(id) && Number.isSafeInteger(associationVersion));
    const upload=await uploads.findOne({uploadId:id,storageStatus:"uploaded"},{
      ...options,projection:{patientId:1,associationVersion:1,cardId:1}
    });
    requireValue(upload,404);
    requireValue(!upload.cardId && (upload.associationVersion??0)===associationVersion &&
      (upload.patientId??null)===input.previousPatientId,409);
    requireValue(!upload.patientId || input.confirmMove===true);
    let patient:Document;
    if(action==="create"){
      const values=fields(input);
      const _id=new ObjectId(),patientId="PT-"+_id.toHexString().toUpperCase();
      patient={_id,patientId,...values,...patientSearchFields({patientId,...values}),verificationStatus:"unverified",
        createdAt:at,createdBy:actor,updatedAt:at,identityVersion:0};
      await patients.insertOne(patient,options);
    }else{
      patient=await findPatient(db,tx,input.patientId,identityVersion);
      requireValue(patient.patientId!==upload.patientId,409);
      // Serialize with patient edits without changing identity or review metadata.
      await patients.updateOne({_id:patient._id},{$inc:{associationVersion:1}},options);
    }
    const change={...meta,previousPatientId:upload.patientId??null,patientId:patient.patientId};
    await uploads.updateOne({_id:upload._id},{$set:{patientId:patient.patientId,associationStatus:"linked",updatedAt:at},
      $inc:{associationVersion:1},$push:{history:change}},options);
    await db.collection("auditEvents").insertOne({...meta,uploads:[upload._id],patients:[patient._id]},options);
    return {patient:identity(patient),associationVersion:associationVersion+1};
  }

  const patient=await findPatient(db,tx,id,identityVersion);
  const previous=identity(patient);
  const changes:Document={updatedAt:at,identityVersion:identityVersion+1};
  if(op==="edit"){
    const values=fields(input);
    requireValue(values.name!==previous.name || values.phone!==previous.phone || values.email!==previous.email,422);
    Object.assign(changes,values,patientSearchFields({patientId:id,...values}),{
      verificationStatus:"unverified",identityReview:null
    });
  }else{
    requireValue(previous.name || previous.phone,422);
    requireValue(previous.verificationStatus!=="verified" &&
      (action==="verify" || previous.verificationStatus!=="staff_reviewed"),409);
    changes.verificationStatus=action==="verify"?"verified":"staff_reviewed";
    changes.identityReview={actor,at,status:changes.verificationStatus};
  }
  const updated=await patients.findOneAndUpdate({_id:patient._id},{$set:changes},
    {...options,returnDocument:"after",projection});
  requireValue(updated,409);
  // Previous identity and review data stay in private history, outside general access logs.
  await db.collection("identityHistory").insertOne({...meta,patient:patient._id,previous,
    previousReview:patient.identityReview??null,updated:identity(updated)},options);
  await db.collection("auditEvents").insertOne({...meta,patients:[patient._id]},options);
  return {patient:identity(updated)};
}

export async function writeIdentity(request:Request,id:string,op:Operation){
  try{
    requireValue(request.headers.get("origin")===process.env.STAFF_ORIGIN,403);
    const user=await session();
    requireValue(user,401);
    requireValue(can(user,op==="review"?"reviewIdentity":"editIdentity"),403);
    const body=await readManifest(request);
    if(body.status!==200) return reply(body.status);
    const input=body.input;
    const actions={associate:["create","link"],edit:["edit"],review:["review","verify"]};
    requireValue(input?.confirmed===true && actions[op].includes(input.action));
    if(input.action==="verify") requireValue(can(user,"verify"),403);
    const db:Db=await database();
    const result=await db.client.withSession(tx=>tx.withTransaction(()=>
      save(db,tx,new ObjectId(user.id),id,op,input),{readConcern:{level:"snapshot"},writeConcern:{w:"majority"}}));
    if(op==="associate") await invalidateTotals(db,"uploads");
    return reply(200,result);
  }catch(e){return reply(e instanceof Invalid?e.status:503);}
}
