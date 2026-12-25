"use client";
import {useEffect,useRef,useState} from "react";
import {privateRead,type Copy,type Preview} from "./history-data";
import {uploadTime} from "../uploads/shared";

function Raw({url}:{url:string}){
  const [text,setText]=useState<string>();
  const [error,fail]=useState(false);
  const [version,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    privateRead(url,controller.signal).then(r=>r.json()).then(data=>{
      if(!controller.signal.aborted)setText(data.text||"No readable transcription");
    }).catch(()=>{if(!controller.signal.aborted)fail(true);});
    return ()=>controller.abort();
  },[url,version]);
  if(error)return <div role="alert">Transcription unavailable. <button onClick={()=>{fail(false);retry(version+1);}}>Retry</button></div>;
  return <pre>{text??"Loading transcription…"}</pre>;
}
export function Transcript({url,page}:{url:string;page:number}){
  const [open,toggle]=useState(false);
  return <details onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>Raw transcription · Page {page}</summary>
    {open && <Raw key={url} url={url}/>}
  </details>;
}

function Original({url,zoom,label}:{url:string;zoom:number;label:string}){
  const [image,setImage]=useState<string>();
  const [version,retry]=useState(0);
  const [error,fail]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    let objectUrl:string;
    function offline(){controller.abort();fail("You are offline. Reconnect to view this private page.");}
    window.addEventListener("offline",offline);
    if(!navigator.onLine)offline();
    else privateRead(url,controller.signal).then(r=>r.blob()).then(blob=>{
      if(controller.signal.aborted)return;
      objectUrl=URL.createObjectURL(blob);setImage(objectUrl);
    }).catch(e=>{if(!controller.signal.aborted)fail(e.message==="unavailable"?"Record unavailable. Check your access or return to history.":"Unable to load the image. Check your connection and retry.");});
    return ()=>{
      window.removeEventListener("offline",offline);controller.abort();
      if(objectUrl)URL.revokeObjectURL(objectUrl);
    };
  },[url,version]);
  if(error)return <div className="document-error" role="alert"><p>{error}</p>
    <button onClick={()=>{setImage(undefined);fail("");retry(version+1);}}>Retry</button></div>;
  if(!image)return <p role="status">Loading private page…</p>;
  return <div className="document-scroll" tabIndex={0} aria-label="Original page">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image} alt={label} draggable={false} style={{width:zoom+"%",height:zoom+"%"}}
      onError={()=>fail("Unable to display this image.")}/>
  </div>;
}

export function Viewer({patient,card,base,initial,copies,more,close}:{patient:string;card:string;base:string;
  initial:Preview;copies:Copy[];more:React.ReactNode;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [{copy,page},select]=useState(initial);
  const [zoom,setZoom]=useState(100);
  useEffect(()=>{
    const dialog=ref.current!;
    const trigger=document.activeElement;
    dialog.showModal();
    function pause(){dialog.dispatchEvent(new Event("cancel",{cancelable:true}));}
    window.addEventListener("staff-access-paused",pause);
    return ()=>{
      window.removeEventListener("staff-access-paused",pause);
      dialog.close();
      if(trigger instanceof HTMLElement && trigger.isConnected)trigger.focus({preventScroll:true});
    };
  },[]);
  const options=copies.some(c=>c.uploadId===initial.copy.uploadId)?copies:[...copies,initial.copy];
  function show(copy:Copy,page:number){setZoom(100);select({copy,page});}
  const url=base+"?original="+copy.uploadId+"&page="+page;
  return <dialog className="history-dialog" ref={ref} aria-label="Private prescription original"
    onCancel={event=>{event.preventDefault();close();}}>
    <div className="document-head">
      <div className="history-row"><strong>{patient} · {card}</strong><button onClick={close}>Close ×</button></div>
      <div className="history-row">
        <select aria-label="Uploaded copy" value={copy.uploadId} onChange={event=>{
          const next=options.find(c=>c.uploadId===event.target.value);
          if(next)show(next,next.uploadId===initial.copy.uploadId?initial.page:1);
        }}>{options.map(c=><option key={c.uploadId} value={c.uploadId}>{c.latest?"Latest":"Earlier"} · {c.uploadId}</option>)}</select>
        {more}<span>Uploaded {uploadTime(copy.createdAt)}</span>
      </div>
    </div>
    <div className="document-stage">
      <Original key={url} url={url} zoom={zoom} label={copy.uploadId+" · Page "+page}/>
    </div>
    <div className="document-controls">
      <div><button aria-label="Previous page" disabled={page===1} onClick={()=>show(copy,page-1)}>←</button>
        <span role="status">Page {page} of {copy.pageCount}</span>
        <button aria-label="Next page" disabled={page>=copy.pageCount} onClick={()=>show(copy,page+1)}>→</button></div>
      <div><button aria-label="Zoom out" disabled={zoom<=100} onClick={()=>setZoom(zoom-50)}>−</button>
        <button onClick={()=>setZoom(100)}>Fit page · {zoom}%</button>
        <button aria-label="Zoom in" disabled={zoom>=400} onClick={()=>setZoom(zoom+50)}>+</button></div>
    </div>
  </dialog>;
}
