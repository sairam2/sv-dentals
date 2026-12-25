// Run after npm run build. Set F09_MONGOD to a local mongod executable.
import test from "node:test";
import {checkIdentity} from "./identity-checks.mjs";
import {checkCards} from "./card-checks.mjs";
import {checkHistory} from "./history-checks.mjs";
import {checkRecovery} from "./recovery-checks.mjs";
import {fakeStorage,checkUploads} from "./upload-checks.mjs";
import fixtures from "./fixtures/f11-patients.json" with {type:"json"};
import { indexMissingPatients, patientPage, patientSearchIndex } from "../app/staff/patient-search.mjs";
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient } from "mongodb";
import { SignJWT } from "jose";
import { digest, invalidateTotals } from "../app/staff/store.mjs";
import { cachedTotals } from "../app/staff/totals-cache.ts";
import { can } from "../app/staff/access.ts";

test("permission boundaries",()=>{
  const staff = permission=>({role:"receptionist",status:"active",permission});
  for(const level of ["view","scan","admin"]){
    assert.ok(can(staff(level),"read"));
    assert.equal(can(staff(level),"upload"),level!=="view");
    assert.equal(can(staff(level),"editClinical"),level==="admin");
    assert.ok(!can(staff(level),"manageStaff") && !can(staff(level),"verify"));
  }
  assert.ok(!can(staff("unknown"),"read"));
  assert.ok(!can({...staff("admin"),status:"disabled"},"read"));
});

