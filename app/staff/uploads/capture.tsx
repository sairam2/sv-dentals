"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {UploadWait,OfflineDraft} from "./upload-recovery";
import Icon from "../dashboard/dashboard-icon";
import {formats,maxBytes,maxPages,pageLabel,uploadTime} from "./shared";
import {useTransfers} from "./transfers";

// Preview originals from memory only. Release each URL when its page leaves the screen.
function Preview({file,index}:{file:File;index:number}){
  const ref=useRef<HTMLImageElement>(null);
  useEffect(()=>{
    const url=URL.createObjectURL(file);
    if(ref.current) ref.current.src=url;
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt={"Preview of prescription page "+(index+1)}/>;
}

function Outcome({actor}:{actor:string}){
  const {job,clear,start,edit}=useTransfers();
  if(!job || job.actor!==actor) return null;
  const {receipt,files,error,saved}=job;
  if(receipt) return <section className="transfer-panel" role="status">
    <span className="upload-symbol">✓</span><h2>Prescription uploaded</h2>
    <p>Saved originals are read-only. Processing happens separately after upload.</p>
    <dl>{[["Reference",receipt.uploadId],["Pages",pageLabel(receipt.pageCount)],["Uploaded by",receipt.uploadedBy],["Time",uploadTime(receipt.createdAt)]].map(([label,value])=>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="upload-actions"><button onClick={clear}>Capture another prescription</button>
      <Link href={"/staff/uploads/"+receipt.uploadId} onNavigate={clear}>View status</Link>
      <Link href="/staff/uploads" onNavigate={clear}>View uploads</Link></div>
  </section>;
  return <section className="transfer-panel">
    <h2 aria-live="polite">{job.step}</h2>
    {!job.retryAt && <p role={error?"alert":"status"}>{error||"Keep this screen open until the upload is confirmed."}</p>}
    <OfflineDraft count={files.length-saved.length}/>
    <progress aria-label="Pages saved" max={files.length} value={job.step.startsWith("Confirming")?undefined:saved.length}/>
    <p>{saved.length} of {files.length} saved</p>
    <ul>{files.map((_,i)=><li key={i}>Page {i+1}<strong>{saved.includes(i)?"Saved":error?"Interrupted":i===saved.length?job.step:"Waiting"}</strong></li>)}</ul>
    <div className="upload-actions">
      {error && !job.replacePage && <UploadWait key={job.key} until={job.retryAt} retry={()=>start(actor,files,job.key)}/>}
      {job.replacePage && <button onClick={()=>{
        edit({actor,files,index:Math.max(0,files.findIndex((_,i)=>!saved.includes(i)))});
        clear();
      }}>Review and replace</button>}
      {error && <button className="secondary" onClick={()=>{if(confirm("Discard this unfinished transfer and start again?")) clear();}}>Start again</button>}
      <Link href="/staff/uploads">View uploads</Link>
    </div>
  </section>;
}

export default function Capture({actor}:{actor:string}){
  const {job}=useTransfers();
  return job?<Outcome actor={actor}/>:<Draft actor={actor}/>;
}

function Draft({actor}:{actor:string}){
  const {start,draft,edit}=useTransfers();
  const {files,index}=draft?.actor===actor ? draft : {files:[],index:0};
  const [message,notice]=useState("");
  const [busy,setBusy]=useState(false);
  const [options,setOptions]=useState<"add"|"replace">("add");
  const picker=useRef<HTMLInputElement>(null);
  const camera=useRef<HTMLInputElement>(null);
  const choices=useRef<HTMLDialogElement>(null);
  const zoom=useRef<HTMLDialogElement>(null);
  const discard=useRef<HTMLDialogElement>(null);
  const current=files[index];

  async function add(list:FileList|null,replace=false){
    if(!list?.length || busy) return;
    const incoming=Array.from(list);
    if((replace && list.length!==1) || (!replace && files.length+list.length>maxPages)){
      notice(replace?"Choose one replacement image.":"Add up to five pages per prescription.");
      return;
    }
    setBusy(true);
    try {
      for(const file of incoming){
        if(!formats.includes(file.type) || !file.size || file.size>maxBytes) throw Error();
        const image=await createImageBitmap(file);
        const pixels=image.width*image.height;
        image.close();
        if(pixels>64_000_000) throw Error();
      }
      const next=replace?files.map((file,i)=>i===index?incoming[0]:file):[...files,...incoming];
      edit({actor,files:next,index:replace?index:files.length});
      notice("");
    } catch {notice("This file cannot be added. Choose a readable JPEG, PNG or WebP up to 10 MB and 64 megapixels.");}
    finally {setBusy(false);}
  }
  function choose(mode:"add"|"replace"){
    setOptions(mode);
    choices.current?.showModal();
  }
  function remove(){
    const next=files.filter((_,i)=>i!==index);
    edit(next.length?{actor,files:next,index:Math.min(index,next.length-1)}:null);
    notice("");
    setOptions("add");
  }
  const controls=<div className="upload-actions sources">
    <button onClick={()=>{choices.current?.close();picker.current?.click();}} disabled={busy}><Icon name="upload"/>Choose images</button>
    <button onClick={()=>{choices.current?.close();camera.current?.click();}} disabled={busy}><Icon name="camera"/>Take photo</button>
  </div>;
  return <>
    <input type="file" hidden ref={picker} multiple={options==="add"} accept={formats.join(",")}
      onChange={e=>{void add(e.target.files,options==="replace");e.target.value="";}}/>
    <input type="file" hidden ref={camera} accept="image/*" capture="environment"
      onChange={e=>{void add(e.target.files,options==="replace");e.target.value="";}}/>
    <dialog className="upload-dialog" ref={choices}>
      <h2>{options==="add"?"Add page":"Retake or replace page"}</h2>{controls}
      <button className="secondary" onClick={()=>choices.current?.close()}>Cancel</button>
    </dialog>
    <dialog className="upload-dialog" ref={discard}>
      <h2>Discard captured pages?</h2><p>These pages have not been uploaded yet.</p>
      <div className="upload-actions"><button onClick={()=>discard.current?.close()}>Stay</button>
        <button className="secondary" onClick={()=>{discard.current?.close();edit(null);setOptions("add");notice("");}}>Discard changes</button></div>
    </dialog>
    {!current && <Link href="/staff/dashboard">← Back to dashboard</Link>}
    <OfflineDraft count={files.length}/>
    {message && <p className="upload-error" role="alert">{message}</p>}
    {busy && <p role="status">Checking images…</p>}
    {!current ? <section className="upload-drop" onDragOver={e=>e.preventDefault()}
      onDrop={e=>{e.preventDefault();void add(e.dataTransfer.files);}}>
      <span className="upload-symbol"><Icon name="camera"/></span>
      <h2>Add pages from one prescription card at a time.</h2>
      <p>Keep all four corners in view and avoid glare.</p>
      <p className="drop-hint">Drag and drop images here or choose files below.</p>
      {controls}
      <p>Up to 5 JPEG, PNG or WebP images · 10 MB each</p>
      <p>Camera unavailable? Choose saved images instead.</p>
    </section> : <div className="review-pages">
      <section>
        <div className="upload-row"><h2>Page {index+1} of {files.length}</h2>
          <button className="secondary" onClick={()=>zoom.current?.showModal()}>Enlarge</button></div>
        <div className="page-preview"><Preview file={current} index={index}/></div>
        <dialog ref={zoom} className="upload-dialog enlarge">
          <button onClick={()=>zoom.current?.close()}>Close preview</button><Preview file={current} index={index}/>
        </dialog>
      </section>
      <section>
        <div className="upload-row"><h2>Review pages</h2><button className="secondary" disabled={busy} onClick={()=>discard.current?.showModal()}>Cancel</button></div>
        <p>Check clarity, corners and page order before uploading.</p>
        <div className="thumbs">{files.map((file,i)=><button key={i} aria-pressed={i===index} disabled={busy} onClick={()=>edit({actor,files,index:i})}>
          <Preview file={file} index={i}/><span>{i+1}</span></button>)}</div>
        <div className="upload-actions">
          <button disabled={busy||files.length>=maxPages} onClick={()=>choose("add")}>+ Add page</button>
          <button className="secondary" disabled={busy} onClick={()=>choose("replace")}>Retake or replace</button>
          <button className="secondary" disabled={busy} onClick={remove}>Remove page</button>
        </div>
      </section>
    </div>}
    <div className="submit-bar">
      <button disabled={busy || !files.length} onClick={()=>{
        if(!navigator.onLine) return notice("You are offline. Your pages are still here. Reconnect and try again.");
        if(!window.isSecureContext) return notice("Use a secure connection to upload prescriptions.");
        start(actor,files);
      }}><Icon name="upload"/>{files.length?"Upload "+pageLabel(files.length):"Upload pages"}</button>
    </div>
  </>;
}
