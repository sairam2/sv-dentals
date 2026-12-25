import {createServer} from "node:http";
import {once} from "node:events";
import {createHash,randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import sharp from "sharp";
import {setTimeout as delay} from "node:timers/promises";
import {checkOcr} from "./ocr-checks.mjs";

export async function fakeStorage(t){
  const objects=new Map();
  const server=createServer(async(req,res)=>{
    const path=req.url.split("?")[0];
    const object=objects.get(path);
    if(req.method==="PUT"){
      if(req.headers["if-none-match"]!=="*" || object) return res.writeHead(412).end();
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      objects.set(path,{type:req.headers["content-type"],bytes:Buffer.concat(chunks)});
      return res.writeHead(200).end();
    }
    if(!object) return res.writeHead(404).end();
    res.writeHead(200,{"content-type":object.type,"content-length":object.bytes.length});
    res.end(object.bytes);
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  return {F12_TEST_PORT:String(server.address().port),R2_ACCOUNT_ID:"0".repeat(32),
    R2_BUCKET_NAME:"synthetic",R2_ACCESS_KEY_ID:"example",R2_SECRET_ACCESS_KEY:"synthetic"};
}

export async function checkUploads({db,origin,get,a,b,otherSession,view,revoked,port}){
  const root="/api/v1/uploads";
  const key=randomUUID();
  const image=sharp({create:{width:32,height:32,channels:3,background:"white"}});
  const files=await Promise.all(["png","jpeg","webp"].map(type=>image.clone().toFormat(type).toBuffer()));
  function describe(file,type){
    return {type:"image/"+type,size:file.length,sha256:createHash("sha256").update(file).digest("hex")};
  }
  const pages=files.map((file,i)=>describe(file,["png","jpeg","webp"][i]));
  const post=(cookie,body={pages},path=root,id=key,site=origin)=>fetch(origin+path,{
    method:"POST",headers:{cookie,origin:site,"content-type":"application/json","idempotency-key":id},
    body:JSON.stringify(body)
  });
  const stream=(path,parts)=>fetch(origin+path,{
    method:"POST",headers:{cookie:a,origin,"content-type":"application/json","idempotency-key":key},
    body:(async function*(){for(const chunk of parts) yield chunk;})(),duplex:"half"
  });
  const put=async(url,file,type)=>{
    const target=new URL(url);
    assert.equal(target.hostname,"0".repeat(32)+".r2.cloudflarestorage.com");
    assert.equal(target.searchParams.get("X-Amz-SignedHeaders"),"content-length;content-type;host;if-none-match");
    assert.equal(target.searchParams.get("X-Amz-Expires"),"180");
    return fetch("http://127.0.0.1:"+port+target.pathname,{method:"PUT",body:file,
      headers:{"Content-Type":type,"If-None-Match":"*"}});
  };
  for(const auth of ["",revoked]){
    assert.equal((await get(auth,root)).status,401);
    assert.equal((await post(auth)).status,401);
  }
  assert.equal((await post(view)).status,403);
  assert.equal((await post(a,{pages},root,key,"https://example.invalid")).status,403);
  for(const invalid of [[],Array(6).fill(pages[0]),[{...pages[0],size:10000001}],[{...pages[0],type:"application/pdf"}]]){
    assert.equal((await post(a,{pages:invalid})).status,400);
  }
  const manifest=Buffer.from(JSON.stringify({pages,note:"é"}));
  const boundary=Buffer.concat([manifest,Buffer.alloc(4096-manifest.length,32)]);
  assert.equal((await stream(root,[boundary," "])).status,413);
  assert.equal((await post(a,{pages,note:"é".repeat(2048)})).status,413);
  assert.equal((await stream(root,["{"])).status,400);
  assert.equal(await db.collection("uploadTransfers").countDocuments(),0);
  const split=manifest.indexOf(0xc3)+1;
  const [one,two]=await Promise.all([stream(root,[boundary.subarray(0,split),boundary.subarray(split)]),post(a)]);
  assert.equal(one.status,200);
  assert.equal(two.status,200);
  let state=await one.json();
  assert.equal((await two.json()).uploadId,state.uploadId);
  const path=root+"/"+state.uploadId;
  assert.equal((await stream(path,['{"page":0}',Buffer.alloc(4096,32)])).status,413);
  assert.equal((await post(a,{pages:pages.slice(1)})).status,409);
  assert.equal((await post(b,{page:0},path)).status,404);
  assert.equal((await get(view,path)).status,404);
  assert.equal((await post(view,{page:0},path)).status,403);
  for(let page=0;page<files.length;page++){
    assert.equal(state.page,page);
    assert.equal((await put(state.url,files[page],pages[page].type)).status,200);
    assert.equal((await put(state.url,files[page],pages[page].type)).status,412);
    if(page===files.length-1) break;
    const confirmed=await post(a,{page},path);
    assert.equal(confirmed.status,200);
    state=await confirmed.json();
    assert.equal((await get(a,path)).status,200);
    assert.equal((await (await get(view,root)).json()).items.length,0);
    state=await (await post(a)).json();
    assert.equal(state.page,page+1);
  }
  const confirmations=await Promise.all([post(a,{page:2},path),post(a,{page:2},path)]);
  assert.deepEqual(confirmations.map(r=>r.status).sort(),[200,201]);
  for(let i=0;i<60;i++){
    if((await (await get(view,path)).json()).processingStatus==="completed") break;
    await delay(100);
  }
  const receipt=await (await get(view,path)).json();
  assert.equal(receipt.processingStatus,"completed");
  assert.equal(receipt.pageCount,3);
  assert.equal(receipt.storageStatus,"uploaded");
  assert.equal(receipt.uploadedBy,"one");
  assert.deepEqual(await (await post(a)).json(),receipt);
  const listing=await (await get(view,root)).json();
  assert.deepEqual(listing.items,[receipt]);
  assert.doesNotMatch(JSON.stringify(listing),/sha256|originals|requestKey|bucket|Signature/);
  const snapshots=db.collection("uploadSnapshots");
  assert.equal(await snapshots.countDocuments({uploadId:receipt.uploadId}),1);
  const saved=await snapshots.findOne({uploadId:receipt.uploadId});
  assert.deepEqual(saved.history.map(h=>h.action),["upload.created","ocr.started","ocr.completed"]);
  assert.equal(saved.history[0].action,"upload.created");
  assert.deepEqual(saved.pages.map(p=>p.sha256),pages.map(p=>p.sha256));
  assert.equal(await db.collection("statusTotals").findOne({_id:"uploads"}),null);
  const bad=Buffer.from("not an image");
  const token=randomUUID();
  const draft=await (await post(a,{pages:[describe(bad,"png")]},root,token)).json();
  await put(draft.url,bad,"image/png");
  assert.equal((await post(a,{page:0},root+"/"+draft.uploadId,token)).status,422);
  assert.equal(await snapshots.countDocuments({uploadId:draft.uploadId}),0);

  // Two distinct reservations so far, despite retries and the concurrent start.
  const limits=db.collection("staffLimits");
  const scope={_id:"upload:"+saved.actor.toHexString()};
  assert.equal((await limits.findOne(scope)).entries.length,2);
  const attempts=await Promise.all(Array.from({length:22},async(_,i)=>{
    const id=randomUUID();
    const response=await post(i%2?a:otherSession,{pages},root,id);
    return {id,status:response.status,wait:Number(response.headers.get("Retry-After")),body:await response.json()};
  }));
  const allowed=attempts.filter(r=>r.status===200);
  const blocked=attempts.filter(r=>r.status===429);
  assert.equal(allowed.length,18);
  assert.equal(blocked.length,4);
  for(const result of blocked){
    assert.ok(result.wait>0 && result.wait<=600);
    assert.deepEqual(result.body,{code:"UPLOAD_RATE_LIMITED"});
  }
  assert.equal(await db.collection("uploadTransfers").countDocuments({actor:saved.actor}),20);
  const retry=await (await post(otherSession,{pages},root,allowed[0].id)).json();
  assert.equal(retry.uploadId,allowed[0].body.uploadId);
  assert.equal((await post(a,{pages:pages.slice(1)},root,allowed[0].id)).status,409);
  assert.equal((await put(retry.url,files[0],pages[0].type)).status,200);
  assert.equal((await post(a,{page:0},root+"/"+retry.uploadId,allowed[0].id)).status,200);
  assert.deepEqual(await (await post(otherSession)).json(),receipt);
  assert.equal((await post(b,{pages},root,blocked[0].id)).status,200);
  assert.equal((await limits.findOne(scope)).entries.length,20);
  // Age one slot without waiting for TTL cleanup. Old receipts still replay for free.
  await limits.updateOne(scope,{$set:{"entries.0.at":new Date(0)}});
  assert.equal((await post(a,{pages},root,blocked[0].id)).status,200);
  assert.deepEqual(await (await post(a)).json(),receipt);
  assert.equal((await post(a,{pages},root,blocked[1].id)).status,429);

  // Equal timestamps exercise the _id tie-breaker across queue pages.
  const createdAt=new Date();
  await snapshots.insertMany(Array.from({length:42},(_,i)=>({
    createdAt,uploadId:"queue-test-"+i,pageCount:1,uploadedBy:"Synthetic",storageStatus:"uploaded"
  })));
  const seen=new Set();
  let cursor="";
  for(const size of [20,20,3]){
    const list=await (await get(view,root+cursor)).json();
    assert.equal(list.items.length,size);
    for(const row of list.items) seen.add(row.uploadId);
    cursor=list.nextCursor?"?cursor="+encodeURIComponent(list.nextCursor):"";
  }
  assert.equal(cursor,"");
  assert.equal(seen.size,43);
  await checkOcr({db,get,view,revoked,a,origin,path,saved,files});
}
