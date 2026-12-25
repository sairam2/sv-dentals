import "server-only";
import {saveMarker} from "../save-marker";
import {ObjectId,type Db,type ClientSession,type Document} from "mongodb";
import {session} from "@/app/staff/auth";
import {can} from "@/app/staff/access";
import {database,invalidateTotals} from "@/app/staff/store.mjs";
import {fieldName,scope,type Field,type Decision,type Source} from "@/app/staff/uploads/clinical";
import {parsePage} from "@/app/staff/ocr/parse.mjs";
import {readManifest} from "./service";

type Actor=NonNullable<Awaited<ReturnType<typeof session>>>;
class Problem extends Error {constructor(readonly status:number){super();}}
function check(ok:unknown,status=409):asserts ok {if(!ok) throw new Problem(status);}
const reply=(status:number,body:unknown=null)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const reference=(prefix:string)=>prefix+"-"+new ObjectId().toHexString().toUpperCase();
const visitSummary={_id:0,consultationId:1,date:1};
const stampFields=["status","at","name","unresolved"];
const stamps=Object.fromEntries(["review","previousReview"].flatMap(key=>stampFields.map(k=>[key+"."+k,1])));

function sourceEntries(upload:Document):Source[]{
  return (upload.results??[]).flatMap((result:Document,i:number)=>{
    const entries=result.structured.entries;
    // A blank OCR page can still be reconciled manually against the original.
    return (entries.length?entries:[{}]).map((entry:Document,j:number)=>{
      const fields:Field[]=[];
      function add(group:Document,keys:string[]){
        for(const key of keys) fields.push({name:fieldName(fields.length),
          value:group[key]??null,unreadable:group.uncertain?.includes(key)??false});
      }
      add(entry,["date","observations","diagnosis","notes"]);
      for(const med of entry.medicines?.length?entry.medicines:[{}]) add(med,["medicine","dose","frequency","duration"]);
      return {page:i+1,entry:j+1,fields};
    });
  });
}

function corrections(input:unknown):Field[]{
  check(Array.isArray(input) && input.length>=8 && input.length<=204 && input.length%4===0,422);
  return input.map((field,i)=>{
    check(field?.name===fieldName(i) && typeof field.unreadable==="boolean",422);
    check(field.value===null || (typeof field.value==="string" && field.value.length<=512 &&
      !/[\u0000-\u001f\u007f]/.test(field.value)),422);
    const value=field.value?.trim()||null;
    check(!value || (!field.unreadable && !/^(?:[?]+|unreadable|unknown|not recorded|illegible)$/i.test(value)),422);
    if(i===0 && value) check(parsePage("Date: "+value).entries[0]?.date===value,422);
    return {name:fieldName(i),value,unreadable:field.unreadable};
  });
}

async function context(db:Db,uploadId:string,tx?:ClientSession){
  const options={session:tx};
  const upload=await db.collection("uploadSnapshots").findOne({uploadId,storageStatus:"uploaded"},
    {...options,projection:{patientId:1,associationVersion:1,cardId:1,clinicalVersion:1,entryLinks:1,
      processingStatus:1,"results.structured.entries":1}});
  check(upload,404);
  check(upload.patientId && upload.processingStatus==="completed");
  const patients=await db.collection("patients").find({patientId:upload.patientId},
    {...options,projection:{_id:1,patientId:1,name:1,identityVersion:1,verificationStatus:1}}).limit(2).toArray();
  check(patients.length===1);
  const card=upload.cardId?await db.collection("prescriptionCards").findOne({
    cardId:upload.cardId,patientId:upload.patientId},options):null;
  check(!upload.cardId || card);
  return {upload,patient:patients[0],card,sources:sourceEntries(upload)};
}

async function reviewHistory(db:Db,id:string,actor:ObjectId,consultationId:string,cursor:string|null){
  check(/^CON-[A-F0-9]{24}$/.test(consultationId) && (cursor===null || /^\d{1,10}$/.test(cursor)),400);
  const upload=await db.collection("uploadSnapshots").findOne({
    uploadId:id,storageStatus:"uploaded","entryLinks.consultationId":consultationId
  },{projection:{cardId:1}});
  check(upload,404);
  const criteria={consultationId,cardId:upload.cardId,...(cursor?{revision:{$lt:Number(cursor)}}:{})};
  const rows=await db.collection("clinicalHistory").find(criteria,{projection:{
    _id:0,revision:1,action:1,name:1,at:1,"changes.review.unresolved":1
  }}).sort({revision:-1}).limit(11).toArray();
  await db.collection("auditEvents").insertOne({actor,at:new Date(),action:"clinicalHistory.read",uploads:[upload._id]});
  return {items:rows.slice(0,10).map(row=>({action:row.action,name:row.name,at:row.at,
    revision:row.revision+1,unresolved:row.changes?.review?.unresolved??[]})),next:rows[10]?rows[9].revision:null};
}

