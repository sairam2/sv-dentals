import "server-only";
import { queues, type Queue } from "@/app/staff/dashboard/summary";
import { queued, pageLimit, expireJobs } from "@/app/staff/ocr/jobs.mjs";
import { schedule } from "./extraction";
import { randomBytes, randomUUID } from "node:crypto";
import { ObjectId, type Db, type WithId, MongoServerError } from "mongodb";
import { session } from "@/app/staff/auth";
import { can } from "@/app/staff/access";
import { database, digest, invalidateTotals } from "@/app/staff/store.mjs";
import { maxPages, validPage, type PageInfo } from "@/app/staff/uploads/shared";
import { storage, type Original } from "./storage";
import { reserveSlot } from "./limits";

type Actor=NonNullable<Awaited<ReturnType<typeof session>>>;
type Draft={
  actor:ObjectId; requestKey:string; uploadId:string; createdAt:Date; bucket:string;
  fingerprint:string; pages:Original[]; saved:number[];
};
const fields={uploadId:1,createdAt:1,pageCount:1,uploadedBy:1,storageStatus:1,processingStatus:1,associationStatus:1,reviewStatus:1};
const reply=(status:number,body:unknown=null)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const validId=/^UP-[A-F0-9]{16}$/;
const maxJsonBytes=4096;

// Enforce the limit on bytes delivered by the stream, including chunked requests.
export async function readManifest(request:Request){
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json" ||
    !request.body) return {status:400} as const;
  const reader=request.body.getReader();
  const bytes=new Uint8Array(maxJsonBytes);
  let size=0;
  try {
    if(Number(request.headers.get("content-length"))>maxJsonBytes) return {status:413} as const;
    for(;;){
      const {done,value}=await reader.read();
      if(done) break;
      if(value.byteLength>maxJsonBytes-size) return {status:413} as const;
      bytes.set(value,size);
      size+=value.byteLength;
    }
    const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes.subarray(0,size));
    return {status:200,input:JSON.parse(text)} as const;
  } catch {
    return {status:400} as const;
  } finally {
    void reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
}

export async function uploads(request:Request,id?:string){
  try {
    const write=request.method==="POST";
    if(write && request.headers.get("origin")!==process.env.STAFF_ORIGIN) return reply(403);
    const user=await session();
    if(!user) return reply(401);
    if(!can(user,write?"upload":"read")) return reply(403);
    if(id!==undefined && !validId.test(id)) return reply(400);
    const db:Db=await database();
    if(!write) return await read(db,user,request,id);
    const body=await readManifest(request);
    if(body.status!==200) return reply(body.status);
    return await submit(db,user,request.headers.get("idempotency-key"),body.input,id);
  } catch {return reply(503,{code:"STORAGE_UNAVAILABLE"});}
}

async function read(db:Db,user:Actor,request:Request,id?:string){
  const snapshots=db.collection("uploadSnapshots");
  if(id){
    const item=await snapshots.findOne({uploadId:id,storageStatus:"uploaded"},{projection:{...fields,_id:0}});
    if(item) return reply(200,item);
    const pending=can(user,"upload") && await db.collection("uploadTransfers").findOne(
      {uploadId:id,actor:new ObjectId(user.id)},{projection:{saved:1}});
    return pending ? reply(200,{uploadId:id,storageStatus:"pending",saved:pending.saved}) : reply(404);
  }
  const cursor=new URL(request.url).searchParams.get("cursor");
  const key=new URL(request.url).searchParams.get("filter");
  if(key && !Object.hasOwn(queues,key)) return reply(400);
  const filter:Record<string,unknown>={storageStatus:"uploaded",...(key?queues[key as Queue].filter:{})};
  if(cursor!==null){
    const parts=/^(\d{1,15}):([a-f0-9]{24})$/.exec(cursor);
    if(!parts) return reply(400);
    const createdAt=new Date(Number(parts[1]));
    filter.$or=[{createdAt:{$lt:createdAt}},{createdAt,_id:{$lt:new ObjectId(parts[2])}}];
  }
  await expireJobs(db,null);
  // Recovery must not depend on the current cursor, filter or visible rows.
  const [rows,active]=await Promise.all([
    snapshots.find(filter,{projection:fields}).sort({createdAt:-1,_id:-1}).limit(21).toArray(),
    pageLimit()?snapshots.findOne({storageStatus:"uploaded",processingStatus:"processing"},
      {projection:{_id:1}}):null
  ]);
  if(active) schedule(db,null);
  const last=rows[19];
  return reply(200,{processingActive:!!active,items:rows.slice(0,20).map(row=>({
    uploadId:row.uploadId,pageCount:row.pageCount,createdAt:row.createdAt,
    uploadedBy:row.uploadedBy,storageStatus:row.storageStatus,processingStatus:row.processingStatus,
    associationStatus:row.associationStatus,reviewStatus:row.reviewStatus
  })),nextCursor:rows.length>20?last.createdAt.getTime()+":"+last._id:null});
}

