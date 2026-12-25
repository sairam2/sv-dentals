"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Icon from "../dashboard/dashboard-icon";

type Search = {actor:string; query:string; cursors:string[]; selected?:string; scroll?:number};
const Context=createContext<{search:Search|null; save:(value:Search|null)=>void}|null>(null);

// Never persist contact details in URLs, local storage or navigation history.
export function SearchMemory({children}:{children:React.ReactNode}) {
  const [search,save]=useState<Search|null>(null);
  useEffect(()=>{
    const clear=()=>save(null);
    window.addEventListener("staff-access-ended",clear);
    return ()=>window.removeEventListener("staff-access-ended",clear);
  },[]);
  const path=usePathname();
  const [previous,setPrevious]=useState(path);
  if (previous!==path) {
    setPrevious(path);
    if (!path.startsWith("/staff/patients")) save(null);
  }
  return <Context.Provider value={{search,save}}>{children}</Context.Provider>;
}

export function useSearch(actor:string) {
  const {search,save}=useContext(Context)!;
  return {search:search?.actor===actor ? search : null,save};
}

export function DashboardLookup({actor,capture}:{actor:string;capture:boolean}) {
  const {save}=useSearch(actor);
  const router=useRouter();
  return <section aria-label="Patient search and prescription capture">
    <form className="lookup" method="post" autoComplete="off" onSubmit={event=>{
      event.preventDefault();
      const query=String(new FormData(event.currentTarget).get("query")).trim();
      save(query ? {actor,query,cursors:[""]} : null);
      router.push("/staff/patients");
    }}>
      <label>Find a patient<span><Icon name="search"/><input name="query" maxLength={254} type="search"
        placeholder="Name, phone, patient ID or email"/></span></label>
      <button type="submit"><Icon name="search"/>Search</button>
      {capture && <button type="button" onClick={()=>router.push("/staff/uploads/new")}><Icon name="camera"/>Capture or upload prescription</button>}
    </form>
  </section>;
}