async function workspace(db:Db,id:string,actor:ObjectId,cursor:string|null){
  check(cursor===null || /^[a-f0-9]{24}$/.test(cursor),400);
  const {upload,patient,card,sources}=await context(db,id);
  const {patientId,name,identityVersion=0,verificationStatus="unverified"}=patient;
  const before=cursor?{_id:{$lt:new ObjectId(cursor)}}:{};
  const visits=db.collection("consultations");
  const links:Decision[]=upload.entryLinks??[];
  const page=card?await visits.find({patientId,cardId:card.cardId,...before},
    {projection:{consultationId:1,date:1}}).sort({_id:-1}).limit(21).toArray():
    await db.collection("prescriptionCards").find({patientId,...before}).sort({_id:-1}).limit(21).toArray();
  const rows=page.slice(0,20);
  const cards=card?[]:await Promise.all(rows.map(async row=>{
    const filter={cardId:row.cardId,patientId};
    const latest=await db.collection("uploadSnapshots").findOne({...filter,storageStatus:"uploaded"},
      {projection:{_id:0,uploadId:1,createdAt:1,pageCount:1},sort:{createdAt:-1,_id:-1}});
    const recent=await visits.find(filter,{projection:{date:1}}).sort({_id:-1}).limit(5).toArray();
    return {cardId:row.cardId,revision:row.revision,latest,dates:recent.map(v=>v.date)};
  }));
  const linked=card?await visits.find({patientId,cardId:card.cardId,
    consultationId:{$in:links.flatMap(l=>l.consultationId?[l.consultationId]:[])}},
    {projection:{...visitSummary,...stamps,fields:1,revision:1,status:1,corrected:1}}).toArray():[];
  await db.collection("auditEvents").insertOne({action:"card.read",actor,at:new Date(),uploads:[upload._id],patients:[patient._id]});
  return {patient:{patientId,name,identityVersion,verificationStatus},cardId:card?.cardId??null,
    revision:upload.clinicalVersion??0,associationVersion:upload.associationVersion??0,cardRevision:card?.revision??0,
    cards,visits:linked,links,sources,choices:card?rows.map(r=>({consultationId:r.consultationId,date:r.date})):[],
    next:page.length>20?rows[19]._id.toString():null};
}

