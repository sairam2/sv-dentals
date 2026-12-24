"use client";
import { useEffect, useRef, useState } from "react";
import { decisions, levels, states, type Decision, type Level, type Staff, type Status } from "../access";

const tabs = {pending:"Pending requests",active:"Active",disabled:"Disabled",rejected:"Rejected"};
const descriptions = {
  view:"Search patients and view authorized records, original documents and processing status.",
  scan:"Includes View only. Upload prescriptions, correct identity, associate cards and review identity.",
  admin:"Includes Scan. Also edit clinical extraction and mark it staff-reviewed."
};
const impact = {
  approve:"This person will be able to sign in. Inform them directly.",
  reject:"The applicant will have no workspace access.",
  reopen:"Return this request to Pending for review. Access stays blocked.",
  change:"All current sessions will end. The receptionist must sign in again.",
  disable:"All current sessions will end and sign-in will be blocked.",
  enable:"This receptionist can sign in again with the selected permission."
};
function date(text:string){
  return new Date(text).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";
}
function checkAuth(response:Response){
  if (response.status===401 || response.status===403) {
    location.replace(response.status===401?"/staff/expired":"/staff/denied");
    return false;
  }
  return true;
}

export default function Directory(){
  const [rows,setRows]=useState<Staff[]>([]);
  const [counts,setCounts]=useState<Partial<Record<Status,number>>>({});
  const [pages,setPages]=useState<string[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const cursor=pages.at(-1);
  const [tab,setTab]=useState<Status>("pending");
  const [query,setQuery]=useState("");
  const [person,select]=useState<Staff>();
  const [version,refresh]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    const params=new URLSearchParams({status:tab});
    if(query.trim()) params.set("q",query.trim());
    if(cursor) params.set("cursor",cursor);
    const timer=setTimeout(()=>{
    fetch("/api/v1/users?"+params,{cache:"no-store",signal:controller.signal})
      .then(async response=>{
        if (!checkAuth(response)) return;
        if (!response.ok) throw Error();
        const data=await response.json();
        if (!controller.signal.aborted) {
          setRows(data.items);
          setCounts(data.counts);
          setNext(data.nextCursor);
          setLoading(false);
        }
      }).catch(()=>{if (!controller.signal.aborted) setError("Unable to load staff access. Check your connection.");});
    },query.trim()?250:0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[version,tab,query,cursor]);

  function reload(){
    select(undefined);setError("");setLoading(true);setPages([]);refresh(v=>v+1);
  }
  if (error) return <section role="alert">{error}<button onClick={reload}>Refresh list</button></section>;
  if (person) return <Review person={person} back={()=>select(undefined)} failed={setError}
    saved={action=>{
      setTab(decisions[action][1]);setQuery("");
      setNotice(person.name+" · Access updated. "+impact[action]);reload();
    }}/>;
  return <section>
    <small>Doctor workspace</small><h1>Staff access</h1>
    <p>Review receptionist requests and manage permissions. Only active accounts can sign in.</p>
    {notice && <p className="notice" role="status">{notice}</p>}
    <div className="filters">{states.map(state=><button key={state} aria-pressed={state===tab}
      onClick={()=>{setTab(state);setNotice("");reload();}}>{tabs[state]} ({counts[state]??0})</button>)}</div>
    <label>Search by name or email<input type="search" maxLength={254} value={query}
      onChange={e=>{setQuery(e.target.value);setPages([]);setLoading(true);}}/></label>
    {loading ? <p role="status">Loading staff access…</p> :
    !rows.length ? <p role="status">{cursor?"No more accounts on this page.":query.trim()?"No matching receptionist accounts.":"No "+tab+" receptionist accounts."}</p> :
    <table><thead><tr><th>Receptionist</th><th>Requested</th><th>Status</th><th>Permission</th><th>Action</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.id}>
      <td><strong>{row.name}</strong><br/>{row.email}</td>
      <td>{date(row.createdAt)}</td><td><span className={"badge "+tab}>{tab}</span></td>
      <td>{row.permission?levels[row.permission]:"No access"}</td>
      <td><button onClick={()=>{select(row);setNotice("");window.scrollTo(0,0);}}>{tab==="pending"?"Review request":"Manage access"}</button></td>
    </tr>)}</tbody></table>}
    {!loading && (cursor || next) && <nav className="filters" aria-label="Receptionist pages">
      <button disabled={!cursor} onClick={()=>{setLoading(true);setPages(p=>p.slice(0,-1));}}>Previous</button>
      <span role="status">Page {pages.length+1}</span>
      <button disabled={!next} onClick={()=>{if(next){setLoading(true);setPages(p=>[...p,next]);}}}>Next</button>
    </nav>}
  </section>;
}

