import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { session } from "../auth";
import { can } from "../access";
import { staffTotals } from "../totals";
import { database } from "../store.mjs";
import Workspace from "../dashboard/workspace";
import { Retry } from "../dashboard/account-link";
import { UploadHeading } from "./transfers";
import Capture from "./capture";
import Queue from "./queue";
import Review from "./review";

export default async function UploadScreen({capture=false,id}:{capture?:boolean;id?:string}){
  const user=await session().catch(()=>undefined);
  if(user===undefined) return <section role="alert">Unable to verify access.<Retry/></section>;
  if(!user) redirect((await cookies()).has("clinic_session")?"/staff/expired":"/staff/login");
  const allowed=can(user,"upload");
  if(!can(user,"read")) redirect("/staff/denied");
  if(capture && !allowed) redirect("/staff/upload-required");
  const requests=can(user,"manageStaff")?await staffTotals(await database()).then(c=>c.pending??0).catch(()=>null):null;
  return <Workspace uploads user={user} requests={requests} title={id?"Prescription upload":<UploadHeading/>} description={id||<UploadHeading description/>}>
    <div className="upload-screen">{id?<Review key={id} id={id} allowed={allowed} edit={can(user,"editIdentity")}
      clinical={can(user,"editClinical")} doctor={can(user,"verify")}/>:capture?<Capture actor={user.id}/>:<Queue actor={user.id} allowed={allowed}/>}</div>
  </Workspace>;
}
