import Link from "next/link";
import {clinicContent} from "../content";
import "./staff.css";
import { SearchMemory } from "./patients/search-memory";

export const metadata={title:"Staff portal",robots:{index:false,follow:false},referrer:"no-referrer" as const};

export default function Layout({children}:{children:React.ReactNode}) {
  return <div className="staff">
    <header><span aria-hidden="true">✚</span><strong>{clinicContent.name}<small>{clinicContent.location}</small></strong>
    <Link href="/">← Public site</Link></header>
    <main><SearchMemory>{children}</SearchMemory></main>
  </div>;
}