function Review({person,back,failed,saved}:{person:Staff;back:()=>void;failed:(message:string)=>void;saved:(action:Decision)=>void}){
  const [level,choose]=useState<Level>();
  const [confirmed,confirmIdentity]=useState(false);
  const [action,setAction]=useState<Decision>("approve");
  const [busy,setBusy]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const pending=person.status==="pending";
  const active=person.status==="active";
  const primary=pending?"approve":active?"change":person.status==="disabled"?"enable":"reopen";
  function ask(next:Decision){
    setAction(next);
    dialog.current?.showModal();
  }
  async function save(){
    if(busy) return;
    setBusy(true);
    try {
      const response=await fetch("/api/v1/users/"+person.id,{method:"PATCH",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,revision:person.revision,permission:level,confirmed})});
      if(!checkAuth(response)) return;
      if(response.status===409) return failed("This account has already changed. Refresh to see its current status.");
      if(!response.ok) throw Error();
      saved(action);
    } catch {failed("Unable to confirm the change. Refresh and check the current status before retrying.");}
  }
  return <section>
    <button className="secondary" onClick={back}>← Back to staff access</button>
    <h1>{pending?"Review receptionist request":"Manage receptionist access"}</h1>
    <div className="notice"><span className={"badge "+person.status}>{person.status}</span>
      <h2>{person.name}</h2>{person.email}<br/>Requested {date(person.createdAt)}
      {person.updatedAt && <div>Last change · {date(person.updatedAt)} · {person.changedBy}</div>}
    </div>
    {pending && <label className="choice"><input type="checkbox" checked={confirmed} onChange={e=>confirmIdentity(e.target.checked)}/>I confirmed this applicant’s name and staff email with the clinic team.</label>}
    {primary!=="reopen" && <fieldset><legend>Permission level</legend>
      <p>Only doctors can verify records and manage staff.</p>
      {(Object.keys(levels) as Level[]).map(key=><label className="choice" key={key}>
        <input type="radio" name="level" checked={level===key} onChange={()=>choose(key)}/>
        <span><strong>{levels[key]}</strong>{descriptions[key]}</span>
      </label>)}
    </fieldset>}
    {active && <div className="compare"><div>Current<strong>{person.permission && levels[person.permission]}</strong></div>
      <div>Selected<strong>{level?levels[level]:"Choose a level"}</strong></div></div>}
    <div className="actions">
      {(pending||active) && <button className="danger" onClick={()=>ask(pending?"reject":"disable")}>{pending?"Reject request":"Disable access"}</button>}
      <button disabled={primary!=="reopen" && (!level || (pending&&!confirmed) || (active&&level===person.permission))}
        onClick={()=>ask(primary)}>{decisions[primary][2]}</button>
    </div>
    <dialog ref={dialog} aria-labelledby="decision" onCancel={e=>{if(busy)e.preventDefault();}}>
      <h2 id="decision">{decisions[action][2]}?</h2>
      <strong>{person.name}</strong><br/>{person.email}
      {decisions[action][1]==="active" && level && <p>{levels[level]}</p>}
      <p>{impact[action]}</p>
      <div className="actions"><button className="secondary" disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button disabled={busy} onClick={save}>{busy?"Saving…":decisions[action][2]}</button></div>
    </dialog>
  </section>;
}
