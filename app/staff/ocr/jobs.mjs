import {randomUUID} from "node:crypto";
import {invalidateTotals} from "../store.mjs";
import {parsePage} from "./parse.mjs";

export function pageLimit(){
  const n=Number(process.env.OCR_MONTHLY_PAGE_LIMIT??500);
  return process.env.OCR_ENABLED==="true" && Number.isSafeInteger(n) && n>0 ? Math.min(n,500) : 0;
}
const month=()=>new Date().toISOString().slice(0,7);
export async function remaining(db,limit){
  const usage=await db.collection("ocrUsage").findOne({_id:month()});
  return Math.max(0,limit-(usage?.used??0));
}
export async function reservePage(db,limit){
  if(!limit) return false;
  const usage=db.collection("ocrUsage"), _id=month();
  try{
    await usage.updateOne({_id},{$setOnInsert:{used:0}},{upsert:true});
  }catch(error){
    if(error.code!==11000) throw error;
  }
  return (await usage.updateOne({_id,used:{$lt:limit}},{$inc:{used:1}})).modifiedCount===1;
}

export function queued(actor,at){
  return {processingStatus:"processing",queuedAt:at,requestedBy:actor,jobId:randomUUID(),failure:null};
}

export async function requestAttempt(db,item,actor,version,limit){
  const status=item.processingStatus;
  if(!["failed","uploaded"].includes(status) || (item.attempts??0)!==version || version>=3) return 409;
  if(!limit || !await remaining(db,limit)) return 429;
  const at=new Date();
  const result=await db.collection("uploadSnapshots").updateOne({
    _id:item._id,processingStatus:status,attempts:item.attempts??{$exists:false}
  },{$set:{...queued(actor,at),updatedAt:at},$push:{history:{action:"ocr.requested",actor,at}}});
  if(!result.modifiedCount) return 409;
  await invalidateTotals(db,"uploads");
  return 202;
}

// A terminated function leaves its claim behind. Fence late writes by job id and state.
export async function expireJobs(db,id){
  const at=new Date();
  const result=await db.collection("uploadSnapshots").updateMany({
    ...(id?{uploadId:id}:{}),processingStatus:"processing",leaseUntil:{$lte:at}
  },{$set:{processingStatus:"failed",failure:"interrupted",updatedAt:at},
    $unset:{leaseUntil:""},$push:{history:{action:"ocr.interrupted",at}}});
  if(result.modifiedCount) await invalidateTotals(db,"uploads");
}

export async function processJob(db,id,load,recognize,limit){
  if(!limit) return;
  const snapshots=db.collection("uploadSnapshots");
  const at=new Date();
  const job=await snapshots.findOneAndUpdate({
    ...(id?{uploadId:id}:{}),storageStatus:"uploaded",processingStatus:"processing",queuedAt:{$type:"date"}
  },{$unset:{queuedAt:""},$set:{leaseUntil:new Date(Date.now()+300000),updatedAt:at},
    $inc:{attempts:1},$push:{history:{action:"ocr.started",at}}},
    {sort:{queuedAt:1},returnDocument:"after"});
  if(!job) return;
  const guard={_id:job._id,jobId:job.jobId,processingStatus:"processing"};
  let failure=null;
  try{
    for(let index=job.results?.length??0;index<job.pages.length;index++){
      const bytes=await load(job.bucket,job.pages[index]);
      if(!bytes) throw Error("Invalid original");
      if(!await snapshots.findOne(guard,{projection:{_id:1}})) return;
      if(!await reservePage(db,limit)){failure="limit";break;}
      const raw=await recognize(bytes);
      const structured=parsePage(raw);
      const result=await snapshots.updateOne(guard,{$push:{results:{
        index,raw,structured,at:new Date(),jobId:job.jobId,provider:"google-vision"
      }}});
      if(!result.modifiedCount) return;
    }
  }catch{failure="unavailable";}
  const end=new Date();
  const changes=failure==="limit" ? {processingStatus:"uploaded",attempts:job.attempts-1} :
    failure ? {processingStatus:"failed"} : {processingStatus:"completed",reviewStatus:"pending"};
  const result=await snapshots.updateOne(guard,{$set:{...changes,updatedAt:end,failure},
    $unset:{leaseUntil:""},$push:{history:{action:failure?"ocr."+failure:"ocr.completed",
      at:end,actor:job.requestedBy,jobId:job.jobId}}});
  if(result.modifiedCount) await invalidateTotals(db,"uploads");
  return true;
}
