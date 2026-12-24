"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {type Receipt,pageLabel,uploadTime} from "./shared";
import {useTransfers} from "./transfers";
import Icon from "../dashboard/dashboard-icon";

type Listing={items:Receipt[];nextCursor:string|null};

export default function Queue({actor,allowed}:{actor:string;allowed:boolean}){
  const {job,clear,start,draft}=useTransfers();
  const [pages,setPages]=useState([""]);
  const [attempt,setAttempt]=useState(0);
  const cursor=pages.at(-1);
  const version=JSON.stringify([cursor,attempt,job?.receipt?.uploadId]);
  const [response,setResponse]=useState<{version:string;listing?:Listing}>();
  const live=allowed && job?.actor===actor && !job.receipt ? job : null;
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      const res=await fetch("/api/v1/uploads"+(cursor?"?cursor="+encodeURIComponent(cursor):""),
        {cache:"no-store",signal:controller.signal});
      if(res.status===401 || res.status===403) return location.replace(res.status===401?"/staff/expired":"/staff/denied");
      if(!res.ok) throw Error();
      const listing=await res.json();
      if(!controller.signal.aborted) setResponse({version,listing});
    }
    load().catch(()=>{if(!controller.signal.aborted)setResponse({version});});
    return ()=>controller.abort();
  },[cursor,version]);
  const listing=response?.listing;
  return <>
    {allowed && <Link className="upload-link" href="/staff/uploads/new" prefetch={false} onNavigate={()=>{if(job?.receipt)clear();}}>
      <Icon name="camera"/>{live?"View active transfer":draft?.actor===actor?"Review draft":"Capture prescription"}</Link>}
    {live && <section><div className="upload-row"><div>
      <h2>{live.error?"Upload interrupted":"Uploading"}</h2>
      <p>{live.uploadId} · {pageLabel(live.files.length)} · Active session transfer</p>
      <p>{live.error||live.step}</p></div>
      {live.error && !live.replacePage && <button onClick={()=>start(actor,live.files,live.key)}>Retry upload</button>}
    </div></section>}
    {response?.version!==version ? <section role="status">Loading upload queue…</section> :
      !listing ? <section role="alert"><h2>Unable to load upload queue</h2><p>Check your connection and try again.</p>
        <button onClick={()=>setAttempt(attempt+1)}>Retry</button></section> :
      <section className="upload-list">
        {!listing.items.length?<h2>No prescription uploads yet</h2>:<>
          <div className="queue-row labels" aria-hidden="true"><span>Reference</span><span>Pages</span><span>Captured by</span><span>Time (IST)</span><span>Status</span></div>
          <ul>{listing.items.map(row=><li key={row.uploadId} className="queue-row">
            <strong>{row.uploadId}</strong><span>{pageLabel(row.pageCount)}</span><span>{row.uploadedBy}</span>
            <time dateTime={row.createdAt}>{uploadTime(row.createdAt)}</time><b>Uploaded</b>
          </li>)}</ul>
        </>}
        {(cursor || listing.nextCursor) && <div className="upload-actions">
          <button disabled={!cursor} onClick={()=>setPages(pages.slice(0,-1))}>Previous</button>
          <button disabled={!listing.nextCursor} onClick={()=>setPages([...pages,listing.nextCursor!])}>Next</button>
        </div>}
      </section>}
  </>;
}
