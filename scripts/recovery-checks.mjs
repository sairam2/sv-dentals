import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";

export async function checkRecovery({db,get,doctor,admin,view,revoked,origin}){
  const changed=await get(revoked,"/api/v1/session");
  assert.equal(changed.status,401);
  assert.equal(changed.headers.get("X-Session-State"),"changed");
  assert.equal(await changed.json(),null);
  const signedOut=await get("","/api/v1/session");
  assert.equal(signedOut.status,401);
  assert.equal(signedOut.headers.get("X-Session-State"),null);
  const screen=async(cookie,path)=>(await get(cookie,path)).text();
  assert.match(await screen(revoked,"/staff/expired"),/Your access has changed/);
  assert.match(await screen("","/staff/expired"),/Your session has expired/);
  assert.match(await screen(view,"/staff/upload-required"),/Upload permission required/);
  assert.match(await screen(view,"/staff/denied"),/Back to dashboard/);
  for(const path of ["/staff/uploads/new","/staff/users","/staff/denied","/staff/expired"]){
    assert.doesNotMatch(await screen(revoked,path),/Mira Sample|Recent patients|Active staff|View uploads/);
  }
  const status=(cookie,id)=>fetch(origin+"/api/v1/save-status",{headers:{cookie,"X-Save-ID":id}});
  const edit=(id,path,body,method="POST")=>fetch(origin+path,{method,headers:{
    cookie:doctor,origin,"Content-Type":"application/json","X-Save-ID":id
  },body:JSON.stringify({...body,confirmed:true})});
  const key=randomUUID();
  assert.equal((await status(view,key)).status,403);
  assert.equal((await status(revoked,key)).status,401);
  assert.equal((await status(doctor,"bad")).status,400);
  assert.deepEqual(await (await status(doctor,key)).json(),{saved:false});
  const person="/api/v1/patients/PT-1044";
  const patient=await (await get(doctor,person)).json();
  const values={action:"edit",name:"Synthetic Recovery",phone:patient.phone,email:"",identityVersion:patient.identityVersion};
  assert.equal((await edit(key,person,values,"PATCH")).status,200);
  const own=await status(doctor,key);
  assert.match(own.headers.get("cache-control"),/no-store/);
  assert.deepEqual(await own.json(),{saved:true});
  assert.deepEqual(await (await status(admin,key)).json(),{saved:false});
  const rejected=randomUUID();
  assert.equal((await edit(rejected,person,values,"PATCH")).status,409);
  assert.deepEqual(await (await status(doctor,rejected)).json(),{saved:false});
  const path="/api/v1/uploads/UP-F150000000000000/card";
  const card=await (await get(doctor,path)).json();
  const visit=card.visits[0];
  const change={action:"correct",cardId:card.cardId,revision:card.revision,
    associationVersion:card.associationVersion,cardRevision:card.cardRevision,patientId:card.patient.patientId,
    identityVersion:card.patient.identityVersion,consultationId:visit.consultationId,visitRevision:visit.revision,
    fields:visit.fields.map(f=>f.name==="Notes"?{...f,value:"Synthetic correction",unreadable:false}:f)};
  const receipt=randomUUID();
  assert.equal((await edit(receipt,path,change)).status,200);
  assert.deepEqual(await (await status(doctor,receipt)).json(),{saved:true});
  assert.equal((await edit(receipt,path,change)).status,409);
  assert.equal(await db.collection("auditEvents").countDocuments({saveId:receipt}),1);
}
