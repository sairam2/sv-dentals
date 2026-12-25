"use client";
import {createContext,useContext,useEffect,useState,useRef} from "react";
import {warnDraft} from "../access-loss";
import {usePathname} from "next/navigation";
import {transfer,UploadError,type Progress} from "./transfer";
import {pageLabel,type Receipt} from "./shared";

type Job=Progress & {actor:string;files:File[];key:string;error?:string;retryAt?:number;replacePage?:boolean;receipt?:Receipt};
type Draft={actor:string;files:File[];index:number};
type Controller={
  queue:{filter:string;pages:string[]};
  setQueue:(queue:{filter:string;pages:string[]})=>void;
  job:Job|null;
  draft:Draft|null;
  edit:(draft:Draft|null)=>void;
  start:(actor:string,files:File[],key?:string)=>void;
  clear:()=>void;
};
const Context=createContext<Controller|null>(null);
export function useTransfers(){return useContext(Context)!;}

export function Transfers({children}:{children:React.ReactNode}){
  const [queue,setQueue]=useState({filter:"",pages:[""]});
  const [job,setJob]=useState<Job|null>(null);
  const [draft,edit]=useState<Draft|null>(null);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>{
    function clearPrivateData(){
      active.current?.abort();
      setJob(null);
      edit(null);
      setQueue({filter:"",pages:[""]});
    }
    window.addEventListener("staff-access-ended",clearPrivateData);
    return ()=>{
      window.removeEventListener("staff-access-ended",clearPrivateData);
      active.current?.abort();
    };
  },[]);
  useEffect(()=>{
    if(!draft && (!job || job.receipt)) return;
    const warn=warnDraft;
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[job,draft]);
  async function start(actor:string,files:File[],key?:string){
    if(active.current || (key && job?.key===key && (job.retryAt??0)>Date.now())) return;
    const controller=new AbortController();
    active.current=controller;
    const token=key??crypto.randomUUID();
    const base={actor,files,key:token};
    edit(null);
    setJob({...base,saved:[],step:key?"Checking upload status":"Preparing pages"});
    try {
      const receipt=await transfer(files,token,controller.signal,state=>setJob({...base,...state}));
      if(!controller.signal.aborted)setJob({...base,files:[],saved:[],step:"Uploaded",receipt,uploadId:receipt.uploadId});
    } catch(error){
      if(!controller.signal.aborted) setJob(current=>current && {...current,step:error instanceof UploadError && error.retryAt?"Upload limit reached":"Upload interrupted",
        retryAt:error instanceof UploadError?error.retryAt:undefined,
        replacePage:error instanceof UploadError && error.replacePage,
        error:error instanceof UploadError?error.message:"Check your connection and retry. Confirmed pages will not be duplicated."});
    } finally {active.current=null;}
  }
  return <Context.Provider value={{queue,setQueue,job,draft,edit,start,clear:()=>{if(!active.current)setJob(null);}}}>{children}</Context.Provider>;
}

export function UploadHeading({description=false}:{description?:boolean}){
  const {job,draft}=useTransfers();
  const path=usePathname();
  if(path==="/staff/uploads") return description?"Track saved originals, text extraction and items needing staff attention.":"Processing and review queue";
  if(job?.receipt) return description?"Processing happens separately after upload.":"Prescription uploaded";
  if(job?.error) return description?"Keep this tab open to resume.":job.step;
  if(job) return description?"Keep this screen open until the upload is confirmed.":"Uploading "+pageLabel(job.files.length);
  if(draft) return description?"Check clarity and corners before uploading this prescription card.":"Review pages";
  return description?"Keep all four corners in view and avoid glare.":"Capture prescription";
}
