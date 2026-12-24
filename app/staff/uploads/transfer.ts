import type {Receipt, Transfer} from "./shared";

type Reply=Receipt|Transfer;
export type Progress={step:string;saved:number[];uploadId?:string};
export class UploadError extends Error {
  constructor(message:string,readonly replacePage=false){super(message);}
}

async function api(path:string,signal:AbortSignal,key?:string,body?:unknown):Promise<Reply>{
  const response=await fetch("/api/v1/uploads"+path,{
    method:key?"POST":"GET",cache:"no-store",
    headers:key?{"Content-Type":"application/json","Idempotency-Key":key}:{},
    body:key?JSON.stringify(body):undefined,
    signal:AbortSignal.any([signal,AbortSignal.timeout(45_000)])
  });
  if(response.status===401 || response.status===403){
    location.replace(response.status===401?"/staff/expired":"/staff/denied");
    throw new UploadError("Access expired.");
  }
  const data=await response.json();
  if(response.ok) return data;
  if(response.status===429){
    const minutes=Math.max(1,Math.ceil(Number(response.headers.get("Retry-After"))/60));
    throw new UploadError("Upload limit reached. Keep this tab open and retry in "+minutes+(minutes===1?" minute.":" minutes."));
  }
  if(data?.code==="R2_NOT_CONFIGURED") throw new UploadError("Private storage is not configured. Contact your administrator.");
  if(response.status===422) throw new UploadError("This image could not be verified. Replace the page and try again.",true);
  if(response.status===409) throw new UploadError("This submission has changed. Check the upload queue before starting again.");
  throw Error();
}

async function describe(file:File){
  const hash=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
  return {type:file.type,size:file.size,sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("")};
}

export async function transfer(files:File[],key:string,signal:AbortSignal,update:(state:Progress)=>void){
  const pages=[];
  for(const file of files) pages.push(await describe(file));
  let state=await api("",signal,key,{pages});
  while(state.storageStatus==="pending"){
    const {saved,uploadId,url,page}=state;
    if(!url || page===undefined || !files[page]) throw Error();
    const file=files[page];
    update({step:"Uploading page "+(page+1),saved,uploadId});
    const path="/"+uploadId;
    try {
      const response=await fetch(url,{
        method:"PUT",body:file,credentials:"omit",referrerPolicy:"no-referrer",
        headers:{"Content-Type":file.type,"If-None-Match":"*"},
        signal:AbortSignal.any([signal,AbortSignal.timeout(90_000)])
      });
      // A prior PUT may already have succeeded. Never overwrite it.
      if(!response.ok && response.status!==412) throw Error();
      update({step:"Confirming storage",saved,uploadId});
      state=await api(path,signal,key,{page});
    } catch(error){
      if(signal.aborted || error instanceof UploadError) throw error;
      update({step:"Checking upload status",saved,uploadId});
      const latest=await api(path,signal);
      if(latest.storageStatus==="uploaded") return latest;
      update({step:"Checking upload status",saved:latest.saved,uploadId});
      throw error;
    }
  }
  return state;
}
