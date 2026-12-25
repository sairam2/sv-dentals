"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {uploadTime} from "./shared";
import {statuses,type WorkspaceData,type Card,type Decision,type Field} from "./clinical";
import Consultation from "./consultation";
import "./cards.css";

type Props={id:string;back:string;doctor:boolean;edit:boolean;attach:boolean;pages:{raw?:string}[];
  Original:React.ComponentType<{src:string;page:number}>;close:()=>void;identity:()=>void};
type Change=Record<string,unknown> & {action:string};

async function request(url:string,options:RequestInit={}){
  const response=await fetch(url,{cache:"no-store",...options});
  if(response.status===401||response.status===403){
    document.querySelectorAll<HTMLElement>(".upload-screen").forEach(node=>node.hidden=true);
    location.replace(response.status===401?"/staff/expired":"/staff/denied");
  }
  if(!response.ok) throw Error(String(response.status));
  return response.json();
}

export default function CardReview({id,back,doctor,edit,attach,pages,Original,close,identity}:Props){
  const base="/api/v1/uploads/"+id+"/card";
  const [data,setData]=useState<WorkspaceData>();
  const [selected,select]=useState<Card|null>();
  const [compare,setCompare]=useState<Card["latest"]>();
  const [decisions,setDecisions]=useState<Record<number,string>>({});
  const [page,setPage]=useState(1);
  const [oldPage,setOld]=useState(1);
  const [tab,setTab]=useState("Fields");
  const [active,open]=useState("");
  const [draft,change]=useState<Field[]>();
  const [previous,setPrevious]=useState<Field[]>();
  const [busy,setBusy]=useState(true);
  const [message,notify]=useState("");
  const [error,setError]=useState("");
  const [generation,reload]=useState(0);
  const retry=useRef<()=>void>(()=>{});
  const dirty=!!draft || !!Object.keys(decisions).length || selected!==undefined;
  const panel=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    const ctrl=new AbortController();
    request(base,{signal:ctrl.signal}).then(result=>{
      if(!ctrl.signal.aborted){setData(result);setBusy(false);}
    }).catch(()=>{if(!ctrl.signal.aborted){setBusy(false);setError("load");}});
    return ()=>ctrl.abort();
  },[base,generation]);
  useEffect(()=>{
    if(!dirty) return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);
  useEffect(()=>{panel.current?.focus();},[active,data?.cardId]);
  function leave(){return !busy && (!dirty || window.confirm("Discard unsaved changes?"));}
  function refresh(){
    setBusy(true);setError("");setData(undefined);select(undefined);setDecisions({});setCompare(undefined);
    setPrevious(draft);change(undefined);reload(n=>n+1);
  }
  async function run(task:()=>Promise<void>){
    if(busy) return;
    retry.current=()=>void run(task);
    setBusy(true);setError("");notify("");
    try{await task();setBusy(false);}
    catch(e){setError(e instanceof Error?e.message:"error");setBusy(false);}
  }
  function save(payload:Change){
    if(!data) return;
    const {revision,associationVersion,cardRevision,cardId,patient}=data;
    const body=JSON.stringify({revision,associationVersion,cardRevision,cardId,patientId:patient.patientId,
      identityVersion:patient.identityVersion,confirmed:true,...payload});
    void run(async()=>{
      await request(base,{method:"POST",body,headers:{"Content-Type":"application/json"}});
      select(undefined);setCompare(undefined);setDecisions({});change(undefined);setPrevious(undefined);
      notify(payload.action==="correct"?"Corrections saved.":payload.action==="attach"?"Card association saved.":
        payload.action==="reconcile"?"Consultation decisions saved.":"Review recorded.");
      setData(undefined);reload(n=>n+1);
    });
  }
  function more(){
    if(!data?.next)return;
    void run(async()=>{
      const result:WorkspaceData=await request(base+"?cursor="+data.next);
      if(result.cardRevision!==data.cardRevision || result.associationVersion!==data.associationVersion) throw Error("409");
      setData({...data,next:result.next,cards:[...data.cards,...result.cards],choices:[...data.choices,...result.choices]});
    });
  }
  function navigate(n:number,old=false){
    const source=old?compare?.uploadId:id;
    const index=old?oldPage:page;
    const go=old?setOld:setPage;
    return <div className="card-page">
      <strong>{old?"Previous":"Current"} · {source}</strong>
      <div className="upload-actions">
        <button className="secondary" disabled={index<=1} onClick={()=>go(index-1)}>Previous</button>
        <span>Page {index} of {n}</span>
        <button className="secondary" disabled={index>=n} onClick={()=>go(index+1)}>Next</button>
      </div>
      <Original key={source+"-"+index} page={index} src={"/api/v1/uploads/"+source+"/original?page="+index}/>
    </div>;
  }
  const alert=error && <div className="card-alert" role="alert">
    {error==="409"?"This record changed. Reload and compare before saving.":error==="422"?
      "Check all decisions and fields. Use a valid day, month and year or leave the date blank.":
      error==="load"?"Unable to load card details.":"Unable to confirm this request. Your draft is still here."}
    {error!=="422" && <button disabled={busy} onClick={error==="409"||error==="load"?refresh:retry.current}>
      {error==="409"?"Reload and compare":"Retry"}</button>}
  </div>;
  const nav=<div className="upload-row"><Link href={back} prefetch={false}
    onNavigate={event=>{if(!leave())event.preventDefault();}}>← Return to queue</Link>
    <button className="secondary" disabled={busy && !!data} onClick={()=>{if(!data||leave())close();}}>Back to upload</button></div>;
  if(!data) return <>{nav}{alert||<section role="status">Loading prescription card…</section>}</>;
  const {patient,cardId,links,sources,choices,visits}=data;
  const patientLabel=(patient.name||"Name not recorded")+" · "+patient.patientId;
  const visit=visits.find(v=>v.consultationId===active);
  const remaining=sources.filter((_,i)=>!links[i]?.consultationId);
  const ready=remaining.length>0 && Object.keys(decisions).length===remaining.length;
  const selectedActions=Object.values(decisions);
  const reconcile=()=>save({action:"reconcile",decisions:sources.map(({page,entry},i)=>{
    if(links[i]?.consultationId) return links[i];
    const key=decisions[i];
    return {page,entry,action:key==="new"||key==="unresolved"?key:"link",consultationId:key};
  })});
  function showVisit(link:Decision){
    setPage(link.page);open(link.consultationId!);setTab("Fields");notify("");setError("");
  }
  const stage=!cardId?"Card":visit||!remaining.length?"Review":"Entries";
  const heading=!cardId?"Choose a prescription card":visit?"Clinical extraction":remaining.length?"Reconcile consultation entries":"Saved review";
  return <>
    {nav}
    <section className="card-header">
      <div className="upload-row"><h2>{patientLabel}</h2><strong>{cardId||"Card not selected"}</strong></div>
      <p>Patient identity · {statuses[patient.verificationStatus]||"Unverified"}</p>
      {cardId && <Link href={"/staff/patients/"+encodeURIComponent(patient.patientId)+"/cards/"+encodeURIComponent(cardId)}
        prefetch={false} onNavigate={event=>{if(!leave())event.preventDefault();}}>View card history →</Link>}
      <div className="upload-row"><ol>{["Card","Entries","Review"].map(s=><li key={s} aria-current={stage===s?"step":undefined}>{s}</li>)}</ol>
        {attach && <button className="secondary" onClick={()=>{if(leave())identity();}}>Review identity</button>}</div>
      {message && <p role="status">{message}</p>}
    </section>
    <div className="ocr-tabs card-tabs">{["Original",...(compare?["Previous"]:[]),"Fields"].map(t=>
      <button key={t} className={tab===t?"":"secondary"} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
    <div className={"review-pages card-work "+tab}>
      <section className="current-paper">{navigate(pages.length)}</section>
      {compare && <section className="past-paper">{navigate(compare.pageCount,true)}
        <button className="secondary" onClick={()=>{setCompare(undefined);setTab("Fields");}}>Close comparison</button></section>}
      <section className="card-panel id-panel">
        <h2 ref={panel} tabIndex={-1}>{heading}</h2>
        <fieldset disabled={busy}>
        {!cardId && attach && <>
          <p>Check the original before choosing an existing physical card.</p>
          {!data.cards.length && <p>No previous cards for this patient.</p>}
          {data.cards.map(card=><div className="id-card" key={card.cardId} data-selected={selected?.cardId===card.cardId}>
            <label><input type="radio" name="card" checked={selected?.cardId===card.cardId} onChange={()=>select(card)}/>
              Use existing card · {card.cardId}</label>
            {card.latest && <><p>Latest upload · {uploadTime(card.latest.createdAt)}</p>
              <p>Recent visits · {card.dates.map(d=>d||"Date unknown").join(", ")||"None"}</p>
              <button className="secondary" onClick={()=>{setCompare(card.latest);setOld(1);setTab("Previous");}}>View original</button></>}
          </div>)}
          {data.next && <button className="secondary" onClick={more}>More cards</button>}
          <div className="id-card"><label><input type="radio" name="card" checked={selected===null}
            onChange={()=>select(null)}/>Create new card from this upload</label></div>
          {selected!==undefined && <p className="id-note">Attach {id} to {selected?.cardId||"a new card"} for {patientLabel}. Check the patient before confirming.</p>}
          <button disabled={selected===undefined} onClick={()=>save({action:"attach",cardId:selected?.cardId??null,
            cardRevision:selected?.revision??0})}>Confirm card association</button>
        </>}
        {cardId && !visit && <>
          {links.map((link,i)=>{
            const v=visits.find(v=>v.consultationId===link.consultationId);
            return v?<div className="id-card" key={i}><strong>{link.action==="new"?"New":"Linked"} · {v.consultationId}</strong>
              <p>Page {link.page} · Entry {link.entry} · {v.date||"Date unknown"}</p>
              <p>{statuses[v.status]}{v.review?.unresolved.length?" · "+v.review.unresolved.length+" unresolved":""}</p>
              <button className="secondary" disabled={dirty} onClick={()=>showVisit(link)}>{edit?"Review fields":"View fields"}</button>
            </div>:null;
          })}
          {!!remaining.length && !edit && <p>Waiting for clinical review by a doctor or an authorized editor.</p>}
          {!!remaining.length && edit && <>
            <p>Compare the original and saved visits. Dates alone do not identify a consultation.</p>
            {sources.map((source,i)=>links[i]?.consultationId?null:<div className="id-card" key={i}>
              <strong>Page {source.page} · Entry {source.entry} · {source.fields[0].value||"Date unknown"}</strong>
              <button className="secondary" onClick={()=>{setPage(source.page);setTab("Original");}}>View page {source.page}</button>
              <details><summary>Extracted fields</summary>{source.fields.map(f=><p key={f.name}>{f.name} · {f.value||(f.unreadable?"Unreadable":"Not recorded")}</p>)}</details>
              <label>Decision {links[i]?"· Unresolved":""}
                <select value={decisions[i]||""} onChange={e=>setDecisions({...decisions,[i]:e.target.value})}>
                  <option value="" disabled>Choose a decision</option>
                  <option value="new">Add new consultation</option>
                  <optgroup label="Link to existing consultation">{choices.map(c=>
                    <option key={c.consultationId} value={c.consultationId}>Link · {c.consultationId} · {c.date||"Date unknown"}</option>)}</optgroup>
                  <option value="unresolved">Leave unresolved</option>
                </select>
              </label>
            </div>)}
            {data.next && <button className="secondary" onClick={more}>More saved visits</button>}
            <p className="id-note">Pending changes · {selectedActions.filter(d=>d==="new").length} new · {selectedActions.filter(d=>d==="unresolved").length} unresolved · {selectedActions.filter(d=>d.startsWith("CON-")).length} linked</p>
            <button disabled={!ready || (!!links.length && selectedActions.every(d=>d==="unresolved"))} onClick={reconcile}>Save decisions</button>
          </>}
          <p>Patient identity and prescription review are independent.</p>
        </>}
        {visit && <Consultation key={visit.consultationId+"-"+visit.revision} visit={visit} draft={draft} change={change}
          readHistory={cursor=>request(base+"?history="+visit.consultationId+(cursor==null?"":"&cursor="+cursor))}
          previous={previous} edit={edit} doctor={doctor} patient={patientLabel} save={save}
          done={()=>{if(leave()){change(undefined);open("");setPrevious(undefined);setError("");notify("");}}}/>}
        {pages[page-1]?.raw!==undefined && <details className="card-raw"><summary>Original transcription · Page {page}</summary>
          <pre>{pages[page-1].raw||"No text detected"}</pre></details>}
        </fieldset>
        {busy && <p role="status">Saving or refreshing…</p>}
        {alert}
      </section>
    </div>
  </>;
}
