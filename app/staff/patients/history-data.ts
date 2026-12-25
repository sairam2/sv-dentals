import {useEffect,useState} from "react";
export type Copy={uploadId:string;latest:boolean;pageCount:number;createdAt:string;processingStatus:string;
  links:{page:number;consultationId:string}[]};
export type Preview={copy:Copy;page:number};

export async function privateRead(url:string,signal:AbortSignal){
  const response=await fetch(url,{cache:"no-store",signal});
  if(signal.aborted)throw Error();
  if(response.status===401||response.status===403){
    document.querySelectorAll<HTMLDialogElement>(".history-dialog").forEach(dialog=>dialog.close());
    document.querySelectorAll<HTMLElement>(".patient-private").forEach(el=>el.hidden=true);
    location.replace(response.status===401?"/staff/expired":"/staff/denied");
  }
  if(!response.ok)throw Error();
  return response;
}

export function useHistory<T>(path:string){
  const [items,setItems]=useState<T[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [request,start]=useState({cursor:""});
  const [state,setState]=useState<"loading"|"error"|"ready">("loading");
  useEffect(()=>{
    const controller=new AbortController();
    const suffix=request.cursor?(path.includes("?")?"&":"?")+"cursor="+encodeURIComponent(request.cursor):"";
    privateRead(path+suffix,controller.signal).then(r=>r.json()).then(result=>{
      if(controller.signal.aborted)return;
      setItems(previous=>request.cursor?[...previous,...result.items]:result.items);
      setNext(result.next);
      setState("ready");
    }).catch(()=>{if(!controller.signal.aborted)setState("error");});
    return ()=>controller.abort();
  },[path,request]);
  return {items,state,next,load:()=>{
    setState("loading");start({cursor:state==="error"?request.cursor:next??""});
  }};
}
