"use client";
import {useActionState,useState,useEffect} from "react";
import Link from "next/link";
import {invitationName,submit} from "./actions";

const messages:Record<string,string[]>={
  pending:["Pending approval","New receptionist requests require a clinic doctor’s approval before sign-in. If you already have an account, sign in or contact your administrator."],
  invalid:["Invitation unavailable","This link is invalid, expired or already used. Ask your administrator for a new invitation."],
  denied:["Access not available","Your account is inactive. Contact the clinic administrator for help."],
  complete:["Setup complete","Your doctor account is ready. Sign in with your staff email and password."]
};

export default function Form({mode}:{mode:"login"|"signup"|"setup"}) {
  const [message, action, busy]=useActionState(submit.bind(null,mode),"");
  const [show,setShow]=useState(false);
  const [invite,setInvite]=useState<{name:string|null,token:string}>();
  const login=mode==="login", setup=mode==="setup";
  useEffect(()=>{
    if (!setup) return;
    const token=location.hash.slice(1);
    invitationName(token).then(name=>setInvite({name,token})).catch(()=>setInvite({name:"",token}));
  },[setup]);
  if(setup && !invite) return <section role="status">Checking your invitation…</section>;
  if(invite?.name==="") return <section role="alert">Unable to check invitation. <button onClick={()=>location.reload()}>Retry</button></section>;
  const result=messages[invite?.name===null?"invalid":message];
  if(result) return <section role="status"><h1>{result[0]}</h1><p>{result[1]}</p><Link href="/staff/login">Back to staff sign-in</Link></section>;
  const title=login?"Staff sign-in":setup?"Complete doctor account setup":"Request staff access";
  return <section>
    <small>{login?"Staff portal":setup?"Invitation-only setup":"Receptionist access request"}</small>
    <h1>{title}</h1>
    <p>{login?"Sign in to access the clinic staff workspace.":setup?invite?.name+" · Doctor":"A clinic doctor reviews every request before granting access."}</p>
    <form action={action}>
      {setup?<input type="hidden" name="invite" value={invite?.token}/>:<>
        {!login && <label>Full name<input name="name" autoComplete="name" required maxLength={100}/></label>}
        <label>Staff email<input type="email" name="email" autoComplete="username" required maxLength={254}/></label>
      </>}
      {(login?["password"]:["password","confirm"]).map(key=><label key={key}>{key==="password"?"Password":"Confirm password"}
        <input type={show?"text":"password"} name={key} autoComplete={login?"current-password":"new-password"} required minLength={login?1:15} maxLength={128}/>
      </label>)}
      {!login && <span>Use 15–128 characters.</span>}
      <label className="reveal"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Show password</label>
      {message && <div role="alert">{message}</div>}
      <button disabled={busy}>{busy?"Please wait…":login?"Sign in":setup?"Complete account setup":"Submit request"}</button>
    </form>
    {login?<><Link href="/staff/signup">Request staff access</Link><details><summary>Account help</summary>Contact your clinic administrator for password help or a doctor invitation.</details></>:<Link href="/staff/login">Back to staff sign-in</Link>}
  </section>;
}
