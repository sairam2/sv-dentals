import assert from "node:assert/strict";

export async function checkIdentity({db,origin,get,doctor,view,scan,admin,revoked}){
  const patients=db.collection("patients");
  const uploads=db.collection("uploadSnapshots");
  const ids=["UP-ABCD000000000001","UP-ABCD000000000002","UP-ABCD000000000003"];
  const path=id=>"/api/v1/uploads/"+id+"/association";
  const patient=id=>"/api/v1/patients/"+id;
  const read=async id=>(await get(view,patient(id))).json();
  await uploads.insertMany(ids.map(uploadId=>({uploadId,createdAt:new Date(),storageStatus:"uploaded",
    processingStatus:"completed",reviewStatus:"pending",associationStatus:"needs_identification",
    history:[],results:[{raw:"synthetic original"}]})));
  const write=(cookie,url,data,site=origin)=>fetch(origin+url,{
    method:data.action==="edit"?"PATCH":"POST",headers:{origin:site,cookie,"content-type":"application/json"},
    body:JSON.stringify({confirmed:true,...data})
  });
  const create={action:"create",associationVersion:0,previousPatientId:null,name:"",phone:"",email:"test@example.invalid"};
  const link={action:"link",patientId:"PT-1042",identityVersion:0,associationVersion:0,previousPatientId:null};
  const first=path(ids[0]);
  const existing=await read(link.patientId);
  for(const token of ["",revoked]) assert.equal((await write(token,first,link)).status,401);
  assert.equal((await write(view,first,link)).status,403);
  assert.equal((await write(doctor,first,link,"https://example.invalid")).status,403);
  assert.equal((await write(scan,first,create)).status,422);
  assert.equal((await write(scan,first,{...create,name:"x".repeat(5000)})).status,413);
  assert.equal((await write(scan,first,{...link,confirmed:false})).status,400);
  assert.equal((await write(scan,first,{...link,identityVersion:9})).status,409);
  assert.equal((await write(scan,first,link)).status,200);
  assert.deepEqual(await read(link.patientId),existing);
  assert.equal((await write(scan,first,link)).status,409);
  const move={...link,previousPatientId:"PT-1042",patientId:"PT-1043",associationVersion:1};
  assert.equal((await write(admin,first,move)).status,400);
  assert.equal((await write(admin,first,{...move,confirmMove:true})).status,200);
  const moved=await uploads.findOne({uploadId:ids[0]});
  assert.equal(moved.patientId,"PT-1043");
  assert.equal(moved.history[1].previousPatientId,"PT-1042");
  assert.equal(moved.reviewStatus,"pending");
  assert.equal(moved.results[0].raw,"synthetic original");
  const before=await patients.countDocuments();
  const nameOnly={...create,name:"Synthetic Example"};
  const submissions=await Promise.all([scan,admin].map(token=>write(token,path(ids[1]),nameOnly)));
  assert.deepEqual(submissions.map(r=>r.status).sort(),[200,409]);
  assert.equal(await patients.countDocuments(),before+1);
  const {patient:created}=await submissions.find(r=>r.ok).json();
  assert.equal(created.verificationStatus,"unverified");
  assert.equal(created.phone,null);
  assert.match(created.patientId,/^PT-[A-F0-9]+$/);
  const phoneOnly=await write(scan,path(ids[2]),{...create,phone:"+91 00000 00000"});
  assert.equal(phoneOnly.status,200);
  assert.equal((await phoneOnly.json()).patient.name,null);
  const shared=async()=> (await (await get(view,"/api/v1/patients?q=0000000000")).json()).items;
  assert.equal((await shared()).length,4);
  const url=patient(created.patientId);
  const review=url+"/identity-verification";
  const verify={action:"verify",identityVersion:0};
  for(const token of [admin,scan,view]) assert.equal((await write(token,review,verify)).status,403);
  assert.equal((await write(scan,review,{...verify,action:"review"})).status,200);
  assert.equal((await read(created.patientId)).verificationStatus,"staff_reviewed");
  assert.equal((await write(doctor,review,{...verify,identityVersion:1})).status,200);
  assert.equal((await read(created.patientId)).verificationStatus,"verified");
  const edit={action:"edit",name:"",phone:"9999999999",email:"",identityVersion:2};
  assert.equal((await write(view,url,edit)).status,403);
  assert.equal((await write(admin,url,{...edit,phone:""})).status,422);
  assert.equal((await write(scan,url,edit)).status,200);
  assert.equal((await write(scan,url,edit)).status,409);
  assert.equal((await read(created.patientId)).verificationStatus,"unverified");
  const found=await (await get(view,"/api/v1/patients?q=9999999999")).json();
  assert.ok(found.items.some(row=>row.patientId===created.patientId));
  const change=await db.collection("identityHistory").findOne({action:"identity.edit"});
  assert.equal(change.previous.verificationStatus,"verified");
  assert.ok(change.previousReview.actor && change.previousReview.at);
  assert.equal((await uploads.findOne({uploadId:ids[1]})).reviewStatus,"pending");
  assert.equal(await db.collection("statusTotals").findOne({_id:"uploads"}),null);
}
