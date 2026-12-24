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
import { digest } from "../app/staff/store.mjs";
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
  const list=await (await get(a)).json();
  assert.equal(list.items.length,1);
  assert.equal(list.items[0].hash,undefined);
  const createdAt = new Date();
  await users.insertMany(Array.from({length:42},(_,i)=>({
    role:"receptionist",status:"disabled",revision:0,createdAt,
    name:"Test staff "+i,email:"test+"+i+"@example.invalid"
  })));
  const directory=async params=>(await get(a,"/api/v1/users?"+params)).json();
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
  for(const invalid of ["cursor=bad","status=unknown","q="+"x".repeat(255)]){
    assert.equal((await get(a,"/api/v1/users?"+invalid)).status,400);
  }
  assert.equal(await patch(a,"approve",0,"doctor"),400);
  assert.equal(await patch(a,"approve",0,"view",false),400);
  assert.equal(await patch(a,"disable",0,null,true,first),409);
  assert.equal(await patch(a,"reject",0,null,true,target,"https://example.invalid"),403);
  assert.equal(await patch(a,"reject",0),204);
  assert.equal(await patch(b,"reopen",1),204);
  assert.deepEqual((await Promise.all([a,b].map(cookie=>patch(cookie,"approve",2,"admin")))).sort(),[204,409]);
  const devices=[await login(target,3),await login(target,3)];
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
  assert.equal((await get(fresh,"/api/v1/session")).status,401);
  const row=(await directory("status=active")).items[0];
  assert.equal(row.changedBy,"two");
  assert.equal(row.permission,"view");
  assert.equal((await users.findOne({_id:target})).accessHistory.length,6);
});
