"use client";
import {denied} from "../access-loss";
import Link from "next/link";
import Identity,{type Attachment} from "./identity";
import CardReview from "./card-review";
import {useSearchParams} from "next/navigation";
import {useEffect,useState} from "react";
import {Badges,type Status} from "./badges";
import {pageLabel,uploadTime,type Receipt} from "./shared";

type Fields=Record<string,unknown> & {uncertain:string[]};
type Result={raw?:string;structured:{
  patient:Record<string,string|null>;uncertain:string[];blank:boolean;letterhead:string[];
  entries:(Fields & {medicines:Fields[]})[];
}};
type Detail=Receipt & Status & {attempts:number;enabled:boolean;limited:boolean;results?:Result[];patientId:string|null;associationVersion:number;cardId:string|null;attachment:Attachment|null};

async function checked(path:string,options?:RequestInit){
  const response=await fetch(path,{cache:"no-store",...options});
  if(denied(response)){
    throw Error("access");
  }
  if(!response.ok) throw Error(String(response.status));
  return response;
}

function Values({fields,keys}:{fields:Fields;keys:string[]}){
  return <dl>{keys.map(key=><div key={key}><dt>{key}</dt><dd>{fields.uncertain.includes(key)?
    <em>Unreadable</em>:typeof fields[key]==="string"?fields[key]:<span>Not recorded</span>}</dd></div>)}</dl>;
}

function Extracted({result}:{result:Result}){
  const {structured:s,raw}=result;
  return <div className="ocr-fields">
    <h2>Original machine-read text · Check against original</h2>
    <p>Saved consultation corrections appear on the prescription card.</p>
    {s.blank && <p role="status">Unreadable page. No text was detected.</p>}
    <h3>Patient details</h3>
    <Values fields={{...s.patient,uncertain:s.uncertain}} keys={["name","mobile","email"]}/>
    <h3>Clinic letterhead and other contacts</h3>
    <p>{s.letterhead.join(" · ")||"Not recorded"}</p>
    {!s.entries.length && <p>No consultation entries detected.</p>}
    {s.entries.map((entry,i)=><article key={i}>
      <h3>Entry {i+1}</h3>
      <Values fields={entry} keys={["date","observations","diagnosis"]}/>
      {(entry.medicines.length?entry.medicines:[{uncertain:[]}]).map((medicine,j)=>
        <Values key={j} fields={medicine} keys={["medicine","dose","frequency","duration"]}/>)}
      <Values fields={entry} keys={["notes"]}/>
    </article>)}
    {raw!==undefined && <details><summary>Raw transcription</summary><pre>{raw||"No text detected"}</pre></details>}
    <p>Read-only preview · Clinical verification is a separate step.</p>
  </div>;
}

function Original({src,page}:{src:string;page:number}){
  const [url,setUrl]=useState<string>();
  const [zoom,setZoom]=useState(false);
  const [missing,setMissing]=useState(false);
  const [attempt,reload]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    let objectUrl:string;
    checked(src,{signal:controller.signal}).then(r=>r.blob()).then(blob=>{
      if(controller.signal.aborted) return;
      objectUrl=URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(e=>{if(!controller.signal.aborted){setMissing(e.message==="404");setUrl("");}});
    return ()=>{controller.abort();if(objectUrl) URL.revokeObjectURL(objectUrl);};
  },[src,attempt]);
  if(url===undefined) return <p role="status">Loading original…</p>;
  if(!url) return <div role="alert"><p>{missing?"Record unavailable. Check your access or return to uploads.":"Unable to load the original. Check your connection."}</p>
    <button onClick={()=>{setUrl(undefined);reload(attempt+1);}}>Retry</button><Link href="/staff/uploads">Back to uploads</Link></div>;
  return <div className="ocr-original">
    <div className="upload-row"><h2>Original</h2><button className="secondary" aria-pressed={zoom}
      onClick={()=>setZoom(!zoom)}>{zoom?"Fit page":"Zoom in"}</button></div>
    <div className={"page-preview"+(zoom?" magnified":"")} tabIndex={0}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={"Saved prescription, page "+page} onError={()=>setUrl("")}/>
    </div>
  </div>;
}

