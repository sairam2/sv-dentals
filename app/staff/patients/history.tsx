"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {statuses,type Field} from "../uploads/clinical";
import {pageLabel,uploadTime} from "../uploads/shared";
import {useHistory,type Copy,type Preview} from "./history-data";
import {Viewer,Transcript} from "./viewer";

export type HistoryProps={id:string;cardId?:string;capture:boolean;clinical:boolean};
type Card={cardId:string;dates:(string|null)[];more:boolean;status:string;latest:Copy|null};
type Visit={consultationId:string;date:string|null;fields:Field[];review?:{name:string;at:string};
  status:string;corrected:boolean;sources:Copy[];more:boolean};
type Open=(copy:Copy,page:number)=>void;
const dated=(value:string|null)=>value||"Date not recorded";
const fieldValue=(f:Field)=>f.unreadable?"Unreadable":f.value||"Not recorded";
function Status({value}:{value:string}){
  return <span className={"identity-badge "+value}>{statuses[value]||"Pending review"}</span>;
}
function Paging({list,label}:{list:Pick<ReturnType<typeof useHistory>,"state"|"next"|"load">;label:string}){
  if(list.state==="loading")return <p role="status">Loading {label}…</p>;
  if(list.state==="unavailable")return <div role="alert"><h3>Record unavailable</h3>
    <p>This record is not available with your current access, or it could not be found.</p></div>;
  if(list.state==="error")return <div role="alert">
    <p>Unable to load {label}. Check your connection and access.</p><button onClick={list.load}>Retry</button></div>;
  return list.next?<button onClick={list.load}>Show more {label}</button>:null;
}

function Overview({id,base}:{id:string;base:string}){
  const list=useHistory<Card>(base);
  return <section className="history">
    <h2>Prescription cards</h2><p>Each card can contain several visits and uploaded copies.</p>
    <div className="history-grid">{list.items.map(card=><article key={card.cardId}>
      <div className="history-row"><h3>Card {card.cardId}</h3><Status value={card.status}/></div>
      <h4>Latest upload</h4>
      {card.latest?<><p>{uploadTime(card.latest.createdAt)}</p>
        <p>{card.latest.uploadId} · {pageLabel(card.latest.pageCount)}</p></>:<p>No linked copies</p>}
      <h4>Consultation dates</h4>
      <p>{card.dates.length?card.dates.map(dated).join(" · ")+(card.more?" …":""):"No consultations yet"}</p>
      <Link prefetch={false} href={"/staff/patients/"+encodeURIComponent(id)+"/cards/"+encodeURIComponent(card.cardId)}>
        Open card {card.cardId} →</Link>
    </article>)}</div>
    {list.state==="ready" && !list.items.length && <p>No prescription cards yet.</p>}
    <Paging list={list} label="cards"/>
  </section>;
}

function Sources({copies,visit,open,base,clinical}:{copies:Copy[];visit:Visit;open:Open;base:string;clinical:boolean}){
  return <>{copies.map(copy=>{
    const pages=[...new Set(copy.links.filter(l=>l.consultationId===visit.consultationId).map(l=>l.page))];
    return <div className="source-copy" key={copy.uploadId}>
      <p>{copy.latest?"Latest":"Earlier"} · {copy.uploadId} · {uploadTime(copy.createdAt)}</p>
      {pages.map(page=><div key={page}>
        <button onClick={()=>open(copy,page)}>View original · Page {page} of {copy.pageCount}</button>
        {clinical && <Transcript url={base+"?raw="+copy.uploadId+"&page="+page} page={page}/>}
      </div>)}
    </div>;
  })}</>;
}
function AllSources(props:{visit:Visit;open:Open;base:string;clinical:boolean}){
  const list=useHistory<Copy>(props.base+"?kind=copies&visit="+encodeURIComponent(props.visit.consultationId));
  return <><Sources {...props} copies={list.items}/><Paging list={list} label="sources"/></>;
}
function VisitPanel({visit,open,base,clinical}:{visit:Visit;open:Open;base:string;clinical:boolean}){
  const [all,showAll]=useState(false);
  const source=visit.sources[0];
  const props={visit,open,base,clinical};
  return <article className="history-detail">
    <div className="history-row"><h3>{dated(visit.date)}</h3><Status value={visit.status}/></div>
    <p>{visit.consultationId}</p>
    {visit.review && <p>Reviewed by {visit.review.name} · {uploadTime(visit.review.at)}</p>}
    <h4>{visit.corrected?"Saved corrections":"Clinical extraction"}</h4>
    <dl>{visit.fields.map(f=><div key={f.name}><dt>{f.name}</dt>
      <dd className={f.unreadable?"unreadable":""}>{fieldValue(f)}</dd></div>)}</dl>
    <h4>Source copies</h4>
    {!source && <p>No original currently linked to this visit.</p>}
    {all?<AllSources {...props}/>:<Sources {...props} copies={visit.sources}/>}
    {visit.more && !all && <button onClick={()=>showAll(true)}>All source copies</button>}
    {clinical && source && <Link href={"/staff/uploads/"+source.uploadId} prefetch={false}>Open prescription review →</Link>}
  </article>;
}

