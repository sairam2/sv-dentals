"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "../dashboard/dashboard-icon";
import { useSearch } from "./search-memory";
import { History,type HistoryProps } from "./history";

type Patient={
  patientId:string; name:string|null; phone:string|null; email:string|null;
  verificationStatus:"verified"|"staff_reviewed"|"unverified";
};
type Page={items:Patient[];pageSize:number;nextCursor:string|null};

function RecordRequest<T>({path,query,children}:{path:string;query?:string;children:(value:T)=>React.ReactNode}) {
  const [result,setResult]=useState<T>();
  const [error,setError]=useState("");
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const request=new AbortController();
    async function load(){
      const response=await fetch("/api/v1/patients"+path,{
        cache:"no-store",signal:request.signal,
        headers:query?{"X-Patient-Query":encodeURIComponent(query)}:{}
      });
      if (request.signal.aborted) return;
      if (response.status===401 || response.status===403) {
        location.replace(response.status===401?"/staff/expired":"/staff/denied");
        return;
      }
      if ([400,404,409].includes(response.status)) return setError("unavailable");
      if (response.status===503 && (await response.json())?.code==="PATIENT_INDEX_PENDING") {
        if (!request.signal.aborted) setError("index");
        return;
      }
      if (!response.ok) throw Error();
      const data=await response.json();
      if (!request.signal.aborted) setResult(data);
    }
    load().catch(()=>{if (!request.signal.aborted) setError("connection");});
    return ()=>request.abort();
  },[path,query,attempt]);
  if (error==="unavailable") return <section role="alert"><h2>{query?"Check your search":"Patient record unavailable"}</h2>
    <p>{query?"Please enter a valid search.":"Return to results to choose another record."}</p></section>;
  if (error) return <section className="patient-message" role="alert">
    <h2>Unable to load {query?"search results":"patient details"}</h2>
    <p>{error==="index"?"Some patient records are not indexed yet. Ask your administrator to complete search setup, then retry.":"Check your connection and try again."}</p>
    <button onClick={()=>{setError("");retry(attempt+1);}}>Retry</button>
  </section>;
  if (!result) return <section role="status">{query?"Searching patient records…":"Loading patient details…"}</section>;
  return children(result);
}

function Badge({patient}:{patient:Patient}) {
  return <span className={"identity-badge "+patient.verificationStatus}>
    {patient.verificationStatus==="verified"?"Verified":patient.verificationStatus==="staff_reviewed"?"Staff-reviewed":"Unverified"}</span>;
}

