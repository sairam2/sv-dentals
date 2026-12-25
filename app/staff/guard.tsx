"use client";
import {sessionMonitor} from "./recovery-controls";
import {useLayoutEffect,useRef,useState} from "react";
import {denied,endAccess} from "./access-loss";

export default function Guard({id,draftExpiry,children}:{id:string;draftExpiry:number;children:React.ReactNode}){
  const [state,setState]=useState<"ready"|"failed"|"checking"|"ended">("ready");
  const retry=useRef<()=>void>(()=>{});
  useLayoutEffect(()=>{
    const monitor=sessionMonitor(window,async signal=>{
      if(Date.now()>=draftExpiry)return endAccess("/staff/expired");
      const response=await fetch("/api/v1/session",{cache:"no-store",
        signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
      if(signal.aborted || denied(response))return;
      if(!response.ok)throw Error();
      const active=await response.json();
      if(signal.aborted)return;
      if(active?.id!==id || active.expiresAt!==draftExpiry)return endAccess("/staff/changed");
    },next=>{
      if(next==="failed"){
        document.querySelectorAll<HTMLDialogElement>(".staff dialog[open]").forEach(d=>d.close());
        window.dispatchEvent(new Event("staff-access-paused"));
      }
      setState(next);
    });
    retry.current=monitor.check;
    const clear=()=>{monitor.stop();setState("ended");};
    const timeout=setTimeout(()=>endAccess("/staff/expired"),Math.max(0,draftExpiry-Date.now()));
    window.addEventListener("staff-access-ended",clear);
    return ()=>{
      monitor.stop();
      clearTimeout(timeout);
      window.removeEventListener("staff-access-ended",clear);
    };
  },[id,draftExpiry]);
  if(state==="ended")return null;
  return <>
    <div className="private-surface" hidden={state!=="ready"} inert={state!=="ready"}>{children}</div>
    {state!=="ready" && <section className="recovery" role="status">
      <h1>{state==="checking"?"Checking access…":"Unable to verify access"}</h1>
      {state==="checking"?<div className="access-skeleton"/>:<>
        <p>Your private workspace is hidden. Check your connection and try again.</p>
        <button autoFocus onClick={()=>retry.current()}>Retry</button>
      </>}
    </section>}
  </>;
}
