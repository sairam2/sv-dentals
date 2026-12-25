import { redirect } from "next/navigation";
import Link from "next/link";
import { session } from "../auth";
import { logout } from "../actions";
import { can } from "../access";
import { Retry } from "../dashboard/account-link";
import Guard from "../guard";
import Directory from "./directory";
import "./access.css";

export const metadata = {title:"Staff access"};

export default async function StaffAccess(){
  const actor = await session().catch(()=>undefined);
  if (actor === undefined) return <section>Unable to verify access. <Retry/></section>;
  if (!actor) redirect("/staff/expired");
  if (!can(actor,"manageStaff")) redirect("/staff/denied");
  return <Guard id={actor.id} draftExpiry={actor.expiresAt}><div className="workspace access">
    <aside>
      <strong>Staff workspace</strong>
      <Link href="/staff/dashboard">← Dashboard</Link>
      <Link aria-current="page" href="/staff/users">Staff access</Link>
      <details><summary>{actor.name}</summary>Doctor</details>
      <form action={logout}><button>Sign out</button></form>
    </aside>
    <Directory/>
  </div></Guard>;
}
