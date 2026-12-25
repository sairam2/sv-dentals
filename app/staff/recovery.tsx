"use client";
import {useEffect,useRef,useState} from "react";
import {protectHistory,saveAttempt} from "./recovery-controls";
import {denied,warnDraft} from "./access-loss";

export function useDraftExit(dirty:boolean,busy:boolean){
  const dialog=useRef<HTMLDialogElement>(null);
  const action=useRef<()=>void>(()=>{});
  const bypass=useRef(false);
  function leave(next:()=>void){
    if(busy)return;
    if(!dirty){next();return;}
    action.current=next;
    dialog.current?.showModal();
  }
  useEffect(()=>{
    if(!dirty)return;
    function intercept(e:MouseEvent){
      const link=e.target instanceof Element?e.target.closest("a[href]"):null;
      if(!link || !link.closest(".staff") || link.getAttribute("href")?.startsWith("#") ||
        e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||bypass.current)return;
      e.preventDefault();e.stopPropagation();
      if(busy)return;
      action.current=()=>{
        bypass.current=true;
        try{(link as HTMLElement).click();}finally{bypass.current=false;}
      };
      dialog.current?.showModal();
    }
    const release=protectHistory(window,discard=>{
      const modal=dialog.current;
      if(busy || !modal || modal.open || modal.closest("[inert]"))return;
      action.current=discard;
      modal.showModal();
    });
    document.addEventListener("click",intercept,true);
    window.addEventListener("beforeunload",warnDraft);
    return ()=>{
      release();
      document.removeEventListener("click",intercept,true);
      window.removeEventListener("beforeunload",warnDraft);
    };
  },[dirty,busy]);
  const prompt=<dialog ref={dialog} className="upload-dialog" aria-labelledby="leave-heading">
    <h2 id="leave-heading">Leave without saving?</h2>
    <p>Unsaved changes in this tab will be lost.</p>
    <div className="upload-actions">
      <button autoFocus onClick={()=>dialog.current?.close()}>Stay</button>
      <button className="secondary" onClick={()=>{dialog.current?.close();action.current();}}>Discard changes</button>
    </div>
  </dialog>;
  return {leave,prompt};
}

export function useSave(report:(error:string)=>void){
  const [phase,setPhase]=useState("");
  const continuation=useRef<()=>void>(()=>{});
  const locked=useRef(false);
  function submit(write:(id:string)=>Promise<void>,recover:()=>Promise<void>){
    const id=crypto.randomUUID();
    const attempt=saveAttempt();
    async function execute(checkOnly:boolean){
      if(locked.current)return;
      locked.current=true;
      report("");
      let outcome="";
      try{
        if(!checkOnly){
          setPhase("saving");
          const result=await attempt.write(()=>write(id));
          if(result==="done")return;
          if(result!=="check"){report(result);return;}
        }
        setPhase("checking");
        const response=await fetch("/api/v1/save-status",{cache:"no-store",headers:{"X-Save-ID":id},
          signal:AbortSignal.timeout(12000)});
        if(denied(response))return;
        if(!response.ok)throw Error();
        const saved=(await response.json()).saved;
        if(typeof saved!=="boolean")throw Error();
        const decision=attempt.receipt(saved);
        if(decision==="recover"){await recover();return;}
        if(decision==="409"){report("409");return;}
        // A manual retry reuses the same receipt and original revisions.
        outcome="missing";
        continuation.current=()=>void execute(false);
      }catch{
        outcome="unknown";
        continuation.current=()=>void execute(true);
      }finally{locked.current=false;setPhase(outcome);}
    }
    void execute(false);
  }
  const busy=phase==="saving"||phase==="checking";
  const feedback=busy?<p role="status">{phase==="saving"?"Saving…":"Checking whether your save finished…"}</p>:
    phase?<div className="card-alert" role="alert">
      <p>{phase==="missing"?"No save was confirmed. Your changes are still in this tab.":"Unable to confirm the save. Check your connection before continuing."}</p>
      <button autoFocus onClick={()=>continuation.current()}>{phase==="missing"?"Retry save":"Check save status"}</button>
    </div>:null;
  return {submit,feedback,busy,pending:!!phase};
}
