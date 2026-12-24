import Link from "next/link";
import {redirect} from "next/navigation";
import {cookies} from "next/headers";
import {session} from "./auth";
import {logout} from "./actions";
import Guard from "./guard";

export default async function Workspace(){
  const user=await session().catch(()=>undefined);
  if(user===undefined) return <section>Unable to verify access. <Link href="/staff">Retry</Link></section>;
  if(!user) redirect((await cookies()).has("clinic_session")?"/staff/expired":"/staff/login");
  return <Guard id={user.id}><div className="workspace">
    <aside><strong>Staff workspace</strong><Link href="/staff" aria-current="page">Workspace home</Link>
    <details><summary>Account</summary>{user.name} · {user.role}</details>
    <form action={logout}><button>Sign out</button></form></aside>
    <section><small>{user.role} workspace</small><h1>Welcome to the clinic</h1><p>Signed in as {user.name}</p>
      {user.role==="doctor" && <Link href="/staff/users" prefetch={false}>Staff access →</Link>}
    </section>
  </div></Guard>;
}
