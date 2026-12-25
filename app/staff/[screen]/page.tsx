import {notFound} from "next/navigation";
import Link from "next/link";
import Form from "../form";
import {sessionState} from "../auth";
import {Retry} from "../dashboard/account-link";

export default async function Page({params}:{params:Promise<{screen:string}>}) {
  const {screen}=await params;
  if(["expired","changed","denied","upload-required"].includes(screen)){
    const state=await sessionState().catch(()=>undefined);
    if(!state)return <section className="recovery"><h1>Unable to verify access</h1>
      <p>We could not check your permission. No private content is shown.</p><Retry/></section>;
    const changed=state.changed || screen==="changed";
    if(!state.user || screen==="expired" || changed)return <section className="recovery">
      <h1>{changed?"Your access has changed.":"Your session has expired."}</h1>
      <p>{changed?"Sign in again.":"Sign in again to continue."}</p>
      <Link className="recovery-action" href="/staff/login" autoFocus>Sign in again</Link></section>;
    const upload=screen==="upload-required";
    return <section className="recovery"><h1>{upload?"Upload permission required":"Access denied"}</h1>
      <p>{upload?"Your current role can view uploads and patient history.":"Your role does not have permission to open this area."}</p>
      <Link className="recovery-action" href={upload?"/staff/uploads":"/staff/dashboard"} autoFocus>
        {upload?"View uploads":"Back to dashboard"}</Link></section>;
  }
  if (screen!=="login" && screen!=="signup" && screen!=="setup") notFound();
  return <Form key={screen} mode={screen}/>;
}
