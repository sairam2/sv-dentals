import "server-only";
import {after} from "next/server";
import {type Db,ObjectId} from "mongodb";
import {session} from "@/app/staff/auth";
import {can} from "@/app/staff/access";
import {database} from "@/app/staff/store.mjs";
import {expireJobs,pageLimit,processJob,remaining,requestAttempt} from "@/app/staff/ocr/jobs.mjs";
import {storage,type Original} from "./storage";

async function read(bucket:string,page:Original){
  const r2=storage();
  if(!r2 || bucket!==r2.bucket) return false;
  return r2.read(page);
}

export function schedule(db:Db,id:string|null){
  const limit=pageLimit();
  if(!limit) return;
  after(async()=>{
    try{
      const run=()=>processJob(db,id,read,async (bytes:Uint8Array)=>{
        const {recognize}=await import("@/app/staff/ocr/vision.mjs");
        return recognize(bytes);
      },limit);
      // Targeted requests run only their own job. Queue reads drain oldest first.
      // Leave room in the 300s function for a final five-page upload.
      const deadline=Date.now()+30_000;
      do {
        if(!await run()) break;
      } while(!id && Date.now()<deadline);
    }catch{
      // No provider or storage diagnostics in application logs.
      console.warn("OCR job interrupted. Check the processing queue.");
    }
  });
}

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const reply=(status:number,data:unknown=null)=>Response.json(data,{status,headers});
type Context={params:Promise<{id:string}>};
export async function extraction(request:Request,{params}:Context,original=false,scope?:{patientId:string;cardId:string}){
  try{
    const write=request.method==="POST";
    if(write && request.headers.get("origin")!==process.env.STAFF_ORIGIN) return reply(403);
    const user=await session();
    if(!user) return reply(401);
    if(!can(user,write?"upload":"read")) return reply(403);
    const {id}=await params;
    if(!/^UP-[A-F0-9]{16}$/.test(id)) return reply(400);
    const db:Db=await database();
    const raw=can(user,"editClinical");
    if(!original) await expireJobs(db,id);
    const item=await db.collection("uploadSnapshots").findOne({uploadId:id,storageStatus:"uploaded",...scope},
      {projection:original?{pages:1,bucket:1}:{createdAt:1,uploadedBy:1,pageCount:1,attempts:1,
        processingStatus:1,associationStatus:1,reviewStatus:1,queuedAt:1,patientId:1,associationVersion:1,cardId:1,clinicalVersion:1,
        ...(!write?{"results.structured":1,...(raw?{"results.raw":1}:{})}:{})}});
    if(!item) return reply(404);
    const actor=new ObjectId(user.id);
    const audit={actor,at:new Date(),uploads:[item._id]};
    if(original){
      const n=Number(new URL(request.url).searchParams.get("page"));
      if(!Number.isInteger(n)||n<1||!item.pages?.[n-1]) return reply(400);
      const page:Original=item.pages[n-1];
      const bytes=await read(item.bucket,page);
      if(!bytes) return reply(503);
      if(scope){
        if((await session())?.id!==user.id)return reply(401);
        if(!await db.collection("uploadSnapshots").findOne({_id:item._id,...scope,storageStatus:"uploaded"},
          {projection:{_id:1}}))return reply(404);
      }
      await db.collection("auditEvents").insertOne({...audit,action:"original.read",page:n});
      return new Response(new ReadableStream({start(controller){
        controller.enqueue(bytes);controller.close();
      }}),{headers:{...headers,"Content-Type":page.type,"Cross-Origin-Resource-Policy":"same-origin"}});
    }
    const limit=pageLimit();
    if(write){
      const version=request.headers.get("x-ocr-attempt");
      if(!version || !/^[0-2]$/.test(version)) return reply(400);
      const status=await requestAttempt(db,item,actor,Number(version),limit);
      if(status===202) schedule(db,id);
      return reply(status);
    }
    if(item.queuedAt) schedule(db,id);
    const {createdAt,uploadedBy,pageCount,processingStatus,associationStatus,reviewStatus,attempts=0}=item;
    const completed=processingStatus==="completed";
    const card=item.cardId && can(user,"editIdentity")?await db.collection("prescriptionCards").findOne(
      {cardId:item.cardId,patientId:item.patientId},{projection:{revision:1}}):null;
    if(completed) await db.collection("auditEvents").insertOne({...audit,action:raw?"ocr.raw.read":"ocr.preview.read"});
    return reply(200,{createdAt,uploadedBy,pageCount,processingStatus,associationStatus,reviewStatus,
      attempts,enabled:!!limit,limited:!!limit && !completed && !await remaining(db,limit),
      patientId:item.patientId??null,associationVersion:item.associationVersion??0,cardId:item.cardId??null,
      attachment:card?{cardId:item.cardId,cardRevision:card.revision,clinicalVersion:item.clinicalVersion}:null,
      results:completed?item.results:undefined});
  }catch{return reply(503);}
}