function CardHistory({id,cardId,base,clinical}:{id:string;cardId:string;base:string;clinical:boolean}){
  const visits=useHistory<Visit>(base);
  const copies=useHistory<Copy>(base+"?kind=copies");
  const [uploads,toggle]=useState(false);
  const [current,select]=useState<Visit>();
  const [previous,compare]=useState<Visit>();
  const [preview,setPreview]=useState<Preview>();
  const trigger=useRef<HTMLButtonElement|null>(null);
  const anchor=useRef(0);
  const compareAnchor=useRef(0);
  const detailHeading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    if(current)detailHeading.current?.focus();
  },[current]);
  function compareWith(visit?:Visit){
    if(!previous && visit)compareAnchor.current=window.scrollY;
    compare(visit);
    if(!visit)requestAnimationFrame(()=>window.scrollTo({top:compareAnchor.current,behavior:"instant"}));
  }
  const open:Open=(copy,page)=>setPreview({copy,page});
  const details={base,clinical,open};
  const list=visits.items;
  const index=current?list.indexOf(current):-1;
  function restore(){
    compare(undefined);select(undefined);
    requestAnimationFrame(()=>{trigger.current?.focus({preventScroll:true});window.scrollTo({top:anchor.current,behavior:"instant"});});
  }
  return <section className="history">
    <div className="history-row"><h2 ref={detailHeading} tabIndex={-1}>Card {cardId}</h2>
      {current?<button onClick={restore}>← Back to consultations</button>:
        <div className="history-tabs" role="group" aria-label="Card information">
          <button aria-pressed={!uploads} onClick={()=>toggle(false)}>Consultations</button>
          <button aria-pressed={uploads} onClick={()=>toggle(true)}>Uploaded copies</button>
        </div>}</div>
    <div hidden={!!current || uploads}>
      {list.map((visit,i)=>{
        const source=visit.sources[0];
        const note=visit.fields.find(f=>f.name!=="Date" && !!f.value);
        return <div key={visit.consultationId}>
          {!visit.date && (i===0||list[i-1].date) && <h3>Date not recorded</h3>}
          <article className="history-visit">
            <div><h3>{dated(visit.date)}</h3><p>{visit.consultationId}</p></div>
            <div><Status value={visit.status}/><p>{note?note.name+" · "+note.value:"No readable notes"}</p></div>
            <div><button onClick={event=>{
              trigger.current=event.currentTarget;anchor.current=window.scrollY;select(visit);
              event.currentTarget.closest("section")?.scrollIntoView({block:"start"});
            }}>View visit</button>
            {source && <button onClick={()=>open(source,source.links.find(l=>l.consultationId===visit.consultationId)!.page)}>View original</button>}</div>
          </article>
        </div>;
      })}
      {!list.length && visits.state==="ready" && <p>No consultations yet. Check Uploaded copies for available originals.</p>}
      <Paging list={visits} label="consultations"/>
    </div>
    {current && <>
      <div className="history-row compare-actions">
        {previous?<button onClick={()=>compareWith()}>Return to {current.date||current.consultationId} visit</button>:
          <button disabled={!list[index+1]} onClick={()=>compareWith(list[index+1])}>View previous visit</button>}
        {list.length>1 && <label>Compare with <select value={previous?.consultationId||""} onChange={event=>compareWith(list.find(v=>v.consultationId===event.target.value))}>
          <option value="">Choose visit</option>{list.filter(v=>v!==current).map(v=>
            <option key={v.consultationId} value={v.consultationId}>{dated(v.date)} · {v.consultationId}</option>)}</select></label>}
        <Paging list={visits} label="consultations"/>
      </div>
      <div className={"visit-panels"+(previous?" comparing":"")}>
        <VisitPanel {...details} key={current.consultationId} visit={current}/>
        {previous && <VisitPanel {...details} key={previous.consultationId} visit={previous}/>}
      </div>
    </>}
    {uploads && <>
      {copies.items.map(copy=><article key={copy.uploadId}>
        <div className="history-row"><h3>{copy.uploadId} · {copy.latest?"Latest":"Earlier"}</h3>
          <button onClick={()=>open(copy,1)}>View original · {pageLabel(copy.pageCount)}</button></div>
        <p>Uploaded {uploadTime(copy.createdAt)}</p>
        <p>{copy.links.length?"Linked consultations · "+[...new Set(copy.links.map(link=>link.consultationId))].join(", "):
          copy.processingStatus==="completed"?"No consultations linked yet":"Extraction incomplete"}</p>
        {clinical && <Link href={"/staff/uploads/"+copy.uploadId} prefetch={false}>Open prescription review →</Link>}
      </article>)}
      {copies.state==="ready" && !copies.items.length && <p>No linked copies.</p>}
      <Paging list={copies} label="copies"/>
    </>}
    {preview && <Viewer patient={id} card={cardId} base={base} initial={preview} copies={copies.items}
      more={<Paging list={copies} label="copies"/>} close={()=>setPreview(undefined)}/>}
  </section>;
}
export function History({id,cardId,clinical}:HistoryProps){
  const base="/api/v1/patients/"+encodeURIComponent(id)+"/cards";
  return cardId?<CardHistory id={id} cardId={cardId} clinical={clinical} base={base+"/"+encodeURIComponent(cardId)}/>:
    <Overview id={id} base={base}/>;
}