async function mutate(db:Db,tx:ClientSession,id:string,user:Actor,input:Document,marker:Document){
  const {upload,patient,card,sources}=await context(db,id,tx);
  const {patientId}=patient;
  const {action,revision,associationVersion,cardRevision}=input;
  check(patientId===input.patientId && associationVersion===(upload.associationVersion??0) &&
    revision===(upload.clinicalVersion??0) && input.identityVersion===(patient.identityVersion??0));
  const options={session:tx};
  const cards=db.collection("prescriptionCards"),visits=db.collection("consultations"),uploads=db.collection("uploadSnapshots");
  const actor=new ObjectId(user.id),at=new Date();
  const event={actor,at,role:user.role,action:"card."+action};
  const audit={...event,...marker,uploads:[upload._id],patients:[patient._id]};
  const delta:Document={updatedAt:at,clinicalVersion:revision+1};
  let cardId=card?.cardId;
  if(action==="attach"){
    check(!card);
    if(input.cardId===null){
      cardId=reference("C");
      await cards.insertOne({patientId,cardId,createdAt:at,createdBy:actor,revision:1},options);
    }else{
      check(typeof input.cardId==="string" && Number.isSafeInteger(cardRevision),400);
      cardId=input.cardId;
      const match=await cards.updateOne({cardId,patientId,revision:cardRevision},{$inc:{revision:1}},options);
      check(match.matchedCount);
    }
    delta.cardId=cardId;
    delta.reviewStatus="pending";
  }else{
    check(card && card.cardId===input.cardId && card.revision===cardRevision);
    // Concurrent snapshots of a physical card must be reconciled against the same visit list.
    await cards.updateOne({_id:card._id},{$inc:{revision:1},$set:{updatedAt:at}},options);
    const links:Decision[]=upload.entryLinks??[];
    if(action==="reconcile"){
      check(sources.length && Array.isArray(input.decisions) && input.decisions.length===sources.length,422);
      const next:Decision[]=[],pending=new Set<string>();
      let changed=false;
      for(const [i,source] of sources.entries()){
        const d=input.decisions[i],old=links[i];
        const {page,entry,fields}=source;
        check(d?.page===page && d.entry===entry && ["new","link","unresolved"].includes(d.action),422);
        let consultationId:string|null=null;
        if(old?.consultationId || d.action==="link"){
          if(old?.consultationId) check(d.consultationId===old.consultationId && d.action===old.action);
          check(typeof d.consultationId==="string",422);
          const found=await visits.findOne({cardId,patientId,consultationId:d.consultationId},{...options,projection:{status:1}});
          check(found);
          consultationId=d.consultationId;
          if(found.status!=="verified") pending.add(d.consultationId);
        }else if(d.action==="new"){
          consultationId=reference("CON");
          await visits.insertOne({consultationId,cardId,patientId,fields,date:fields[0].value,status:"pending",
            createdAt:at,createdBy:actor,revision:0,source:{uploadId:id,page,entry}},options);
          pending.add(consultationId);
        }
        if(!old || old.consultationId!==consultationId) changed=true;
        next.push({action:d.action,consultationId,page,entry});
      }
      check(changed);
      const unresolved=next.some(d=>!d.consultationId);
      Object.assign(delta,{entryLinks:next,pendingConsultations:[...pending],unresolved,
        reviewStatus:unresolved||pending.size?"pending":"verified"});
      await db.collection("clinicalHistory").insertOne({...event,uploadId:id,cardId,links:next},options);
    }else{
      const {consultationId}=input;
      check(typeof consultationId==="string" && links.some(l=>l.consultationId===consultationId),409);
      const visit=await visits.findOne({patientId,cardId,consultationId},options);
      check(visit && visit.revision===input.visitRevision);
      const update:Document={revision:visit.revision+1,updatedAt:at};
      if(action==="correct"){
        const fields=corrections(input.fields);
        check(JSON.stringify(fields)!==JSON.stringify(visit.fields),422);
        Object.assign(update,{fields,date:fields[0].value,corrected:true,review:null,
          previousReview:visit.review??visit.previousReview??null,status:visit.status==="pending"?"pending":"reopened"});
      }else{
        check(visit.status!=="verified" && (action==="verify" || visit.status!=="staff_reviewed"));
        const checked=scope(visit.fields);
        check(checked.readable.length>0,422);
        update.status=action==="verify"?"verified":"staff_reviewed";
        update.review={actor,name:user.name,role:user.role,at,status:update.status,...checked};
      }
      await visits.updateOne({_id:visit._id},{$set:update},options);
      await db.collection("clinicalHistory").insertOne({...event,name:user.name,uploadId:id,cardId,consultationId,
        revision:visit.revision,previousFields:visit.fields,previousReview:visit.review??null,changes:update},options);
      // Every snapshot pointing at this visit must reflect the current review.
      const affected={cardId,patientId,"entryLinks.consultationId":consultationId};
      if(action==="verify"){
        await uploads.updateMany(affected,[{$set:{pendingConsultations:{$setDifference:["$pendingConsultations",[consultationId]]}}},
          {$set:{reviewStatus:{$cond:[{$or:["$unresolved",{$gt:[{$size:"$pendingConsultations"},0]}]},"pending","verified"]}}}],options);
      }else if(action==="correct"){
        await uploads.updateMany(affected,{$set:{reviewStatus:"pending"},$addToSet:{pendingConsultations:consultationId}},options);
      }
    }
  }
  await uploads.updateOne({_id:upload._id},{$set:delta},options);
  await db.collection("auditEvents").insertOne({...audit,cardId},options);
  return {cardId,revision:revision+1};
}

export async function cardRequest(request:Request,id:string){
  try{
    const write=request.method==="POST";
    if(write) check(request.headers.get("origin")===process.env.STAFF_ORIGIN,403);
    const user=await session();
    check(user,401);
    check(can(user,"read"),403);
    check(/^UP-[A-F0-9]{16}$/.test(id),400);
    const db:Db=await database();
    if(!write){
      const params=new URL(request.url).searchParams;
      const history=params.get("history"),cursor=params.get("cursor"),actor=new ObjectId(user.id);
      return reply(200,history?await reviewHistory(db,id,actor,history,cursor):await workspace(db,id,actor,cursor));
    }
    const marker=saveMarker(request);
    check(marker,400);
    const body=await readManifest(request,131072);
    if(body.status!==200) return reply(body.status);
    const input=body.input;
    check(input?.confirmed===true && ["attach","reconcile","correct","review","verify"].includes(input.action),400);
    check(can(user,input.action==="attach"?"editIdentity":input.action==="verify"?"verify":
      input.action==="review"?"reviewClinical":"editClinical"),403);
    const result=await db.client.withSession(tx=>tx.withTransaction(()=>mutate(db,tx,id,user,input,marker),
      {readConcern:{level:"snapshot"},writeConcern:{w:"majority"}}));
    await invalidateTotals(db,"uploads");
    return reply(200,result);
  }catch(error){return reply(error instanceof Problem?error.status:503);}
}
