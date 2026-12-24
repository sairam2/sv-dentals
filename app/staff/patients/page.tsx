import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can } from "../access";
import { session } from "../auth";
import { database } from "../store.mjs";
import { staffTotals } from "../totals";
import Workspace from "../dashboard/workspace";
import { Retry } from "../dashboard/account-link";
import { Details, Search } from "./records";
import "./patients.css";

export const metadata={title:"Patient search"};

export default async function Patients({params}:{params:Promise<{id?:string}>}) {
  const user=await session().catch(()=>undefined);
  if (user===undefined) return <section role="alert">Unable to verify access.<Retry/></section>;
  if (!user) redirect((await cookies()).has("clinic_session")?"/staff/expired":"/staff/login");
  if (!can(user,"read")) redirect("/staff/denied");
  const {id}=await params;
  const requests=can(user,"manageStaff")
    ? await staffTotals(await database()).then(c=>c.pending??0).catch(()=>null) : null;
  return <Workspace patients user={user} requests={requests}
    title={id?"Patient details":"Patient search"}
    description={id?"Read-only patient identity and contact details":"Look up existing patients by name, mobile number, patient ID or email."}>
    {id ? <Details key={id} id={id}/> : <Search key={user.id} actor={user.id}/>}
  </Workspace>;
}
