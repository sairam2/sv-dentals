import assert from "node:assert/strict";
import {digest} from "../app/staff/store.mjs";

export async function checkHistory({db,get,doctor,view,scan,admin,revoked}){
  const root="/api/v1/patients/PT-1042/cards";
  const uploads=db.collection("uploadSnapshots");
  const saved=await uploads.findOne({"pages.2.key":{$exists:true},storageStatus:"uploaded"});
  const prior=await uploads.findOne({uploadId:"UP-F150000000000000"});
  const moved=await uploads.findOne({uploadId:"UP-F150000000000001"});
  const path=root+"/"+prior.cardId;
  const read=async(url,token=view)=>{
    const response=await get(token,url);
    assert.equal(response.status,200,url);
    assert.match(response.headers.get("cache-control"),/private, no-store/);
    return response.json();
  };
  assert.equal((await get("",root)).status,401);
  assert.equal((await get(revoked,path)).status,401);
  assert.equal((await get(view,root+"/"+moved.cardId)).status,404);
  assert.equal((await get(view,path+"?cursor=invalid")).status,400);
  assert.equal((await read("/api/v1/patients/PT-1044/cards")).items.length,0);
  const cardList=await read(root);
  assert.equal(cardList.items.length,2);
  assert.equal(cardList.items.find(c=>c.cardId===prior.cardId).latest.uploadId,prior.uploadId);
  const originalVisit=prior.entryLinks[0].consultationId;
  const old=await read(path);
  assert.equal(old.items.length,3);
  assert.equal(old.items[2].date,null);
  assert.equal(old.items.filter(v=>v.date==="01 Dec 2026").length,2);
  assert.equal(old.items.find(v=>v.consultationId===originalVisit).review.name,"one");
  assert.doesNotMatch(JSON.stringify(old),new RegExp(moved.uploadId+"|bucket|actor|raw|sha256"));
  assert.equal((await get(view,path+"?original="+moved.uploadId+"&page=1")).status,404);
  assert.equal((await get(doctor,path+"?raw="+moved.uploadId+"&page=1")).status,404);
  const patientId="PT-1042",cardId=prior.cardId;
  await uploads.updateOne({_id:saved._id},{$set:{patientId,cardId,createdAt:new Date(Date.now()+10000),
    entryLinks:[{consultationId:originalVisit,page:2}]}});
  const allSources=await read(path+"?kind=copies&visit="+originalVisit);
  assert.equal(allSources.items.length,2);
  assert.equal(allSources.items[0].latest,true);
  assert.equal(allSources.items[1].latest,false);
  const visit=(await read(path)).items.find(v=>v.consultationId===originalVisit);
  assert.equal(visit.sources[0].links[0].page,2);
  assert.equal(visit.sources.length,2);
  const image=path+"?original="+saved.uploadId+"&page=";
  const raw=path+"?raw="+saved.uploadId+"&page=2";
  for(const token of [doctor,admin,scan,view]){
    const response=await get(token,image+"2");
    assert.equal(response.status,200);
    assert.match(response.headers.get("cache-control"),/no-store/);
    assert.equal(digest(Buffer.from(await response.arrayBuffer())),saved.pages[1].sha256);
    if([doctor,admin].includes(token))assert.equal((await read(raw,token)).text,saved.results[1].raw);
    else assert.equal((await get(token,raw)).status,403);
  }
  assert.equal((await get(view,image+"4")).status,400);
  assert.equal((await get(revoked,image+"2")).status,401);
  await uploads.updateOne({_id:saved._id},{$unset:{cardId:"",entryLinks:""}});
  assert.equal((await get(view,image+"2")).status,404);
  await db.collection("consultations").insertMany(Array.from({length:11},(_,i)=>({
    patientId,cardId,consultationId:"CON-F16-"+i,date:i===0?"2/1/2027":"31 December 2026",
    fields:[],status:"pending"
  })));
  const first=await read(path);
  const second=await read(path+"?cursor="+first.next);
  assert.equal(first.items[0].date,"2/1/2027");
  assert.equal(first.items.length,10);
  assert.equal(second.items.at(-1).date,null);
  assert.equal(new Set(first.items.concat(second.items).map(v=>v.consultationId)).size,14);
  assert.equal(second.next,null);
  await uploads.insertMany(Array.from({length:11},(_,i)=>({
    patientId,cardId,uploadId:"UP-FA"+String(i).padStart(14,"0"),createdAt:new Date(1234),
    pageCount:1,storageStatus:"uploaded",processingStatus:"failed"
  })));
  const copies=await read(path+"?kind=copies");
  const earlier=await read(path+"?kind=copies&cursor="+copies.next);
  assert.equal(new Set([...copies.items,...earlier.items].map(c=>c.uploadId)).size,12);
  assert.equal(earlier.next,null);
  await db.collection("prescriptionCards").insertMany(Array.from({length:10},(_,i)=>({
    patientId,cardId:"C-F16-"+i
  })));
  const batch=await read(root);
  const last=await read(root+"?cursor="+batch.next);
  assert.equal(new Set([...batch.items,...last.items].map(c=>c.cardId)).size,12);
  assert.equal(last.next,null);
  // The generated ID can sort on either page among cards with equal timestamps.
  assert.equal([...batch.items,...last.items].find(c=>c.cardId===cardId).dates[0],"2/1/2027");
  const events=await db.collection("auditEvents").find({action:/^history\./}).toArray();
  assert.ok(events.some(e=>e.action==="history.transcription"));
  assert.doesNotMatch(JSON.stringify(events),/Synthetic|Observation|Example|sha256/);
  assert.equal((await get(doctor,"/staff/patients/"+patientId+"/cards/"+cardId)).status,200);
}