async function submit(db:Db,user:Actor,key:string|null,input:{pages?:PageInfo[];page?:number}|null,id?:string){
  if(!key || !/^[a-f0-9-]{36}$/i.test(key)) return reply(400);
  const owner={actor:new ObjectId(user.id),requestKey:digest(key)};
  const transfers=db.collection<Draft>("uploadTransfers");
  const r2=storage();
  if(!r2) return reply(503,{code:"R2_NOT_CONFIGURED"});
  let draft:WithId<Draft>|null;
  if(!id){
    if(!Array.isArray(input?.pages) || !input.pages.length || input.pages.length>maxPages ||
      !input.pages.every(validPage)) return reply(400);
    const pages=input.pages.map(({type,size,sha256})=>({type,size,sha256}));
    const fingerprint=digest(JSON.stringify(pages));
    draft=await transfers.findOne(owner);
    if(!draft){
      const retryAfter=await reserveSlot(db,owner.actor,owner.requestKey);
      if(retryAfter) return Response.json({code:"UPLOAD_RATE_LIMITED"},{
        status:429,headers:{"Cache-Control":"private, no-store","Retry-After":String(retryAfter)}
      });
      const draftData:Draft={...owner,uploadId:"UP-"+randomBytes(8).toString("hex").toUpperCase(),
        createdAt:new Date(),bucket:r2.bucket,fingerprint,saved:[],
        pages:pages.map(page=>({...page,key:"originals/"+randomUUID()}))};
      try {
        draft=await transfers.findOneAndUpdate(owner,{$setOnInsert:draftData},{upsert:true,returnDocument:"after"});
      } catch(error){
        if(!(error instanceof MongoServerError && error.code===11000)) throw error;
        draft=await transfers.findOne(owner);
      }
    }
    if(!draft || draft.fingerprint!==fingerprint) return reply(409);
  } else {
    draft=await transfers.findOne({...owner,uploadId:id});
    if(!draft) return reply(404);
  }
  if(draft.bucket!==r2.bucket) return reply(409);
  const {uploadId,pages,_id}=draft;
  if(id){
    const page=input?.page;
    if(typeof page!=="number" || !Number.isInteger(page) || !pages[page]) return reply(400);
    if(!draft.saved.includes(page)){
      if(!await r2.verify(pages[page])) return reply(422,{code:"INVALID_IMAGE"});
      draft=await transfers.findOneAndUpdate({_id},{$addToSet:{saved:page}},{returnDocument:"after"});
      if(!draft) return reply(409);
    }
  }
  const {saved}=draft;
  const page=pages.findIndex((_,i)=>!saved.includes(i));
  if(page>=0) return reply(200,{uploadId,storageStatus:"pending",saved,page,url:await r2.sign(pages[page])});

  // A single atomic insert publishes all pages and their audit metadata together.
  const at=new Date();
  const snapshots=db.collection("uploadSnapshots");
  const result=await snapshots.updateOne({_id},{$setOnInsert:{
    uploadId,createdAt:at,updatedAt:at,uploadedBy:user.name,actor:owner.actor,
    pages,bucket:draft.bucket,pageCount:pages.length,storageStatus:"uploaded",
    ...(pageLimit()?queued(owner.actor,at):{processingStatus:"uploaded"}),
    associationStatus:"needs_identification",reviewStatus:"unreviewed",
    history:[{action:"upload.created",actor:owner.actor,at}]
  }},{upsert:true});
  if(result.upsertedCount){
    schedule(db,uploadId);
    await invalidateTotals(db,"uploads");
  }
  const receipt=await snapshots.findOne({_id},{projection:{...fields,_id:0}});
  return reply(result.upsertedCount?201:200,receipt);
}
