import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {parsePage} from "../app/staff/ocr/parse.mjs";
import {processJob,reservePage,expireJobs,requestAttempt} from "../app/staff/ocr/jobs.mjs";

export async function checkOcr({db,get,view,revoked,a,origin,path,saved,files}){
  const snapshots=db.collection("uploadSnapshots");
  assert.equal(saved.results.length,3);
  assert.equal(saved.reviewStatus,"pending");
  assert.equal(saved.associationStatus,"needs_identification");
  assert.equal(saved.patientId,undefined);
  const detail=path+"/extraction";
  const original=path+"/original?page=2";
  assert.equal((await get("",original)).status,401);
  assert.equal((await get(revoked,detail)).status,401);
  assert.equal((await get(view,path+"/original?page=4")).status,400);
  const response=await get(view,original);
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),files[1]);
  const limited=await (await get(view,detail)).json();
  assert.equal(limited.results[0].structured.patient.name,"Synthetic Example");
  assert.doesNotMatch(JSON.stringify(limited),/"raw"|bucket|originals\/|sha256/);
  const full=await (await get(a,detail)).json();
  assert.match(full.results[0].raw,/<literal>/);
  assert.equal((await get(view,"/api/v1/uploads?filter=invalid")).status,400);
  const list=await (await get(view,"/api/v1/uploads?filter=review")).json();
  assert.equal(list.items[0].uploadId,saved.uploadId);
  assert.doesNotMatch(JSON.stringify(list),/literal|structured|raw/);
  const retry=(cookie,site=origin)=>fetch(origin+detail+"/retry",{method:"POST",headers:{cookie,origin:site,"x-ocr-attempt":"1"}});
  assert.equal((await retry(view)).status,403);
  assert.equal((await retry(a,"https://example.invalid")).status,403);
  assert.equal((await retry(a)).status,409);
  const page=parsePage("Clinic: Synthetic\nPhone: 0000000000\nPatient name: Example\nMobile: 000?\nDate: 31 Feb 2030\nMedicine: ?\nDate: 1 Dec 2030\nDose: ?");
  assert.equal(page.entries.length,2);
  assert.equal(page.entries[0].date,null);
  assert.equal(page.entries[1].date,"1 Dec 2030");
  assert.equal(page.entries[1].medicines[0].dose,null);
  assert.equal(page.patient.mobile,null);
  assert.equal(page.letterhead.length,2);
  assert.equal(parsePage("").blank,true);
  assert.throws(()=>parsePage({}));
  assert.throws(()=>parsePage("x".repeat(100001)));

  const id="UP-FFFFFFFFFFFFFFFF";
  const find=()=>snapshots.findOne({uploadId:id});
  const copy={...saved};
  delete copy._id;
  await snapshots.insertOne({...copy,uploadId:id,results:[],processingStatus:"processing",reviewStatus:"unreviewed",
    queuedAt:new Date(),attempts:0});
  let reads=0;
  const worker=()=>processJob(db,id,async()=>true,async()=>{
    if(++reads===2) throw Error("Private error");
    return "Name: Example";
  },10);
  await Promise.all([worker(),worker()]);
  const failed=await find();
  assert.equal(failed.processingStatus,"failed");
  assert.equal(failed.results.length,1);
  assert.equal(reads,2);
  const start=()=>requestAttempt(db,failed,saved.actor,1,10);
  assert.deepEqual((await Promise.all([start(),start()])).sort(),[202,409]);
  await worker();
  assert.equal(reads,4);
  assert.equal((await find()).results.length,3);
  assert.equal((await find()).processingStatus,"completed");
  await snapshots.updateOne({uploadId:id},{$set:{processingStatus:"processing",leaseUntil:new Date(0),attempts:3}});
  await expireJobs(db,id);
  assert.equal((await find()).failure,"interrupted");
  assert.equal(await requestAttempt(db,await find(),saved.actor,3,10),409);
  // One filtered request must recover multiple jobs even without a visible processing row.
  const ids=["UP-EEEEEEEEEEEEEEE1","UP-EEEEEEEEEEEEEEE2"];
  await snapshots.insertMany(ids.map(uploadId=>({...copy,uploadId,pages:saved.pages.slice(0,1),
    pageCount:1,results:[],processingStatus:"processing",reviewStatus:"unreviewed",
    queuedAt:new Date(),attempts:0})));
  const queue=async()=> (await get(view,"/api/v1/uploads?filter=failed")).json();
  const hidden=await queue();
  assert.equal(hidden.processingActive,true);
  assert.ok(hidden.items.every(item=>item.processingStatus==="failed"));
  const recovered={uploadId:{$in:ids},processingStatus:"completed",attempts:1};
  for(let i=0;i<50 && await snapshots.countDocuments(recovered)<2;i++) await delay(100);
  assert.equal(await snapshots.countDocuments(recovered),2);
  assert.equal((await queue()).processingActive,false);
  await snapshots.deleteMany({uploadId:{$in:ids}});
  assert.equal((await Promise.all(Array.from({length:12},()=>reservePage(db,10)))).filter(Boolean).length,1);
  assert.equal(await reservePage(db,10),false);
  assert.equal(await requestAttempt(db,failed,saved.actor,1,10),429);
  assert.equal(await requestAttempt(db,failed,saved.actor,1,0),429);
  assert.equal(parsePage("Example Dental Clinic\nPhone: 0000000000").patient.mobile,null);
  assert.equal((await get(a,"/staff/uploads/"+saved.uploadId)).status,200);
  assert.equal((await get(view,"/staff/uploads?filter=review")).status,200);
  await snapshots.deleteOne({uploadId:id});
}
