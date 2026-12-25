import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,createHash,scryptSync} from 'node:crypto';
import {MongoClient,ObjectId} from 'mongodb';
import {SignJWT} from 'jose';
import {parsePage} from './app/staff/ocr/parse.mjs';
import {patientSearchFields} from './app/staff/patient-search.mjs';
import fixtures from './scripts/fixtures/f11-patients.json' with {type:'json'};
const dir=await mkdtemp(join(tmpdir(),'sv-f17-browser-'));
const control=join(dir,'control.json'),events=join(dir,'events.jsonl');
await writeFile(control,'{}');
const children=[];const servers=[];const secret=randomBytes(32).toString('hex');
const uri='mongodb://127.0.0.1:43881/qa_f17_browser?directConnection=true';
const mongo=spawn(process.env.F09_MONGOD,['--port','43881','--bind_ip','127.0.0.1','--dbpath',dir,'--replSet','f17QA'],{stdio:'ignore'});children.push(mongo);
const client=new MongoClient(uri,{serverSelectionTimeoutMS:10000});await client.connect();
await client.db('admin').command({replSetInitiate:{_id:'f17QA',members:[{_id:0,host:'127.0.0.1:43881'}]}});
while(!(await client.db('admin').command({hello:1})).isWritablePrimary)await new Promise(r=>setTimeout(r,100));
const db=client.db(),actors={};const password='SyntheticQA@123456';const salt=randomBytes(16).toString('hex');
const hash=salt+'.'+scryptSync(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024}).toString('hex');
for(const role of ['doctor','admin','scan','view'])actors[role]=(await db.collection('users').insertOne({name:'Synthetic '+role,email:role+'@example.invalid',hash,role:role==='doctor'?'doctor':'receptionist',permission:role==='doctor'?undefined:role,status:'active',revision:0,createdAt:new Date()})).insertedId;
await db.collection('patients').insertMany(fixtures.map(p=>({...p,...patientSearchFields(p),identityVersion:0,updatedAt:new Date()})));
const bytes=await readFile('./scripts/fixtures/vision-synthetic-card.png');
const objects=new Map([['/synthetic/originals/qa-f17-a',{bytes,type:'image/png'}],['/synthetic/originals/qa-f17-b',{bytes,type:'image/png'}]]);
const storage=http.createServer(async(req,res)=>{const path=req.url.split('?')[0];if(req.method==='PUT'){if(objects.has(path))return res.writeHead(412).end();let parts=[];for await(const b of req)parts.push(b);objects.set(path,{bytes:Buffer.concat(parts),type:req.headers['content-type']});return res.writeHead(200).end();}const o=objects.get(path);if(!o)return res.writeHead(404).end();res.writeHead(200,{'content-type':o.type,'content-length':o.bytes.length});res.end(o.bytes);});storage.listen(0,'127.0.0.1');await once(storage,'listening');servers.push(storage);
const page=n=>({key:'originals/qa-f17-'+n,type:'image/png',size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
const cardA='C-'+new ObjectId().toHexString().toUpperCase(),cardB='C-'+new ObjectId().toHexString().toUpperCase(),cardEmpty='C-'+new ObjectId().toHexString().toUpperCase();
await db.collection('prescriptionCards').insertMany([cardA,cardB,cardEmpty].map(cardId=>({cardId,patientId:'PT-1042',revision:1,createdAt:new Date()})));
const names=['Date','Observations','Diagnosis','Notes','Medicine','Dose','Frequency','Duration'];
const visits=[];for(let i=0;i<14;i++){const date=i===2?null:i<2?'01 Dec 2026':i===3?'2 Jan 2027':'31 Dec 2026';visits.push({consultationId:'CON-'+new ObjectId().toHexString().toUpperCase(),patientId:'PT-1042',cardId:cardA,date,revision:1,status:'verified',fields:names.map((name,j)=>({name,value:j===0?date:j===1?'Synthetic observation '+i:null,unreadable:j===5})),review:{status:'verified',actor:actors.doctor,name:'Synthetic doctor',at:new Date(),unresolved:['Dose']}});}
await db.collection('consultations').insertMany(visits);
const raw='Patient name: Mira Sample\nMobile: 00000 00000\nDate: 01 Dec 2026\nObservations: Synthetic observation\nDose: ?';
const results=[raw,'Patient name: Mira Sample\nDate: ?\nNotes: Synthetic undated entry'].map(raw=>({raw,structured:parsePage(raw)}));
const uploads=[];for(let i=0;i<15;i++)uploads.push({uploadId:'UP-F1700000000000'+i.toString(16).toUpperCase().padStart(2,'0'),patientId:i===3||i===4?undefined:'PT-1042',cardId:i===3||i===4?undefined:i===2?cardB:cardA,associationVersion:0,clinicalVersion:1,pageCount:i===0?2:1,pages:i===0?[page('a'),page('b')]:[page('a')],bucket:'synthetic',results:i===0?results:results.slice(0,1),storageStatus:'uploaded',processingStatus:i===4?'uploaded':'completed',reviewStatus:i===3||i===4?'pending':'verified',associationStatus:i===3||i===4?'needs_identification':'linked',attempts:0,createdAt:new Date(Date.now()-i*60000),uploadedBy:'Synthetic doctor',actor:actors.doctor,entryLinks:i===3||i===4?[]:i===0?[{page:1,entry:1,action:'link',consultationId:visits[0].consultationId},{page:2,entry:1,action:'link',consultationId:visits[2].consultationId}]:[{page:1,entry:1,action:'link',consultationId:visits[i===1?0:1].consultationId}],history:[]});
await db.collection('uploadSnapshots').insertMany(uploads);
const app=spawn(process.execPath,['--import','./scripts/fixtures/r2-test-transport.mjs','node_modules/next/dist/bin/next','start','-p','3005'],{stdio:'ignore',env:{...process.env,MONGODB_URI:uri,STAFF_ORIGIN:'http://localhost:3005',STAFF_SESSION_SECRET:secret,R2_ACCOUNT_ID:'0'.repeat(32),R2_BUCKET_NAME:'synthetic',R2_ACCESS_KEY_ID:'example',R2_SECRET_ACCESS_KEY:'synthetic',F12_TEST_PORT:String(storage.address().port),OCR_ENABLED:'false',GOOGLE_APPLICATION_CREDENTIALS:join(dir,'no-live-credentials')}});children.push(app);
const counters={};const consumed=new Set();
async function config(){try{return JSON.parse(await readFile(control,'utf8'));}catch{return {};}}
async function log(event){await writeFile(events,JSON.stringify(event)+'\n',{flag:'a'});}
for(const [i,role] of ['doctor','admin','scan','view'].entries()){
 const port=3006+i,cookie='qa_f17_'+port,targets=new Map();let sequence=0;
 const proxy=http.createServer(async(req,res)=>{try{
  const c=await config(),path=req.url;const key=role+' '+req.method+' '+path.split('?')[0];counters[key]=(counters[key]??0)+1;
  if(path==='/_qa/short-session'){const jti=randomBytes(32).toString('hex'),expiry=Date.now()+20000;const u=await db.collection('users').findOne({_id:actors[role]});await db.collection('sessions').insertOne({userId:u._id,revision:u.revision,token:createHash('sha256').update(jti).digest('hex'),expiresAt:new Date(expiry)});const token=await new SignJWT({}).setSubject(String(u._id)).setProtectedHeader({alg:'HS256'}).setIssuer('clinic').setAudience('staff').setJti(jti).setExpirationTime(Math.floor(expiry/1000)).sign(new TextEncoder().encode(secret));res.writeHead(302,{'set-cookie':cookie+'='+token+'; HttpOnly; SameSite=Lax; Path=/','location':'/staff/dashboard'});return res.end();}
  if(path.startsWith('/_qa-storage/')){if(c.storageFail)return res.writeHead(503).end();const target=targets.get(path);if(!target)return res.writeHead(404).end();let b=[];for await(const part of req)b.push(part);const r=await fetch(target,{method:'PUT',headers:{'content-type':req.headers['content-type'],'if-none-match':'*'},body:Buffer.concat(b)});res.writeHead(r.status);return res.end();}
  const applies=!c.role||c.role===role;const once=(name)=>!consumed.has(c.id+name)&&(consumed.add(c.id+name),true);
  if(applies&&path==='/api/v1/session'&&c.sessionFail)return res.writeHead(503,{'content-type':'application/json'}).end('null');
  if(applies&&/original[=?]|\/original\?/.test(path)&&c.imageFail)return res.writeHead(c.imageFail,{'content-type':'application/json'}).end('null');
  if(applies&&path==='/api/v1/save-status'&&c.saveStatusFail&&(!c.statusOnce||once('status')))return res.writeHead(503,{'content-type':'application/json'}).end('null');
  if(applies&&path==='/api/v1/uploads'&&req.method==='POST'&&c.reserve429&&once('429'))return res.writeHead(429,{'content-type':'application/json','retry-after':String(c.reserve429)}).end('{}');
  const write=applies&&['PATCH','POST'].includes(req.method)&&c.writePath&&path.includes(c.writePath)&&once('write');
  if(write&&c.writeMode==='before')return res.writeHead(503,{'content-type':'application/json'}).end('null');
  const headers={...req.headers,host:'localhost:3005',origin:'http://localhost:3005'};delete headers['content-length'];delete headers['accept-encoding'];
  const own=(req.headers.cookie??'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='));headers.cookie=own?'clinic_session='+own.slice(cookie.length+1):'';
  let parts=[];for await(const part of req)parts.push(part);
  const r=await fetch('http://localhost:3005'+path,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(parts),redirect:'manual'});
  await log({role,method:req.method,path:path.split('?')[0],status:r.status,saveId:req.headers['x-save-id']??null});
  if(write&&c.writeMode==='after')return res.writeHead(503,{'content-type':'application/json'}).end('null');
  if(applies&&c.confirmDrop&&/^\/api\/v1\/uploads\/UP-[A-F0-9]+$/.test(path)&&req.method==='POST'&&r.ok&&once('confirm'))return res.writeHead(503,{'content-type':'application/json'}).end('null');
  const rh=Object.fromEntries(r.headers);delete rh['content-length'];delete rh['content-encoding'];delete rh['set-cookie'];const cookies=r.headers.getSetCookie();if(cookies.length)rh['set-cookie']=cookies.map(s=>s.replace(/^clinic_session=/,cookie+'='));
  let body=Buffer.from(await r.arrayBuffer());if(rh['content-type']?.includes('application/json')){const data=JSON.parse(body.toString());if(data?.url?.includes('.r2.cloudflarestorage.com')){const key='/_qa-storage/'+(++sequence);const url=new URL(data.url);targets.set(key,'http://127.0.0.1:'+storage.address().port+url.pathname);data.url='http://localhost:'+port+key;body=Buffer.from(JSON.stringify(data));}}
  res.writeHead(r.status,rh);res.end(body);
 }catch{if(!res.headersSent)res.writeHead(502);res.end();}});
 proxy.listen(port);await once(proxy,'listening');servers.push(proxy);
}
console.log(JSON.stringify({control,events,uri,cardA,cardB,cardEmpty,uploads:uploads.slice(0,5).map(x=>x.uploadId),roles:['doctor','admin','scan','view'].map((role,i)=>({role,origin:'http://localhost:'+(3006+i),email:role+'@example.invalid'})),password}));
let ending=false;async function stop(){if(ending)return;ending=true;for(const s of servers)s.close();await client.close();for(const child of children.reverse()){child.kill();}await new Promise(r=>setTimeout(r,500));try{await rm(dir,{recursive:true,force:true,maxRetries:5})}catch{}process.exit();}process.on('SIGINT',stop);process.on('SIGTERM',stop);
