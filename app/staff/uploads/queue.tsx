"use client";
import {denied} from "../access-loss";
import Link from "next/link";
import {useEffect,useState} from "react";
import {type Receipt,pageLabel,uploadTime} from "./shared";
import {useTransfers} from "./transfers";
import {UploadWait} from "./upload-recovery";
import Icon from "../dashboard/dashboard-icon";

import {useSearchParams} from "next/navigation";
import {Badges,type Status} from "./badges";
type Listing={items:(Receipt & Status)[];nextCursor:string|null};
const filters=new Map([["","All"],["processing","Processing"],["identify","Needs identification"],["review","Pending review"],["failed","Failed"]]);

export default function Queue({actor,allowed}:{actor:string;allowed:boolean}){
  const {job,clear,start,draft,queue,setQueue}=useTransfers();
  const params=useSearchParams();
  const filter=params.get("filter")||"";
  const pages=queue.filter===filter?queue.pages:[""];
  const setPages=(pages:string[])=>setQueue({filter,pages});
  const [attempt,setAttempt]=useState(0);
  const cursor=pages.at(-1);
  const version=JSON.stringify([filter,cursor,attempt,job?.receipt?.uploadId]);
  const [response,setResponse]=useState<{version:string;listing?:Listing}>();
  const live=allowed && job?.actor===actor && !job.receipt ? job : null;
  useEffect(()=>{
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    async function load(){
      const query=new URLSearchParams({filter});
      if(cursor) query.set("cursor",cursor);
      const res=await fetch("/api/v1/uploads?"+query,
        {cache:"no-store",signal:controller.signal});
      if(denied(res))return;
      if(!res.ok) throw Error();
      const listing=await res.json();
      if(controller.signal.aborted) return;
      setResponse({version,listing});
      if(listing.processingActive) timer=setTimeout(refresh,8000);
    }
    function refresh(){load().catch(()=>{if(!controller.signal.aborted)setResponse({version});});}
    refresh();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[cursor,filter,version]);
  useEffect(()=>{
    if(response?.version===version && location.hash) document.getElementById(location.hash.slice(1))?.focus();
  },[response?.version,version]);
  const listing=response?.listing;
  return <>
    {allowed && <Link className="upload-link" href="/staff/uploads/new" prefetch={false} onNavigate={()=>{if(job?.receipt)clear();}}>
      <Icon name="camera"/>{live?"View active transfer":draft?.actor===actor?"Review draft":"Capture prescription"}</Link>}
    {live && <section><div className="upload-row"><div>
      <h2>{live.step}</h2>
      <p>{live.uploadId} · {pageLabel(live.files.length)} · Active session transfer</p>
      {live.error && !live.retryAt && <p role="alert">{live.error}</p>}</div>
      {live.error && !live.replacePage && <UploadWait key={live.key} until={live.retryAt} retry={()=>start(actor,live.files,live.key)}/>}
    </div></section>}
    {!allowed && <p>View only · You can inspect originals and extracted fields.</p>}
    <div><nav className="queue-filters" aria-label="Filter uploads">
      {Array.from(filters,([key,label])=><Link key={key} href={"/staff/uploads"+(key?"?filter="+key:"")}
        prefetch={false} aria-current={filter===key?"page":undefined} onNavigate={()=>setQueue({filter:key,pages:[""]})}>{label}</Link>)}
    </nav>
    <div className="upload-row"><span>{filters.get(filter)} · Newest first</span>
      {filter && <Link href="/staff/uploads">Clear filter ×</Link>}</div></div>
    {response?.version!==version ? <section role="status">Loading upload queue…</section> :
      !listing ? <section role="alert"><h2>Unable to load upload queue</h2><p>Check your connection and try again.</p>
        <button onClick={()=>setAttempt(attempt+1)}>Retry</button></section> :
      <section className="upload-list">
        {!listing.items.length?<h2>{filter||cursor?"No matching uploads":"No prescription uploads yet"}</h2>:<>
          <p role="status">Showing {(pages.length-1)*20+1}–{(pages.length-1)*20+listing.items.length}</p>
          <div className="queue-row labels" aria-hidden="true"><span>Reference</span><span>Pages</span><span>Uploaded by</span><span>Time (IST)</span><span>Storage &amp; extraction</span><span>Action</span></div>
          <ul>{listing.items.map(row=><li key={row.uploadId} className="queue-row">
            <strong>{row.uploadId}</strong><span>{pageLabel(row.pageCount)}</span><span>{row.uploadedBy}</span>
            <time dateTime={row.createdAt}>{uploadTime(row.createdAt)}</time><Badges row={row}/>
            <Link id={row.uploadId} prefetch={false} href={"/staff/uploads/"+row.uploadId+(filter?"?filter="+filter:"")}>
              {row.processingStatus==="completed"?"Review extracted text":"View status"} →</Link>
          </li>)}</ul>
        </>}
        {(cursor || listing.nextCursor) && <div className="upload-actions">
          <button disabled={!cursor} onClick={()=>setPages(pages.slice(0,-1))}>Previous</button>
          <button disabled={!listing.nextCursor} onClick={()=>setPages([...pages,listing.nextCursor!])}>Next</button>
        </div>}
      </section>}
  </>;
}