function Results({page,actor,edit}:{page:Page;actor:string;edit:()=>void}) {
  const {search,save}=useSearch(actor);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    if (search?.selected) {
      const target=document.getElementById("record-"+search.selected);
      if (target) {
        window.scrollTo({top:search.scroll??0,behavior:"instant"});
        target.focus({preventScroll:true});
        return;
      }
    }
    heading.current?.focus();
  },[page,search?.selected,search?.scroll]);
  if (!search) return null;
  const {items,nextCursor}=page;
  const {cursors,query}=search;
  const offset=(cursors.length-1)*page.pageSize;
  const phones=items.map(p=>p.phone?.replace(/\D/g,"").replace(/^91(?=\d{10}$)/,"")).filter(Boolean);
  const shared=new Set(phones).size<phones.length || (offset>0 && /^\+?[\d\s().-]+$/.test(query) && phones.length>0);
  const range=(offset+1)+"–"+(offset+items.length);
  const navigate=(next:string[])=>save({actor,query,cursors:next});
  if (!items.length) return <section className="patient-message" role="status">
    <h2>No matching patients found</h2><p>Check the name, mobile number, patient ID or email and try again.</p>
    <button onClick={edit}>Edit search</button>
    {offset>0 && <button onClick={()=>navigate(cursors.slice(0,-1))}>Previous</button>}
  </section>;
  return <section className="patient-results">
    <h2 ref={heading} tabIndex={-1} aria-live="polite">{!offset && !nextCursor ?
      items.length+(items.length===1?" patient found":" patients found"):"Patients "+range}</h2>
    {shared && <p className="shared-number">Multiple patients share a mobile number. Check the name and patient ID before opening a record.</p>}
    <table><thead><tr>{["Patient name","Patient ID","Mobile number","Email","Verification","Action"].map(label=>
      <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{items.map(p=><tr key={p.patientId}>
        <th scope="row">{p.name||"Name not recorded"}</th>
        <td data-label="Patient ID">{p.patientId}</td>
        <td data-label="Mobile">{p.phone||"Mobile not recorded"}</td>
        <td data-label="Email">{p.email||"Email not provided"}</td>
        <td><Badge patient={p}/></td>
        <td><Link id={"record-"+p.patientId} prefetch={false} href={"/staff/patients/"+encodeURIComponent(p.patientId)}
          onNavigate={()=>save({...search,selected:p.patientId,scroll:window.scrollY})}
          aria-label={"View details for "+(p.name||"patient")+" "+p.patientId}>View details</Link></td>
      </tr>)}</tbody>
    </table>
    <div className="patient-pages">
      <span>Showing {range}{!nextCursor && " of "+(offset+items.length)}</span>
      <button disabled={!offset} onClick={()=>navigate(cursors.slice(0,-1))}>Previous</button>
      <button disabled={!nextCursor} onClick={()=>nextCursor && navigate([...cursors,nextCursor])}>Next</button>
    </div>
  </section>;
}

export function Search({actor}:{actor:string}) {
  const {search,save}=useSearch(actor);
  const [draft,setDraft]=useState(search?.query??"");
  const [invalid,setInvalid]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const input=useRef<HTMLInputElement>(null);
  function edit(){input.current?.focus();input.current?.select();}
  const cursor=search?.cursors.at(-1);
  return <>
    <section><form className="lookup patient-form" autoComplete="off" onSubmit={event=>{
      event.preventDefault();
      const query=draft.trim();
      setInvalid(!query);
      if (!query) {save(null);edit();return;}
      setAttempt(attempt+1);
      save({actor,query,cursors:[""]});
    }}>
      <label>Find a patient<span><Icon name="search"/><input type="search" ref={input} value={draft}
        placeholder="Name, mobile number, patient ID or email" maxLength={254} aria-invalid={invalid}
        onChange={event=>{setDraft(event.target.value);setInvalid(false);if(search)save(null);}}/></span></label>
      <button type="submit"><Icon name="search"/>Search</button>
      <button type="button" onClick={()=>{save(null);setDraft("");setInvalid(false);edit();}}>Clear</button>
      {invalid && <p role="alert">Enter a name, mobile number, patient ID or email to find a patient.</p>}
    </form></section>
    {search ? <RecordRequest<Page> key={JSON.stringify([search.query,cursor,attempt])}
      path={cursor?"?cursor="+cursor:""} query={search.query}>
      {page=><Results page={page} actor={actor} edit={edit}/>}
    </RecordRequest> : !invalid && <section className="patient-message">
      <Icon name="search"/><h2>Enter a name, mobile number, patient ID or email to find a patient.</h2>
      <p>Patient records stay hidden until you submit a search.</p>
    </section>}
  </>;
}

export function Details(props:HistoryProps) {
  const {id,cardId,capture}=props;
  return <>
    <div className="history-row">
      <Link className="patient-back" href={cardId?"/staff/patients/"+encodeURIComponent(id):"/staff/patients"} prefetch={false}>
        ← {cardId?"Back to patient":"Back to results"}</Link>
      {capture && <Link className="history-primary" href="/staff/uploads/new" prefetch={false}>Capture prescription</Link>}
    </div>
    <RecordRequest<Patient> path={"/"+encodeURIComponent(id)}>{p=>
      <><section className="patient-details">
        <small>{p.patientId}</small>
        <div><h2>{p.name||"Name not recorded"}</h2><Badge patient={p}/></div>
        <dl>
          <div><dt>Patient ID</dt><dd>{p.patientId}</dd></div>
          <div><dt>Verification state</dt><dd><Badge patient={p}/></dd></div>
          <div><dt>Mobile number</dt><dd>{p.phone||"Mobile not recorded"}</dd></div>
          <div><dt>Email</dt><dd>{p.email||"Email not provided"}</dd></div>
        </dl>
      </section><History {...props}/></>}
    </RecordRequest>
  </>;
}
