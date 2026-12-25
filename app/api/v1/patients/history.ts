import "server-only";
import {ObjectId,type Db,type Document} from "mongodb";
import {session} from "@/app/staff/auth";
import {can} from "@/app/staff/access";
import {database} from "@/app/staff/store.mjs";

const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
const reply=(status:number,data:unknown=null)=>Response.json(data,{status,headers});
const size=10;
const valid=/^[a-zA-Z0-9_-]{1,128}$/;
const copyFields={uploadId:1,createdAt:1,pageCount:1,processingStatus:1,reviewStatus:1,
  "entryLinks.page":1,"entryLinks.consultationId":1};
const newest={createdAt:-1,_id:-1} as const;
const months=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];

// F15 stores validated day-first dates in several formats. Sort only the
// selected card's date keys, including legacy records, before fetching fields.
function datePage(after:string|null,limit:number):Document[]{
  const [day,key]=after?.split(":")??[];
  return [
    {$project:{date:1,parts:{$regexFind:{input:{$ifNull:["$date",""]},
      regex:/^(\d{1,2})[ /.-]([a-zA-Z]{3,9}|\d{1,2})[ /.-](\d{4})$/}}}},
    {$set:{day:{$arrayElemAt:["$parts.captures",0]},month:{$arrayElemAt:["$parts.captures",1]},
      year:{$arrayElemAt:["$parts.captures",2]}}},
    {$project:{date:1,sortDay:{$ifNull:[{$add:[
      {$multiply:[10000,{$toInt:"$year"}]},
      {$multiply:[100,{$convert:{input:"$month",to:"int",onError:{$add:[1,{$indexOfArray:[
        months,{$toLower:{$substrCP:["$month",0,3]}}]}]}}}]},{$toInt:"$day"}]},0]}}},
    ...(after?[{$match:{$or:[{sortDay:{$lt:+day}},{sortDay:+day,_id:{$lt:new ObjectId(key)}}]}}]:[]),
    {$sort:{sortDay:-1,_id:-1}},{$limit:limit}
  ];
}

function copy(row:Document,latest:string){
  return {uploadId:row.uploadId,createdAt:row.createdAt,pageCount:row.pageCount,
    latest:row.uploadId===latest,processingStatus:row.processingStatus,reviewStatus:row.reviewStatus,
    links:(row.entryLinks??[]).filter((link:Document)=>link.consultationId)};
}

