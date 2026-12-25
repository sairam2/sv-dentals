"use client";
import {useDraftExit,useSave} from "../recovery";
import {denied} from "../access-loss";
import {uploadTime} from "./shared";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";

type Values={name:string;phone:string;email:string};
type Patient={patientId:string;identityVersion:number;verificationStatus:"verified"|"staff_reviewed"|"unverified"} &
  Record<keyof Values,string|null>;
export type Attachment={cardId:string;cardRevision:number;clinicalVersion:number};
type Props={id:string;current:string|null;version:number;doctor:boolean;back:string;close:()=>void;
  attachment:Attachment|null;continueCard?:()=>void;
  machine?:Record<string,string|null>;original:React.ReactNode;page:number;count:number;select:(n:number)=>void};
type Step="compare"|"choose"|"link"|"create"|"linked"|"edit"|"review"|"verify";
const labels={name:"Patient name",phone:"Mobile number",email:"Email (optional)"};
const keys=Object.keys(labels) as (keyof Values)[];
const status={verified:"Doctor-verified",staff_reviewed:"Staff-reviewed",unverified:"Unverified"};
const root="/api/v1/patients";
const titles:Record<Step,string>={compare:"Compare identity",choose:"Choose a patient",link:"Confirm patient link",
  create:"Confirm new patient",linked:"Linked patient",edit:"Edit existing identity",review:"Confirm staff review",verify:"Verify patient identity"};

function summary(p:Patient){
  return <><strong>{p.name||"Name not recorded"} · {p.patientId}</strong>
    <p>{p.phone||"Mobile not recorded"} · {p.email||"Email not provided"}</p>
    <span className="id-status">{status[p.verificationStatus]}</span></>;
}
function Details({values,compare}:{values:Partial<Patient>|Values;compare?:Values}){
  return <dl>{keys.map(key=><div key={key} className={compare && (values[key]||"")!==compare[key]?"different":""}>
    <dt>{labels[key]}</dt><dd>{values[key]||"Not recorded"}</dd>
  </div>)}</dl>;
}

async function api(path:string,options:RequestInit={}){
  const response=await fetch(path,{...options,cache:"no-store"});
  if(denied(response)){
    throw Error("access");
  }
  if(!response.ok) throw Error(String(response.status));
  return response.json();
}

type Matches={query:string;label:string;items:Patient[];nextCursor:string|null};
async function matches(query:string,label:string,cursor?:string):Promise<Matches>{
  const result=await api(root+(cursor?"?cursor="+cursor:""),{headers:{"X-Patient-Query":encodeURIComponent(query)}});
  return {query,label,items:result.items,nextCursor:result.nextCursor};
}

