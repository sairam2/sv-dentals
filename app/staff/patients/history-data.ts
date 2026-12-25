import {denied} from "../access-loss";
import {useEffect,useState} from "react";
export type Copy={uploadId:string;latest:boolean;pageCount:number;createdAt:string;processingStatus:string;
  links:{page:number;consultationId:string}[]};
export type Preview={copy:Copy;page:number};

export async function privateRead(url:string,signal:AbortSignal){
  const response=await fetch(url,{cache:"no-store",signal});
  if(signal.aborted)throw Error();
  if(denied(response)){
    throw Error("access");
  }
  if(!response.ok)throw Error(response.status===404?"unavailable":"temporary");
  return response;
}

export function useHistory<T>(path:string){
  const [items,setItems]=useState<T[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [request,start]=useState({cursor:""});
  const [state,setState]=useState<"loading"|"error"|"unavailable"|"ready">("loading");
  useEffect(()=>{
    const controller=new AbortController();
    const suffix=request.cursor?(path.includes("?")?"&":"?")+"cursor="+encodeURIComponent(request.cursor):"";
    privateRead(path+suffix,controller.signal).then(r=>r.json()).then(result=>{
      if(controller.signal.aborted)return;
      setItems(previous=>request.cursor?[...previous,...result.items]:result.items);
      setNext(result.next);
      setState("ready");
    }).catch(e=>{if(!controller.signal.aborted)setState(e.message==="unavailable"?"unavailable":"error");});
    return ()=>controller.abort();
  },[path,request]);
  return {items,state,next,load:()=>{
    setState("loading");start({cursor:state==="error"?request.cursor:next??""});
  }};
}
