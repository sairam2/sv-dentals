"use client";
import {useEffect} from "react";

export default function Guard({id,children}:{id:string,children:React.ReactNode}){
  useEffect(()=>{
    async function check(){
      try {
        const response=await fetch("/api/v1/session",{cache:"no-store"});
        if(response.status===401) location.replace("/staff/expired");
        else if(!response.ok || (await response.json()).id!==id) location.reload();
      } catch {location.reload();}
    }
    const timer=setInterval(check,60000);
    window.addEventListener("pageshow",check);
    window.addEventListener("focus",check);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener("pageshow",check);
      window.removeEventListener("focus",check);
    };
  },[id]);
  return children;
}