export async function history(request:Request,patientId:string,cardId?:string){
  try{
    const user=await session();
    if(!user)return reply(401);
    if(!can(user,"read"))return reply(403);
    const params=new URL(request.url).searchParams;
    const cursor=params.get("cursor"),kind=params.get("kind")??"visits",visit=params.get("visit");
    const original=params.get("original"),raw=params.get("raw");
    if(!valid.test(patientId) || (cardId!==undefined && !valid.test(cardId)) ||
      !["visits","copies"].includes(kind) || (visit!==null && (!valid.test(visit)||kind!=="copies")))return reply(400);
    if(cursor!==null && !(cardId?/^\d{1,15}:[a-f0-9]{24}$/:/^[a-f0-9]{24}$/).test(cursor)) return reply(400);
    const db:Db=await database();
    const patients=await db.collection("patients").find({patientId},{projection:{_id:1}}).limit(2).toArray();
    if(patients.length!==1)return reply(patients.length?409:404);
    const cards=db.collection("prescriptionCards"),uploads=db.collection("uploadSnapshots");
    const audit=async(action:string,rows:Document[],ids:string[]=[])=>db.collection("auditEvents").insertOne({
      action,actor:new ObjectId(user.id),at:new Date(),patients:[patients[0]._id],cardId,
      uploads:rows.map(row=>row._id),references:ids
    });
    if(!cardId){
      // Page cards before joining summaries. Do not issue separate queries per card.
      const join=(from:string,as:string,pipeline:Document[])=>({$lookup:{
        from,as,localField:"cardId",foreignField:"cardId",pipeline
      }});
      const stored={patientId,storageStatus:"uploaded"};
      const rows=await cards.aggregate([
        {$match:{patientId,...(cursor?{_id:{$lt:new ObjectId(cursor)}}:{})}},
        {$sort:{_id:-1}},{$limit:size+1},{$project:{cardId:1}},
        join("uploadSnapshots","copies",[{$match:stored},{$sort:newest},{$limit:1},
          {$project:{uploadId:1,createdAt:1,pageCount:1,reviewStatus:1}}]),
        join("uploadSnapshots","pending",[{$match:{...stored,reviewStatus:"pending"}},{$limit:1},{$project:{_id:1}}]),
        join("consultations","dates",[{$match:{patientId}},...datePage(null,4)]),
        join("consultations","reopened",[{$match:{patientId,status:"reopened"}},{$limit:1},{$project:{_id:1}}])
      ]).toArray();
      const items=rows.slice(0,size).map(row=>{
        const latest=row.copies[0];
        return {cardId:row.cardId,dates:row.dates.slice(0,3).map((v:Document)=>v.date),more:row.dates.length>3,
          status:row.reopened.length?"reopened":row.pending.length?"pending":latest?.reviewStatus??"unverified",
          latest:latest?{uploadId:latest.uploadId,createdAt:latest.createdAt,pageCount:latest.pageCount}:null};
      });
      await audit("history.cards",[],items.map(row=>row.cardId));
      return reply(200,{items,next:rows.length>size?rows[size-1]._id.toString():null});
    }
    const filter={patientId,cardId};
    if(!await cards.findOne(filter,{projection:{_id:1}}))return reply(404);
    const stored={...filter,storageStatus:"uploaded"};
    if(original!==null || raw!==null){
      const uploadId=original??raw!;
      if(!/^UP-[A-F0-9]{16}$/.test(uploadId))return reply(400);
      if(original!==null){
        const {extraction}=await import("../uploads/extraction");
        return extraction(request,{params:Promise.resolve({id:uploadId})},true,filter);
      }
      if(!can(user,"editClinical"))return reply(403);
      const n=Number(params.get("page"));
      if(!Number.isInteger(n)||n<1||n>5)return reply(400);
      const row=await uploads.findOne({...stored,uploadId,processingStatus:"completed"},
        {projection:{"results.raw":1}});
      if(!row?.results?.[n-1])return reply(404);
      await audit("history.transcription",[row]);
      return reply(200,{text:row.results[n-1].raw});
    }
    const latest=await uploads.findOne(stored,{projection:{uploadId:1},sort:newest});
    if(kind==="copies"){
      const [time,key]=cursor?.split(":")??[];
      const createdAt=new Date(+time);
      const rows=await uploads.find({...stored,...(visit?{"entryLinks.consultationId":visit}:{}),
        ...(cursor?{$or:[{createdAt:{$lt:createdAt}},{createdAt,_id:{$lt:new ObjectId(key)}}]}:{})},
        {projection:copyFields}).sort(newest).limit(size+1).toArray();
      const page=rows.slice(0,size),last=page.at(-1);
      await audit("history.copies",page);
      return reply(200,{items:page.map(row=>copy(row,latest?.uploadId)),next:rows.length>size?
        last!.createdAt.getTime()+":"+last!._id:null});
    }
    const collection=db.collection("consultations");
    const rows=await collection.aggregate([{$match:filter},...datePage(cursor,size+1)]).toArray();
    const page=rows.slice(0,size),last=page.at(-1);
    const values=await collection.aggregate([
      {$match:{...filter,_id:{$in:page.map(v=>v._id)}}},
      {$project:{consultationId:1,status:1,date:1,fields:1,corrected:1,"review.at":1,"review.name":1}},
      // Use active links only. An old source pointer may refer to a reassigned photo.
      {$lookup:{from:"uploadSnapshots",localField:"consultationId",foreignField:"entryLinks.consultationId",
        pipeline:[{$match:stored},{$sort:newest},{$limit:3},{$project:copyFields}],as:"sources"}}
    ]).toArray();
    const ordered=page.map(v=>values.find(row=>row._id.equals(v._id))).filter(row=>!!row);
    const items=ordered.map(row=>({
      consultationId:row.consultationId,status:row.status,date:row.date,fields:row.fields,
      corrected:row.corrected,review:row.review,
      sources:row.sources.slice(0,2).map((s:Document)=>copy(s,latest?.uploadId)),more:row.sources.length>2
    }));
    await audit("history.visits",[],items.map(v=>v.consultationId));
    return reply(200,{items,next:rows.length>size?last!.sortDay+":"+last!._id:null});
  }catch{return reply(503);}
}
