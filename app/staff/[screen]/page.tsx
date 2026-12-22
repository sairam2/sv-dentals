import {notFound} from "next/navigation";
import Link from "next/link";
import Form from "../form";
import {logout} from "../actions";

export default async function Page({params}:{params:Promise<{screen:string}>}) {
  const {screen}=await params;
  if (screen==="expired") return <section><h1>Sign-in required</h1><p>Your staff session has expired or been revoked.</p><Link href="/staff/login">Sign in again</Link></section>;
  if (screen==="denied") return <section><h1>Access not available</h1><p>Your staff role does not have permission to open this area.</p><Link href="/staff">Return to workspace</Link><form action={logout}><button>Switch account</button></form></section>;
  if (screen!=="login" && screen!=="signup" && screen!=="setup") notFound();
  return <Form key={screen} mode={screen}/>;
}
