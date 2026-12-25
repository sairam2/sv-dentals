"use client";
import {useState} from "react";
import {blankMedicine,scope,statuses,type Visit,type Field,type Stamp} from "./clinical";
import {uploadTime} from "./shared";

function Attribution({stamp}:{stamp:Stamp}){
  return <p>{statuses[stamp.status]} · {stamp.name} · {uploadTime(stamp.at)}
    {stamp.unresolved.length>0 && <> · {stamp.unresolved.length} unresolved ({stamp.unresolved.join(", ")})</>}</p>;
}

type Log={action:string;at:string;name:string;revision:number;unresolved:string[]};
type History={items:Log[];next:number|null};
const actions:Record<string,string>={"card.review":"Staff-reviewed","card.verify":"Doctor-verified","card.correct":"Corrections saved"};

function HistoryPanel({read}:{read:(cursor?:number)=>Promise<History>}){
  const [result,setResult]=useState<History>();
  const [loading,setLoading]=useState(false);
  const [failed,setFailed]=useState(false);
  async function load(){
    setLoading(true);setFailed(false);
    try{
      const page=await read(result?.next??undefined);
      setResult({...page,items:[...(result?.items??[]),...page.items]});
    }catch{setFailed(true);}
    finally{setLoading(false);}
  }
  return <details onToggle={e=>{if(e.currentTarget.open && !result && !loading)void load();}}>
    <summary>View review history</summary>
    {loading && <p role="status">Loading review history…</p>}
    {result?.items.length===0 && <p>No reviews or corrections yet.</p>}
    {result?.items.map(event=><div key={event.revision} className="id-card">
      <strong>{actions[event.action]} · Revision {event.revision}</strong>
      <p>{event.name} · {uploadTime(event.at)}</p>
      {!!event.unresolved.length && <p>Unreadable · {event.unresolved.join(", ")}</p>}
    </div>)}
    {failed && <p role="alert">Could not load review history.</p>}
    {(failed || result?.next!=null) && <button className="secondary" disabled={loading} onClick={load}>{failed?"Retry":"Earlier changes"}</button>}
  </details>;
}

export default function Consultation({visit,draft,change,previous,edit,doctor,patient,save,done,readHistory}:{
  readHistory:(cursor?:number)=>Promise<History>;
  visit:Visit;draft?:Field[];previous?:Field[];change:(values?:Field[])=>void;edit:boolean;doctor:boolean;
  patient:string;save:(payload:{action:string;[key:string]:unknown})=>void;done:()=>void;
}){
  const [confirm,setConfirm]=useState("");

  const fields=draft??visit.fields;
  const {readable,unresolved,absent}=scope(fields);
  const dirty=JSON.stringify(fields)!==JSON.stringify(visit.fields);
  function update(index:number,field:Field){
    const updated=fields.map((value,i)=>i===index?field:value);
    change(JSON.stringify(updated)===JSON.stringify(visit.fields)?undefined:updated);
  }
  function submit(action:string){
    save({action,visitRevision:visit.revision,consultationId:visit.consultationId,
      ...(action==="correct"?{fields}:{})});
  }
  const locked=!edit || !!confirm;
  return <>
    <h3>{visit.consultationId}</h3>
    <span className="id-status">{statuses[visit.status]}{visit.corrected?" · Saved corrections":""}</span>
    {visit.review && <Attribution stamp={visit.review}/>}
    {visit.previousReview && <div className="id-note">Previous review · Historical<Attribution stamp={visit.previousReview}/></div>}
    {previous && <details open><summary>Previous draft · Compare with latest saved values</summary>
      {previous.map(f=><p key={f.name}>{f.name} · {f.value||(f.unreadable?"Unreadable":"Not recorded")}</p>)}</details>}
    {fields.map((field,i)=><div className="clinical-field" key={field.name}>
      {locked?<p><strong>{field.name}</strong> · {field.value||(field.unreadable?"Unreadable":"Not recorded")}</p>:<>
        <label>{field.name}<input autoComplete="off" disabled={field.unreadable}
          placeholder={field.unreadable?"Unreadable":i===0?"DD/MM/YYYY or leave blank":"Not recorded"}
          maxLength={512} value={field.value??""} onChange={e=>update(i,{...field,value:e.target.value||null})}/></label>
        <label><input type="checkbox" checked={field.unreadable} onChange={e=>
          update(i,{...field,unreadable:e.target.checked,value:null})}/>Unreadable</label>
      </>}
    </div>)}
    {!locked && <>
      {fields.length<204 && <button className="secondary" onClick={()=>change([...fields,...blankMedicine(fields.length)])}>Add medicine line</button>}
      {dirty && visit.review && <p className="id-note">Saving changes reopens this consultation for review across all linked uploads. Patient identity stays unchanged.</p>}
      <div className="upload-actions"><button disabled={!dirty} onClick={()=>submit("correct")}>Save corrections</button>
        {draft && <button className="secondary" onClick={()=>change(undefined)}>Discard edits</button>}</div>
      {visit.status!=="verified" && <>
        {!readable.length && <p>Record at least one readable field before review.</p>}
        <div className="upload-actions">
          {visit.status!=="staff_reviewed" && <button className="secondary" disabled={dirty||!readable.length} onClick={()=>setConfirm("review")}>Mark staff-reviewed</button>}
          {doctor && <button disabled={dirty||!readable.length} onClick={()=>setConfirm("verify")}>Verify readable fields</button>}
        </div>
      </>}
    </>}
    {confirm && <div className="id-card">
      <strong>{patient} · {visit.consultationId}</strong>
      <p>Clinical extraction only · {readable.join(", ")}</p>
      <p>Unreadable · {unresolved.join(", ")||"None"}</p>
      <p>Not recorded · {absent.join(", ")||"None"}</p>
      <p>Only readable fields are covered. Reviewer and time are recorded automatically.</p>
      <div className="upload-actions"><button onClick={()=>submit(confirm)}>{confirm==="verify"?"Confirm doctor verification":"Confirm staff review"}</button>
        <button className="secondary" onClick={()=>setConfirm("")}>Return to corrections</button></div>
    </div>}
    <HistoryPanel read={readHistory}/>
    <div className="upload-actions"><button className="secondary" onClick={done}>View saved summary</button></div>
  </>;
}