test("doctor decisions, concurrency and session revocation",{skip:!process.env.F09_MONGOD},async t=>{
  const dir=await mkdtemp(join(tmpdir(),"staff-qa-"));
  const children=[];
  const client=new MongoClient("mongodb://127.0.0.1:43871/?directConnection=true",{serverSelectionTimeoutMS:8000});
  t.after(async()=>{
    await client.close();
    for(const child of children.reverse()){
      if(child.exitCode===null && child.kill()) await once(child,"exit");
    }
    await rm(dir,{recursive:true,force:true,maxRetries:5});
  });
  const origin="http://127.0.0.1:43872";
  const uri="mongodb://127.0.0.1:43871/f09_"+randomBytes(10).toString("hex");
  const secret=randomBytes(32).toString("hex");
  function launch(command,args,env){
    const child=spawn(command,args,{env,stdio:"ignore"});
    children.push(child);
    return child;
  }
  const dbServer=launch(process.env.F09_MONGOD,["--port","43871","--bind_ip","127.0.0.1","--dbpath",dir,"--replSet","staffQA"]);
  await client.connect();
  assert.equal(dbServer.exitCode,null);
  await client.db("admin").command({replSetInitiate:{_id:"staffQA",members:[{_id:0,host:"127.0.0.1:43871"}]}});
  for(let i=0;i<60;i++){
    if((await client.db("admin").command({hello:1})).isWritablePrimary) break;
    await delay(100);
  }
  const db=client.db(new URL(uri).pathname.slice(1));
  const storage=await fakeStorage(t);
  const server=launch(process.execPath,["--import","./scripts/fixtures/r2-test-transport.mjs","node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","43872"],
    {...process.env,...storage,MONGODB_URI:uri,STAFF_ORIGIN:origin,STAFF_SESSION_SECRET:secret,
      GOOGLE_APPLICATION_CREDENTIALS:join(dir,"no-live-credentials"),OCR_ENABLED:"true",OCR_MONTHLY_PAGE_LIMIT:"10"});
  const users=db.collection("users");
  async function add(name,role,status="active"){
    return (await users.insertOne({name,role,status,revision:0,createdAt:new Date(),hash:"hidden",email:name+"@example.invalid"})).insertedId;
  }
  async function login(userId,revision=0){
    const id=randomBytes(32).toString("hex");
    await db.collection("sessions").insertOne({userId,revision,token:digest(id),expiresAt:new Date(Date.now()+60000)});
    return "clinic_session="+await new SignJWT({}).setSubject(String(userId)).setProtectedHeader({alg:"HS256"})
      .setIssuer("clinic").setAudience("staff").setJti(id).setExpirationTime("1m").sign(new TextEncoder().encode(secret));
  }
  const first=await add("one","doctor");
  const a=await login(first), b=await login(await add("two","doctor"));
  const target=await add("applicant","receptionist","pending");
  const get=(cookie,path="/api/v1/users")=>fetch(origin+path,{headers:{cookie},signal:AbortSignal.timeout(8000)});
  const patch=async(cookie,action,revision,permission,confirmed=true,id=target,site=origin)=>
    (await fetch(origin+"/api/v1/users/"+id,{method:"PATCH",headers:{cookie,origin:site,"content-type":"application/json"},
      body:JSON.stringify({action,revision,permission,confirmed}),signal:AbortSignal.timeout(8000)})).status;
  await delay(1500);
  assert.equal(server.exitCode,null);
  assert.equal((await get("")).status,401);
  const dashboard = async cookie => (await get(cookie,"/staff/dashboard")).text();
  assert.match(await dashboard(a),/href="\/staff\/users"/);
  assert.doesNotMatch(await dashboard(""),/Work queue/);
  await db.collection("patients").insertMany(["PT-101","PT-102"].map(patientId=>({
    patientId,name:"Synthetic Example",updatedAt:new Date(),phone:"hidden-test-contact"
  })));
  await db.collection("uploadSnapshots").insertMany(["failed","processing"].map(processingStatus=>({
    processingStatus, uploadId:"fixture-"+processingStatus, createdAt:new Date(),objectKey:"private-object-key"
  })));
  await invalidateTotals(db,"uploads");
  const filtered = await (await get(a,"/staff/dashboard?queue=failed")).text();
  const work = filtered.split('id="work-items"')[1].split("</section>")[0];
  assert.match(work,/fixture-failed/);
  assert.doesNotMatch(work,/fixture-processing/);
  assert.match(filtered,/fixture-processing/);
  assert.match(filtered,/PT-101/);
  assert.match(filtered,/PT-102/);
  assert.doesNotMatch(filtered,/private-object-key|hidden-test-contact/);
  const cache = db.collection("statusTotals");
  const totals = scope=>cache.findOne({_id:scope});
  await t.test("queue totals survive filtering and refresh on invalidation and expiry",async()=>{
    const before=await totals("uploads");
    assert.equal(before.totals.failed,1);
    await dashboard(a);
    assert.deepEqual((await totals("uploads")).generation,before.generation);
    const snapshots=db.collection("uploadSnapshots");
    await snapshots.updateOne({uploadId:"fixture-failed"},{$set:{processingStatus:"processing"}});
    await invalidateTotals(db,"uploads");
    const refreshed=await dashboard(a);
    assert.match(refreshed,/Processing<b>2<\/b>/);
    assert.equal((await totals("uploads")).totals.failed,0);
    await snapshots.updateOne({uploadId:"fixture-failed"},{$set:{processingStatus:"failed"}});
    await cache.updateOne({_id:"uploads"},{$set:{expiresAt:new Date(0)}});
    await dashboard(a);
    assert.equal((await totals("uploads")).totals.failed,1);
  });
  const list=await (await get(a)).json();
  assert.equal(list.items.length,1);
  assert.equal(list.items[0].hash,undefined);
  const createdAt = new Date();
  await users.insertMany(Array.from({length:42},(_,i)=>({
    role:"receptionist",status:"disabled",revision:0,createdAt,
    name:"Test staff "+i,email:"test+"+i+"@example.invalid"
  })));
  const directory=async params=>(await get(a,"/api/v1/users?"+params)).json();
  await invalidateTotals(db,"staff");
  await dashboard(a);
  const staffGeneration=(await totals("staff")).generation;
  const seen=new Set();
  let cursor="";
  for(const size of [20,20,2]){
    const page=await directory("status=disabled"+cursor);
    assert.equal(page.items.length,size);
    assert.equal(page.counts.disabled,42);
    assert.equal(page.counts.pending,1);
    for(const item of page.items) seen.add(item.id);
    cursor=page.nextCursor?"&cursor="+encodeURIComponent(page.nextCursor):"";
  }
  assert.equal(seen.size,42);
  assert.equal(cursor,"");
  assert.equal((await directory("status=disabled&q=TEST%2B0%40")).items.length,1);
  assert.equal((await directory("status=disabled&q=STAFF%2041")).items.length,1);
  assert.equal((await directory("status=disabled&q=.*")).items.length,0);
  assert.equal((await directory("status=pending&q=staff")).items.length,0);
  assert.deepEqual((await totals("staff")).generation,staffGeneration);
  for(const invalid of ["cursor=bad","status=unknown","q="+"x".repeat(255)]){
    assert.equal((await get(a,"/api/v1/users?"+invalid)).status,400);
  }
  assert.equal(await patch(a,"approve",0,"doctor"),400);
  assert.equal(await patch(a,"approve",0,"view",false),400);
  assert.equal(await patch(a,"disable",0,null,true,first),409);
  assert.equal(await patch(a,"reject",0,null,true,target,"https://example.invalid"),403);
  assert.equal(await patch(a,"reject",0),204);
  assert.deepEqual((await directory("status=rejected")).counts,{rejected:1,disabled:42});
  assert.equal(await patch(b,"reopen",1),204);
  assert.deepEqual((await Promise.all([a,b].map(cookie=>patch(cookie,"approve",2,"admin")))).sort(),[204,409]);
  assert.deepEqual((await directory("status=active")).counts,{active:1,disabled:42});
  const devices=[await login(target,3),await login(target,3)];
  const patientApi="/api/v1/patients";
  await indexMissingPatients(db.collection("patients"));
  assert.equal((await get(devices[0],patientApi+"?q=Sample")).status,200);
  const staffHome = await dashboard(devices[0]);
  assert.match(staffHome,/Work queue/);
  assert.match(staffHome,/Capture or upload prescription/);
  assert.doesNotMatch(staffHome,/href="\/staff\/users"/);
  for(const cookie of devices){
    assert.equal((await get(cookie,"/api/v1/session")).status,200);
    assert.equal((await get(cookie)).status,403);
    assert.equal(await patch(cookie,"disable",3),403);
  }
  assert.equal(await patch(b,"change",3,"scan"),204);
  for(const cookie of devices) assert.equal((await get(cookie,"/api/v1/session")).status,401);
  const fresh=await login(target,4);
  assert.equal((await get(fresh,patientApi+"?q=Sample")).status,200);
  assert.equal(await patch(a,"disable",4),204);
  assert.equal((await get(fresh,"/api/v1/session")).status,401);
  assert.equal(await patch(b,"enable",5,"view"),204);
  const viewHome = await dashboard(await login(target,6));
  assert.match(viewHome,/Recent patients/);
  assert.doesNotMatch(viewHome,/Capture or upload prescription/);
  assert.equal((await get(fresh,"/api/v1/session")).status,401);
  const row=(await directory("status=active")).items[0];
  assert.equal(row.changedBy,"two");
  assert.equal(row.permission,"view");
  assert.equal((await users.findOne({_id:target})).accessHistory.length,6);
  await t.test("private multi-page uploads, retries, validation and role checks",async()=>{
    await checkUploads({db,origin,get,a,b,otherSession:await login(first),view:await login(target,6),revoked:fresh,port:storage.F12_TEST_PORT});
  });
  await t.test("patient search, shared numbers, detail privacy and revoked access",async()=>{
    const view=await login(target,6);
    const url=patientApi+"/PT-1042";
    for (const cookie of ["",fresh]) {
      assert.equal((await get(cookie,patientApi+"?q=Mira")).status,401);
      assert.equal((await get(cookie,url)).status,401);
    }
    const patients=db.collection("patients");
    await patients.insertMany(fixtures.map((row,i)=>({
      ...row,updatedAt:new Date(),...(i===0 ? {rawOcr:"private",revision:4} : {})
    })));
    const pending=await get(view,patientApi+"?q=Mira");
    assert.equal(pending.status,503);
    assert.equal((await pending.json()).code,"PATIENT_INDEX_PENDING");
    const setup=await promisify(execFile)(process.execPath,["scripts/index-patients.mjs"],{
      env:{...process.env,MONGODB_URI:uri}
    });
    assert.match(setup.stdout,/Indexed 16 patient records/);
    const search=async q=>(await get(view,patientApi+"?q="+encodeURIComponent(q))).json();
    for(const q of ["00000 00000","+91 (00000) 00000","0000000000"]) {
      const matches=(await search(q)).items;
      assert.deepEqual(matches.map(p=>p.patientId),["PT-1042","PT-1043","PT-1044"]);
      assert.equal(matches[2].name,null);
      assert.equal(matches[2].verificationStatus,"unverified");
    }
    assert.equal((await search("iRa")).items.length,2);
    assert.equal((await search("pt-1071")).items[0].phone,null);
    assert.equal((await search("MIRA@example.invalid")).items[0].patientId,"PT-1042");
    assert.deepEqual((await search(".*")).items,[]);
    const firstPage=await search("1111111111");
    const secondPage=await (await get(a,patientApi+"?q=1111111111&cursor="+firstPage.nextCursor)).json();
    assert.equal(firstPage.items.length,10);
    assert.equal(secondPage.nextCursor,null);
    assert.equal(new Set([...firstPage.items,...secondPage.items].map(p=>p.patientId)).size,12);
    for (const query of ["","?q=%20","?q=Mira&cursor=x","?q="+"a".repeat(255)]) {
      assert.equal((await get(a,patientApi+query)).status,400);
    }
    const detail=await get(view,url);
    assert.match(detail.headers.get("cache-control"),/no-store/);
    assert.deepEqual(await detail.json(),{patientId:"PT-1042",name:"Mira Sample",phone:"0000000000",
      email:"mira@example.invalid",verificationStatus:"verified",identityVersion:0});
    assert.equal((await get(a,patientApi+"/missing")).status,404);
    const events=await db.collection("auditEvents").find({action:{$in:["patient.search","patient.read"]}}).toArray();
    assert.ok(events.some(e=>e.action==="patient.read" && e.actor.equals(target)));
    assert.doesNotMatch(JSON.stringify(events),/Mira|00000 00000|example.invalid/);
  });
  await t.test("dashboard filters, counts and recent lists use indexes", () => checkDashboardIndexes(db));
  await t.test("patient lookups use bounded index ranges and preserve literal infix matches",async()=>{
    const patients=db.collection("patients");
    assert.equal(await indexMissingPatients(patients),1000);
    assert.equal(await indexMissingPatients(patients),0);
    const probe=await patients.find({searchKeys:null},{hint:patientSearchIndex})
      .sort({_id:1}).limit(100).explain("executionStats");
    assert.equal(probe.executionStats.totalDocsExamined,0);
    assert.equal(probe.executionStats.totalKeysExamined,0);
    for (const [query,expected] of [
      ["pt-1042",1],["MIRA@EXAMPLE.INVALID",1],["+91 00000 00000",3],
      ["ira",2],["IR",2],["ra Sam",2],["zra Sam",0],[".*",0],["missing",0]
    ]) {
      const plan=await patientPage(patients,query,null,{patientId:1}).limit(11).explain("executionStats");
      const {nReturned,totalKeysExamined,totalDocsExamined}=plan.executionStats;
      assert.equal(nReturned,expected,query);
      assert.ok(totalKeysExamined<=12 && totalDocsExamined<=8,query);
      const winner=plan.queryPlanner.winningPlan;
      const stages=JSON.stringify(winner.queryPlan ?? winner);
      assert.match(stages,/searchKeys_1__id_1/);
      assert.doesNotMatch(stages,/"stage":"(COLLSCAN|SORT)"/);
    }
    const first=await patientPage(patients,"page fixture",null,{_id:1}).limit(10).toArray();
    const next=await patientPage(patients,"page fixture",first[9]._id,{_id:1}).limit(11).explain("executionStats");
    assert.equal(next.executionStats.nReturned,2);
    assert.equal(next.executionStats.totalDocsExamined,2);
  });
  await t.test("F14 matching, correction and identity review",async()=>{
    async function staff(permission){
      const user=await add("f14"+permission,"receptionist");
      await users.updateOne({_id:user},{$set:{permission}});
      return login(user);
    }
    await checkIdentity({db,origin,get,doctor:await login(first),view:await staff("view"),
      scan:await staff("scan"),admin:await staff("admin"),revoked:fresh});
  });
  await t.test("F15 card association, entry reconciliation and clinical verification",async()=>{
    async function token(permission){
      return login((await users.findOne({name:"f14"+permission}))._id);
    }
    await checkCards({db,origin,get,doctor:await login(first),view:await token("view"),
      scan:await token("scan"),admin:await token("admin"),revoked:fresh});
  });
  await t.test("F16 patient history, original scope, pagination and role checks",async()=>{
    async function token(permission){
      return login((await users.findOne({name:"f14"+permission}))._id);
    }
    await checkHistory({db,get,doctor:await login(first),view:await token("view"),
      scan:await token("scan"),admin:await token("admin"),revoked:fresh});
  });
  await t.test("F17 session notices and actor-scoped recovery receipts",async()=>{
    const admin=await users.findOne({name:"f14admin"});
    await checkRecovery({db,get,origin,doctor:await login(first),admin:await login(admin._id),
      view:await login(target,6),revoked:fresh});
  });
  await t.test("concurrent totals refreshes share one count across clients",async()=>{
    const peer=new MongoClient(uri);
    try {
      const clients=[db,peer.db()];
      for (const scope of ["staff","uploads"]) {
        await invalidateTotals(db,scope);
        for (const state of ["missing","expired","abandoned"]) {
          if (state!=="missing") await cache.updateOne({_id:scope},{$set:{
            expiresAt:new Date(0), ...(state==="abandoned"?{leaseUntil:new Date(0)}:{})
          }});
          let calls=0;
          const results=await Promise.all(Array.from({length:16},(_,i)=>
            cachedTotals(clients[i%2],scope,async()=>{
              calls++;
              await delay(100);
              return {pending:7};
            })));
          assert.equal(calls,1,scope+" "+state);
          for (const result of results) assert.deepEqual(result,{pending:7});
        }
      }
    } finally {
      await peer.close();
    }
  });
  await t.test("failed or invalidated refreshes cannot block or replace new totals",async()=>{
    await invalidateTotals(db,"staff");
    await assert.rejects(cachedTotals(db,"staff",async()=>{throw Error("count failed");}),/count failed/);
    assert.equal(await totals("staff"),null);
    const result=await cachedTotals(db,"staff",async()=>{
      await invalidateTotals(db,"staff");
      await cachedTotals(db,"staff",async()=>({pending:2}));
      return {pending:1};
    });
    assert.deepEqual(result,{pending:2});
    assert.deepEqual((await totals("staff")).totals,{pending:2});
  });
});

