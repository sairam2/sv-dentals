// Run after npm run build. Set F09_MONGOD to a local mongod executable.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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
  const client=new MongoClient("mongodb://127.0.0.1:43871",{serverSelectionTimeoutMS:8000});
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
  const dbServer=launch(process.env.F09_MONGOD,["--port","43871","--bind_ip","127.0.0.1","--dbpath",dir]);
  await client.connect();
  assert.equal(dbServer.exitCode,null);
  const db=client.db(new URL(uri).pathname.slice(1));
  const server=launch(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","43872"],
    {...process.env,MONGODB_URI:uri,STAFF_ORIGIN:origin,STAFF_SESSION_SECRET:secret});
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
  await t.test("dashboard filters, counts and recent lists use indexes", () => checkDashboardIndexes(db));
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
    const index = indexes.find(({key}) => Object.keys(key)[0] === field);
    assert.deepEqual(Object.entries(index?.key ?? {}), Object.entries({[field]:1, ...newest}));
  }
  const rows = Array.from({length:1000}, (_,i) => ({
    patientId:"fixture-"+i, createdAt:new Date(i), ...filters[i%50],
  }));
  await uploads.insertMany(rows);
  await patients.insertMany(rows.map(({patientId,createdAt}) => ({patientId,updatedAt:createdAt})));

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
