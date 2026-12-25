"use client";
import {useEffect,useState,useSyncExternalStore} from "react";

function subscribe(change:()=>void){
  window.addEventListener("online",change);
  window.addEventListener("offline",change);
  return ()=>{window.removeEventListener("online",change);window.removeEventListener("offline",change);};
}
export function OfflineDraft({count}:{count:number}){
  const online=useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);
  if(online||!count)return null;
  return <div className="recovery-note" role="status"><strong>Offline draft</strong>
    <p>{count} {count===1?"page is":"pages are"} awaiting confirmation. Keep this authorized tab open and reconnect. Closing it discards unsent pages.</p>
  </div>;
}
export function UploadWait({until,retry}:{until?:number;retry:()=>void}){
  const [now,tick]=useState(()=>Date.now());
  const minutes=Math.max(0,Math.ceil(((until??0)-now)/60000));
  useEffect(()=>{
    if(!until || !minutes)return;
    const timer=setTimeout(()=>tick(Date.now()),Math.max(1,until-Date.now()-(minutes-1)*60000));
    return ()=>clearTimeout(timer);
  },[until,minutes]);
  return <div>{!!minutes && <p className="recovery-note" role="status">Upload limit reached. Keep this tab open and retry in {minutes} {minutes===1?"minute":"minutes"}.</p>}
    <button disabled={minutes>0} onClick={retry}>Retry upload</button></div>;
}