async function checkDashboardIndexes(db) {
  const uploads = db.collection("uploadSnapshots");
  const patients = db.collection("patients");
  const newest = {createdAt:-1, _id:-1};
  const filters = [
    {associationStatus:"needs_identification"}, {reviewStatus:"pending"},
    {processingStatus:"processing"}, {processingStatus:"failed"},
  ];
  const indexes = await uploads.indexes();
  for (const field of new Set(filters.flatMap(Object.keys))) {
    const index = indexes.find(({key}) => Object.keys(key)[0] === field && key.createdAt===-1);
    assert.deepEqual(Object.entries(index?.key ?? {}), Object.entries({[field]:1, ...newest}));
  }
  for(const field of ["processingStatus","associationStatus","reviewStatus"]){
    assert.ok(indexes.some(({key})=>JSON.stringify(key)===JSON.stringify({storageStatus:1,[field]:1,...newest})));
  }
  const rows = Array.from({length:1000}, (_,i) => ({
    patientId:"fixture-"+i, createdAt:new Date(i), ...filters[i%50],
  }));
  await uploads.insertMany(rows);
  await patients.insertMany(rows.map(({patientId,createdAt},i) => ({
    patientId,updatedAt:createdAt,name:"Synthetic record "+i,email:"record"+i+"@example.invalid",
    phone:String(2000000000+i)
  })));

  function checkPlan(plan) {
    const winner = plan.queryPlanner.winningPlan;
    const stages = JSON.stringify(winner.queryPlan ?? winner);
    assert.ok(plan.executionStats.totalKeysExamined > 0, stages);
    assert.doesNotMatch(stages, /"stage":"(COLLSCAN|SORT)"/);
  }
  for (const filter of [{}, ...filters, {$or:filters}]) {
    checkPlan(await uploads.find(filter).sort(newest).limit(5).explain("executionStats"));
  }
  for (const filter of filters) {
    const plan = await uploads.aggregate([{$match:filter}, {$count:"total"}]).explain("executionStats");
    checkPlan(plan.stages?.[0].$cursor ?? plan);
  }
  checkPlan(await patients.find().sort({updatedAt:-1,_id:-1}).limit(5).explain("executionStats"));
  checkPlan(await patients.find({patientId:{$in:["fixture-1","fixture-2"]}}).limit(5).explain("executionStats"));
}
