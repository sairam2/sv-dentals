import assert from "node:assert/strict";
import {parsePage} from "../app/staff/ocr/parse.mjs";

export async function checkCards({db,origin,get,doctor,view,scan,admin,revoked}){
  const uploads=db.collection("uploadSnapshots"),visits=db.collection("consultations");
  const raw="Date: 01 Dec 2026\nObservations: Sample\nMedicine: ?\nDose: ?";
  const pages=[raw,raw+"\nDate: ?\nNotes: Example"].map(text=>({structured:parsePage(text),raw:text}));
  const [first,repeat,separate,other,unlinked]=Array.from({length:5},(_,i)=>"UP-F15000000000000"+i);
  await uploads.insertMany([first,repeat,separate,other,unlinked].map((uploadId,i)=>({
    uploadId,patientId:i===4?null:i===3?"PT-1043":"PT-1042",createdAt:new Date(Date.now()+i),
    storageStatus:"uploaded",processingStatus:"completed",reviewStatus:"pending",
    pageCount:i===1?2:1,results:i===1?pages:pages.slice(0,1)
  })));
  const url=id=>"/api/v1/uploads/"+id+"/card";
  const read=async(id,token=doctor)=>{
    const res=await get(token,url(id));
    assert.equal(res.status,200);
    assert.match(res.headers.get("cache-control"),/no-store/);
    return res.json();
  };
  const post=async(id,state,token,action,data={},site=origin)=>{
    const {revision,associationVersion,cardId,cardRevision,patient:{patientId,identityVersion}}=state;
    return (await fetch(origin+url(id),{method:"POST",headers:{cookie:token,origin:site,"content-type":"application/json"},
      body:JSON.stringify({confirmed:true,action,revision,associationVersion,cardId,cardRevision,patientId,identityVersion,...data})})).status;
  };
  const decide=(state,...actions)=>({decisions:state.sources.map(({page,entry},i)=>({
    page,entry,action:actions[i]?.startsWith("CON-")?"link":actions[i],consultationId:actions[i]
  }))});
  assert.equal((await get(revoked,url(first))).status,401);
  assert.equal((await get(scan,url(unlinked))).status,409);
  const empty=await read(first);
  assert.equal(empty.cards.length,0);
  assert.equal(await post(first,empty,view,"attach"),403);
  assert.equal(await post(first,empty,doctor,"attach",{},"https://example.invalid"),403);
  assert.deepEqual((await Promise.all([scan,admin].map(t=>post(first,empty,t,"attach")))).sort(),[200,409]);
  let state=await read(first);
  assert.equal(await post(first,state,scan,"reconcile",decide(state,"new")),403);
  assert.equal(await post(first,state,admin,"reconcile",decide(state,"new")),200);
  assert.equal(await post(first,state,admin,"reconcile",decide(state,"new")),409);
  state=await read(first);
  const cardId=state.cardId,consultationId=state.links[0].consultationId;
  const visitAction=(s,token,action,values={})=>post(first,s,token,action,{
    consultationId,visitRevision:s.visits[0].revision,...values});
  const fields=state.visits[0].fields;
  assert.equal(fields[5].unreadable,true);
  fields[1].value="Corrected sample";
  for(const token of [scan,view]){
    assert.equal(await visitAction(state,token,"correct",{fields}),403);
    assert.equal(await visitAction(state,token,"review"),403);
  }
  assert.equal(await visitAction(state,admin,"correct",{fields}),200);
  assert.equal(await visitAction(state,doctor,"verify"),409);
  state=await read(first);
  assert.equal(await visitAction(state,admin,"verify"),403);
  assert.equal(await visitAction(state,admin,"review"),200);
  state=await read(first);
  assert.equal(state.visits[0].status,"staff_reviewed");
  assert.equal(await visitAction(state,doctor,"verify",{name:"forged",at:0}),200);
  state=await read(first,view);
  assert.equal(state.visits[0].review.name,"one");
  assert.deepEqual(state.visits[0].review.unresolved,["Medicine","Dose"]);
  assert.doesNotMatch(JSON.stringify(state),/"raw"|actor|bucket/);
  const saved=id=>uploads.findOne({uploadId:id});
  assert.equal((await saved(first)).reviewStatus,"verified");
  assert.deepEqual((await saved(first)).results,pages.slice(0,1));
  const attach={cardId,cardRevision:state.cardRevision};
  assert.equal(await post(other,await read(other),admin,"attach",attach),409);
  assert.equal(await post(separate,await read(separate),doctor,"attach"),200);
  const separateState=await read(separate);
  assert.equal(await post(separate,separateState,doctor,"reconcile",decide(separateState,consultationId)),409);
  const candidates=await read(repeat);
  assert.equal(candidates.cards.length,2);
  assert.equal(candidates.cards.find(c=>c.cardId===cardId).latest.uploadId,first);
  assert.equal(await post(repeat,candidates,scan,"attach",attach),200);
  let next=await read(repeat);
  assert.equal(await post(repeat,next,admin,"reconcile",{decisions:[]}),422);
  assert.equal(await post(repeat,next,admin,"reconcile",decide(next,consultationId,"new","unresolved")),200);
  next=await read(repeat);
  assert.equal(next.links[2].consultationId,null);
  assert.equal(await visits.countDocuments({cardId,date:"01 Dec 2026"}),2);
  const again=decide(next,consultationId,"new","new");
  again.decisions[1]=next.links[1];
  assert.equal(await post(repeat,next,doctor,"reconcile",again),200);
  next=await read(repeat);
  assert.equal(await visits.countDocuments({cardId,date:null}),1);
  assert.equal(next.visits.length,3);
  assert.equal(next.visits.find(v=>v.consultationId===consultationId).fields[1].value,"Corrected sample");
  for(const link of next.links.slice(1)){
    assert.equal(await post(repeat,next,doctor,"verify",{consultationId:link.consultationId,visitRevision:0}),200);
    next=await read(repeat);
  }
  assert.equal((await saved(repeat)).reviewStatus,"verified");
  state=await read(first);
  fields[1].value="Updated synthetic observation";
  assert.equal(await visitAction(state,admin,"correct",{fields}),200);
  const reopened=await read(first);
  assert.equal(reopened.visits[0].status,"reopened");
  assert.equal(reopened.visits[0].previousReview.name,"one");
  assert.equal(reopened.patient.verificationStatus,"verified");
  const history=await (await get(view,url(first)+"?history="+consultationId)).json();
  assert.deepEqual(history.items.map(h=>h.action),["card.correct","card.verify","card.review","card.correct"]);
  assert.equal(history.items[1].name,"one");
  assert.equal((await get(view,url(separate)+"?history="+consultationId)).status,404);
  assert.doesNotMatch(JSON.stringify(history),/previousFields|actor|Sample/);
  assert.equal((await saved(first)).reviewStatus,"pending");
  assert.equal((await saved(repeat)).reviewStatus,"pending");
  assert.equal(await visits.countDocuments({cardId,status:"verified"}),2);
  assert.ok(await db.collection("clinicalHistory").findOne({consultationId,action:"card.verify"}));
  assert.equal(await db.collection("statusTotals").findOne({_id:"uploads"}),null);

  // Reassign a verified repeat photo without moving shared or newly created visits.
  const detail=async()=> (await get(doctor,"/api/v1/uploads/"+repeat+"/extraction")).json();
  const stale=await detail();
  assert.equal(await visitAction(reopened,doctor,"verify"),200);
  const before=await saved(repeat),sibling=await saved(first);
  assert.equal(before.reviewStatus,"verified");
  const previousVisits=await visits.find({cardId}).sort({_id:1}).toArray();
  const current=await detail();
  const move={action:"link",confirmed:true,confirmMove:true,previousPatientId:"PT-1042",
    patientId:"PT-1043",identityVersion:0,associationVersion:current.associationVersion,
    detach:{...current.attachment,confirmed:true}};
  const submit=async(cookie,body=move)=>(await fetch(origin+"/api/v1/uploads/"+repeat+"/association",{
    method:"POST",headers:{origin,cookie,"content-type":"application/json"},body:JSON.stringify(body)
  })).status;
  assert.equal(await submit(view),403);
  assert.equal(await submit(doctor,{...move,detach:undefined}),409);
  assert.equal(await submit(doctor,{...move,detach:{...stale.attachment,confirmed:true}}),409);
  assert.equal(await submit(doctor,{...move,detach:{...move.detach,confirmed:false}}),400);
  assert.equal(await submit(doctor,{...move,confirmMove:false}),400);
  assert.equal(await submit(doctor,{...move,identityVersion:777}),409);
  assert.deepEqual(await saved(repeat),before);
  assert.deepEqual((await detail()).attachment,current.attachment);
  assert.deepEqual((await Promise.all([submit(doctor),submit(doctor)])).sort(),[200,409]);
  const moved=await saved(repeat);
  assert.equal(moved.patientId,"PT-1043");
  assert.equal(moved.reviewStatus,"pending");
  for(const key of ["cardId","entryLinks","pendingConsultations","unresolved"]) assert.ok(!(key in moved));
  assert.deepEqual(moved.results,before.results);
  assert.deepEqual(await saved(first),sibling);
  assert.deepEqual(await visits.find({cardId}).sort({_id:1}).toArray(),previousVisits);
  assert.equal((await db.collection("prescriptionCards").findOne({cardId})).patientId,"PT-1042");
  const historyRecord=await db.collection("clinicalHistory").findOne({action:"identity.reassign",uploadId:repeat});
  assert.deepEqual(historyRecord.links,before.entryLinks);
  assert.equal(historyRecord.reviewStatus,"verified");
  assert.equal(historyRecord.previousPatientId,"PT-1042");
  assert.equal(historyRecord.patientId,"PT-1043");
  const audit=await db.collection("auditEvents").find({action:"identity.reassign",uploads:moved._id}).toArray();
  assert.equal(audit.length,1);
  assert.ok(audit[0].actor.equals(historyRecord.actor) && audit[0].at instanceof Date);
  assert.equal(audit[0].previousCardId,cardId);
  assert.equal((await get(view,url(repeat)+"?history="+consultationId)).status,404);
  const reset=await read(repeat);
  assert.equal(reset.cardId,null);
  assert.deepEqual(reset.links,[]);
  assert.deepEqual(reset.visits,[]);
  assert.equal(await post(repeat,reset,doctor,"attach"),200);
  const reattached=await read(repeat);
  assert.notEqual(reattached.cardId,cardId);
  assert.equal(await post(repeat,reattached,doctor,"reconcile",decide(reattached,consultationId,"new","new")),409);
}
