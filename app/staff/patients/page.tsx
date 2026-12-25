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
import "./history.css";

export const metadata={title:"Patient search"};

export default async function Patients({params}:{params:Promise<{id?:string;cardId?:string}>}) {
  const user=await session().catch(()=>undefined);
  if (user===undefined) return <section role="alert">Unable to verify access.<Retry/></section>;
  if (!user) redirect((await cookies()).has("clinic_session")?"/staff/expired":"/staff/login");
  if (!can(user,"read")) redirect("/staff/denied");
  const {id,cardId}=await params;
  const requests=can(user,"manageStaff")
    ? await staffTotals(await database()).then(c=>c.pending??0).catch(()=>null) : null;
  return <Workspace patients user={user} requests={requests}
    title={cardId?"Prescription card":id?"Patient history":"Patient search"}
    description={id?"Consultations and private originals":"Look up existing patients by name, mobile number, patient ID or email."}>
    <div className="patient-private">{id ? <Details key={JSON.stringify([user.id,id,cardId])} id={id} cardId={cardId}
      capture={can(user,"upload")} clinical={can(user,"editClinical")}/> : <Search key={user.id} actor={user.id}/>}</div>
  </Workspace>;
}