export default function Review({id,allowed,edit,doctor,clinical}:{id:string;allowed:boolean;edit:boolean;doctor:boolean;clinical:boolean}){
  const [cards,showCards]=useState(false);
  const [matching,match]=useState(false);
  const base="/api/v1/uploads/"+id;
  const filter=useSearchParams().get("filter");
  const back="/staff/uploads"+(filter?"?filter="+encodeURIComponent(filter):"")+"#"+id;
  const [item,setItem]=useState<Detail>();
  const [error,setError]=useState("");
  const [version,reload]=useState(0);
  const [busy,setBusy]=useState(false);
  const [page,select]=useState(1);
  const [tab,setTab]=useState("Original");
  useEffect(()=>{
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    async function load(){
      try{
        const data:Detail=await (await checked(base+"/extraction",{signal:controller.signal})).json();
        if(controller.signal.aborted) return;
        setItem(data);
        setBusy(false);
        if(data.processingStatus==="processing" && data.enabled) timer=setTimeout(load,5000);
      }catch(e){
        if(!controller.signal.aborted){
          setBusy(false);
          setError(e instanceof Error && e.message==="404"?"Record unavailable":"Unable to refresh status");
        }
      }
    }
    load();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[base,version]);
  async function retry(attempts:number){
    setBusy(true);
    try{
      await checked(base+"/extraction/retry",{method:"POST",headers:{"X-OCR-Attempt":String(attempts)}});
    }catch(e){
      if(!(e instanceof Error && ["409","429"].includes(e.message))){
        setError("Unable to confirm extraction request");
        setBusy(false);
        return;
      }
    }
    reload(version+1);
  }
  const failed=item?.processingStatus==="failed";
  const reading=item?.processingStatus==="processing";
  const result=item?.results?.[page-1];
  function leaveCards(identity=false){
    showCards(false);match(identity);setItem(undefined);reload(version+1);
  }
  if(cards && item?.results) return <CardReview id={id} back={back} doctor={doctor} edit={clinical} attach={edit}
    pages={item.results} Original={Original} close={()=>leaveCards()} identity={()=>leaveCards(true)}/>;
  if(matching && edit && item) return <Identity id={id} back={back} doctor={doctor}
    attachment={item.attachment} continueCard={result?()=>showCards(true):undefined}
    current={item.patientId} version={item.associationVersion} machine={result?.structured.patient}
    count={item.pageCount} page={page} select={select}
    original={<Original key={page} page={page} src={base+"/original?page="+page}/>}
    close={()=>{match(false);setItem(undefined);reload(version+1);}}/>;
  return <>
    <Link href={back} prefetch={false}>← Back to uploads</Link>
    {error?<section role="alert"><h2>{error}</h2><button onClick={()=>{setError("");reload(version+1);}}>Reload status</button></section>:
      !item?<section role="status">Loading processing status…</section>:<>
      <section className="ocr-summary" aria-live="polite">
        <h2>{failed?"Failure and recovery":result?"Review extracted text":"Processing status"}</h2>
        <p>{pageLabel(item.pageCount)} · {item.uploadedBy} · {uploadTime(item.createdAt)}</p>
        <Badges row={item}/>
        {item.patientId && <p>Linked to <Link prefetch={false} href={"/staff/patients/"+item.patientId}>{item.patientId}</Link></p>}
        <div className="upload-actions">
          {edit && <button className="secondary" onClick={()=>match(true)}>Review identity</button>}
          {result && item.patientId && (edit || item.cardId) && <button onClick={()=>showCards(true)}>
            {item.cardId?"View prescription card · "+item.cardId:"Choose prescription card"}</button>}
        </div>
        {result && !item.patientId && edit && <p>Review identity and link a patient before choosing a prescription card.</p>}
        {reading && item.enabled?<><progress aria-label="Reading prescription"/><p>You can leave this screen. Processing will continue.</p></>:
          !result && <>
            {failed && <p>Your original is saved. You do not need to upload it again.</p>}
            {!item.enabled?<p>Text extraction is switched off.</p>:item.limited?<div className="recovery-note"><h3>Text extraction paused</h3>
                <p>Your original pages are saved. The clinic reached its monthly page limit. Try extraction again next month (UTC).</p>
                <Link href={back} prefetch={false}>View uploads</Link></div>:
              item.attempts>=3?<p>Retry limit reached. Contact a doctor for review.</p>:
              allowed?<button disabled={busy} onClick={()=>retry(item.attempts)}>{busy?"Requesting extraction…":failed?"Retry extraction":"Start extraction"}</button>:
              <p>View only · Ask upload staff to start or retry extraction.</p>}
          </>}
        <div className="upload-actions">
          <button className="secondary" disabled={page===1} onClick={()=>select(page-1)}>Previous</button>
          <strong>Page {page} of {item.pageCount}</strong>
          <button className="secondary" disabled={page===item.pageCount} onClick={()=>select(page+1)}>Next</button>
        </div>
      </section>
      {result && <div className="ocr-tabs">{["Original","Extracted"].map(label=>
        <button key={label} aria-pressed={tab===label} className={tab===label?"":"secondary"} onClick={()=>setTab(label)}>{label}</button>)}</div>}
      <section className={result?"review-pages ocr-review "+tab:"ocr-review"}>
        <Original key={page} page={page} src={base+"/original?page="+page}/>
        {result && <Extracted key={"fields"+page} result={result}/>}
      </section>
    </>}
  </>;
}