export default function Identity({id,current,version,doctor,back,close,machine,original,page,count,select,attachment,continueCard}:Props){
  const [card,setCard]=useState(attachment);
  const [detach,setDetach]=useState(false);
  const upload="/api/v1/uploads/"+id;
  const source={name:machine?.name||"",phone:machine?.mobile||"",email:machine?.email||""};
  const [draft,setDraft]=useState(source);
  const [step,setStep]=useState<Step>(current?"linked":"compare");
  const [linked,setLinked]=useState<Patient>();
  const [revision,setRevision]=useState(version);
  const [choice,choose]=useState<Patient>();
  const [groups,setGroups]=useState<Matches[]>([]);
  const [query,setQuery]=useState("");
  const [confirmed,confirmMove]=useState(false);
  const [dirty,markDirty]=useState(false);
  const [expanded,expand]=useState(true);
  const [busy,setBusy]=useState(!!current);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const retry=useRef<()=>void>(()=>{});
  const panel=useRef<HTMLHeadingElement>(null);
  const canCreate=!!(draft.name.trim()||draft.phone.trim());
  const moving=!!linked && (step==="create"||step==="link");
  useEffect(()=>{
    if(!current) return;
    const controller=new AbortController();
    api(root+"/"+current,{signal:controller.signal}).then(p=>{
      if(!controller.signal.aborted){setLinked(p);setBusy(false);}
    }).catch(()=>{if(!controller.signal.aborted){setBusy(false);setError("409");}});
    return ()=>controller.abort();
  },[current]);
  useEffect(()=>{
    panel.current?.focus();
  },[step]);
  const saving=useSave(setError);
  const {prompt,leave}=useDraftExit(dirty||saving.pending,busy||saving.busy);
  function go(next:Step){
    setStep(next);setError("");setMessage("");confirmMove(false);setDetach(false);
  }
  async function run(task:()=>Promise<void>){
    if(busy) return;
    retry.current=()=>void run(task);
    setBusy(true);setError("");
    try{await task();}catch(e){setError(e instanceof Error?e.message:"network");}
    finally{setBusy(false);}
  }
  function search(other=false){
    void run(async()=>{
      const found=other?[await matches(query.trim(),"Search results")]:await Promise.all([
        ...(draft.phone.trim()?[matches(draft.phone.trim(),"Mobile")]:[]),
        ...(draft.name.trim()?[matches(draft.name.trim(),"Name")]:[])
      ]);
      setGroups(found);choose(undefined);go("choose");
    });
  }
  function save(){
    const associate=step==="create"||step==="link";
    const path=associate?upload+"/association":root+"/"+linked?.patientId+(step==="edit"?"":"/identity-verification");
    const body={action:step,confirmed:true,...(associate?{previousPatientId:linked?.patientId??null,
      associationVersion:revision,confirmMove:confirmed,
      ...(card?{detach:{...card,confirmed:detach}}:{})}:{identityVersion:linked?.identityVersion}),
      ...(step==="link"?{patientId:choice?.patientId,identityVersion:choice?.identityVersion}:{}),
      ...(step==="create"||step==="edit"?draft:{})};
    saving.submit(async saveId=>{
      const saved=await api(path,{signal:AbortSignal.timeout(30000),headers:{"Content-Type":"application/json","X-Save-ID":saveId},method:step==="edit"?"PATCH":"POST",body:JSON.stringify(body)});
      setLinked(saved.patient);
      if(associate){setRevision(saved.associationVersion);setCard(null);}
      markDirty(false);go("linked");setDraft(source);
      setMessage(saved.reviewedAt?"Identity reviewed by "+saved.reviewedBy+" · "+uploadTime(saved.reviewedAt):
        associate?"Linked to "+(saved.patient.name||"patient")+" · "+saved.patient.patientId+
        (card?". Choose a prescription card for this patient and review the entries again.":""):"Identity updated");
    },async()=>{
      const latest=await api(upload+"/extraction");
      const patient=await api(root+"/"+latest.patientId);
      setRevision(latest.associationVersion);setLinked(patient);setCard(latest.attachment);
      markDirty(false);setDraft(source);go("linked");
      setMessage("Save confirmed. Showing the latest patient details.");
    });
  }
  function refresh(){
    void run(async()=>{
      const latest=await api(upload+"/extraction");
      const patient=latest.patientId?await api(root+"/"+latest.patientId):undefined;
      setRevision(latest.associationVersion);setLinked(patient);setCard(latest.attachment);choose(undefined);
      if(step==="edit" && patient && patient.patientId===linked?.patientId){
        go("edit");
        setMessage("Compare your edits with the updated patient above before saving.");
      }else{
        go("compare");setMessage("Latest link loaded. Compare with your working details before continuing.");
      }
    });
  }
  const inputs=<div className="id-inputs">{keys.map(key=><label key={key}>{labels[key]}
    <input autoComplete="off" type={key==="phone"?"tel":key==="email"?"email":"text"} maxLength={key==="phone"?24:key==="name"?120:254}
      value={draft[key]} onChange={e=>{markDirty(true);setError("");setDraft({...draft,[key]:e.target.value});}}/>
  </label>)}</div>;
  const shown=new Set<string>();
  return <>
    <div className="upload-row"><Link href={back} prefetch={false}>← Back to uploads</Link>
      <button className="secondary" disabled={busy} onClick={()=>leave(close)}>Back to prescription</button></div>
    <div className="review-pages identity-review">
      <section className="id-paper">
        <div className="upload-row"><strong>{id}</strong><span>{linked?"Linked":"Unlinked"}</span>
          <button className="secondary" aria-expanded={expanded} aria-controls="id-original"
            onClick={()=>expand(!expanded)}>{expanded?"Hide original":"Show original"}</button>
        </div>
        <div hidden={!expanded} id="id-original">
        <div className="upload-actions">
          <button className="secondary" disabled={page===1} onClick={()=>select(page-1)}>Previous</button>
          <span>Page {page} of {count}</span>
          <button className="secondary" disabled={page===count} onClick={()=>select(page+1)}>Next</button>
        </div>
        {original}
        </div>
      </section>
      <section className="id-panel">
        <h2 tabIndex={-1} ref={panel}>{titles[step]}</h2>
        {message && <p role="status" className="id-note">{message}</p>}
        {linked && <div className="id-card"><small>Current patient</small>{summary(linked)}</div>}
        <fieldset disabled={busy||saving.pending}>
        {step==="compare" && <>
          <h3>Original machine-read text</h3><p>Patient line · Page {page} · Clinic letterhead excluded</p>
          {!machine && <p>No extracted fields available. Check the original before entering details.</p>}
          <Details values={source}/>
          <h3>Working identity for matching</h3>
          <p>Check each field against the original. Changing pages keeps your working details.</p>
          {count>1 && machine && <button className="secondary" onClick={()=>leave(()=>{setDraft(source);markDirty(false);})}>Use fields from page {page}</button>}
          {inputs}
          {!canCreate && <p>Enter a name or mobile number, or leave this upload for identification.</p>}
          <div className="upload-actions"><button onClick={()=>search()}>{canCreate?"Refresh & choose patient":"Search other patients"}</button>
            <button className="secondary" onClick={()=>leave(close)}>{linked?"Cancel":canCreate?"Decide later":"Keep in Needs identification"}</button></div>
        </>}
        {step==="choose" && <>
          <p>Check the name and patient ID. Select only after comparing the original.</p>
          {groups.map((group,index)=>{
            const rows=group.items.filter(p=>{if(shown.has(p.patientId))return false;shown.add(p.patientId);return true;});
            if(!rows.length && !group.nextCursor) return null;
            return <div key={group.label}><h3>{group.label} · {group.query}</h3>
              {group.label==="Mobile" && group.items.length>1 && <p className="id-note">{group.items.length}{group.nextCursor?"+":""} patients share this number. Check the name and patient ID.</p>}
              {rows.map(p=><div key={p.patientId} className="id-card" data-selected={choice?.patientId===p.patientId}>
                <label><input type="radio" name="candidate" disabled={p.patientId===linked?.patientId}
                  checked={choice?.patientId===p.patientId} onChange={()=>choose(p)}/>
                  <span>{summary(p)}</span></label>
                <details><summary>View details</summary><Details values={p} compare={draft}/></details>
              </div>)}
              {group.nextCursor && <button className="secondary" onClick={()=>run(async()=>{
                const next=await matches(group.query,group.label,group.nextCursor!);
                setGroups(groups.map((g,i)=>i===index?{...next,items:[...g.items,...next.items]}:g));
              })}>Show more matches</button>}
            </div>;
          })}
          {groups.length>0 && !groups.some(g=>g.items.length) && <p role="status">No matching patients found.</p>}
          <label>Search other patients<input type="search" value={query} maxLength={254} autoComplete="off"
            placeholder="Name, phone, email or patient ID" onChange={e=>setQuery(e.target.value)}
            onKeyDown={e=>{if(e.key==="Enter" && query.trim())search(true);}}/></label>
          <div className="upload-actions"><button className="secondary" disabled={!query.trim()} onClick={()=>search(true)}>Search</button>
            <button disabled={!choice} onClick={()=>go("link")}>Review link</button></div>
          <div className="upload-actions"><button className="secondary" disabled={!canCreate} onClick={()=>go("create")}>Create separate patient</button>
            <button className="secondary" onClick={()=>go("compare")}>Back to comparison</button></div>
        </>}
        {(step==="link" || step==="create") && <>
          <h3>From this upload · {id}</h3><Details values={draft}/>
          {step==="create" && <button className="secondary" onClick={()=>go("compare")}>Change details</button>}
          {step==="link" && choice?<><h3>Existing patient · {choice.patientId}</h3>
            <Details values={choice} compare={draft}/><p>Highlighted values differ. The stored identity and verification stay unchanged.</p></>:
            <p>A separate unverified patient will be created with a new ID.</p>}
          {moving && <label className="id-note"><input type="checkbox" checked={confirmed} onChange={e=>confirmMove(e.target.checked)}/>
            Move only {id} from {linked?.patientId} to {step==="create"?"a new patient":choice?.patientId}. Keep histories separate.</label>}
          {moving && card && <label className="id-note"><input type="checkbox" checked={detach} onChange={e=>setDetach(e.target.checked)}/>
            Detach this upload from {card.cardId}. The card, consultations and prior reviews stay with {linked?.patientId}.
            This upload will need a new card choice and clinical review.</label>}
          <div className="upload-actions"><button disabled={moving && (!confirmed || (!!card && !detach))} onClick={save}>{step==="link"?"Link to "+choice?.patientId:"Confirm new patient"}</button>
            <button className="secondary" onClick={()=>go("choose")}>Choose another patient</button>
            <button className="secondary" onClick={()=>leave(close)}>Decide later</button></div>
        </>}
        {linked && step==="linked" && <>
          <Link href={"/staff/patients/"+linked.patientId} prefetch={false}>View patient details →</Link>
          {continueCard && <div className="upload-actions"><button onClick={continueCard}>Continue to prescription card</button></div>}
          {card && <p>Attached to {card.cardId}. Correcting the patient link will detach only this upload.</p>}
          <div className="upload-actions"><button onClick={()=>go("compare")}>Correct link</button>
            <button className="secondary" onClick={()=>{
              setDraft({name:linked.name||"",phone:linked.phone||"",email:linked.email||""});go("edit");
            }}>Edit identity</button></div>
          {linked.verificationStatus==="unverified" && <button className="secondary" onClick={()=>go("review")}>Mark staff-reviewed</button>}
          {doctor && linked.verificationStatus!=="verified" && <button onClick={()=>go("verify")}>Verify identity</button>}
          <p>Prescription content remains unchanged.</p>
        </>}
        {linked && step==="edit" && <>
          {inputs}<p className="id-note">Saving changes resets identity to Unverified and requires fresh review. Prescription review stays unchanged.</p>
          <div className="upload-actions"><button disabled={!canCreate||!dirty} onClick={save}>Save identity</button>
            <button className="secondary" onClick={()=>leave(()=>{setDraft(source);markDirty(false);go("linked");})}>Cancel</button></div>
        </>}
        {(step==="review"||step==="verify") && linked && <>
          <p>Confirm you checked this patient’s identity. This action applies to the patient across uploads.</p>
          <div className="upload-actions"><button onClick={save}>{step==="review"?"Confirm staff review":"Confirm doctor verification"}</button>
            <button className="secondary" onClick={()=>go("linked")}>Cancel</button></div>
        </>}
        </fieldset>
        {saving.feedback}
        {busy && <p role="status">Please wait…</p>}
        {error && <div role="alert">{error==="404"?"Record unavailable. Return to the queue.":error==="409"?"This record may have changed. Check the current details.":
          (error==="422"||error==="400")?"Check the name, ten-digit mobile and email. Enter a name or mobile number.":"Could not complete the request. Your working details were kept."}
          {error!=="404" && error!=="422" && error!=="400" && <button disabled={busy} onClick={error==="409"?refresh:retry.current}>{error==="409"?"Reload and compare":"Retry"}</button>}</div>}
      </section>
    </div>
    {prompt}
  </>;
}
