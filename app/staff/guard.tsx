"use client";
import {useEffect} from "react";

export default function Guard({id,draftExpiry,children}:{id:string,draftExpiry?:number,children:React.ReactNode}){
  useEffect(()=>{
    function expire(){
      document.querySelectorAll<HTMLDialogElement>(".upload-dialog,.history-dialog").forEach(dialog=>dialog.close());
      document.querySelectorAll<HTMLElement>(".upload-screen,.patient-private").forEach(node=>node.hidden=true);
      location.replace("/staff/expired");
    }
    async function check(){
      if(draftExpiry && Date.now()>=draftExpiry) return expire();
      try {
        const response=await fetch("/api/v1/session",{cache:"no-store"});
        if(response.status===401) expire();
        else if(response.status===403 || (response.ok && (await response.json())?.id!==id)) expire();
        else if(!response.ok && !draftExpiry) location.reload();
      } catch {if(!draftExpiry) location.reload();}
    }
    const timeout=draftExpiry ? setTimeout(expire,Math.max(0,draftExpiry-Date.now())) : undefined;
    const timer=setInterval(check,60000);
    window.addEventListener("pageshow",check);
    window.addEventListener("focus",check);
    window.addEventListener("online",check);
    return ()=>{
      clearInterval(timer);
      clearTimeout(timeout);
      window.removeEventListener("online",check);
      window.removeEventListener("pageshow",check);
      window.removeEventListener("focus",check);
    };
  },[id,draftExpiry]);
  return children;
}
