import Link from "next/link";
import { clinicContent } from "../../content";
import { levels, validLevel, can } from "../access";
import { logout } from "../actions";
import type { session } from "../auth";
import Guard from "../guard";
import Icon from "./dashboard-icon";
import AccountLink from "./account-link";
import "./dashboard.css";

const home="/staff/dashboard";
function SignOut(){
  return <form action={logout}><button><Icon name="logout"/>Sign out</button></form>;
}


export default function Workspace({user,requests,patients=false,title,description,children}:{
  user:NonNullable<Awaited<ReturnType<typeof session>>>;
  requests?:number|null; patients?:boolean; title:string; description:string; children:React.ReactNode;
}) {
  const doctor=can(user,"manageStaff");
  const role = doctor ? "Doctor" : validLevel(user.permission) ? levels[user.permission] : "Receptionist";

  return <Guard id={user.id}><div className="dashboard">
    <aside>
      <div className="clinic-brand"><Icon name="clinic"/><strong>{clinicContent.name}<small>Triplicane, Chennai</small></strong></div>
      <nav aria-label="Staff navigation">
        <Link href={home} aria-current={patients?undefined:"page"}><Icon name="dashboard"/>Dashboard</Link>
        <Link href="/staff/patients" prefetch={false} aria-current={patients?"page":undefined}><Icon name="search"/>Patients</Link>
        {doctor && <Link href="/staff/users" prefetch={false}><Icon name="staff"/>Staff access
          {requests!=null && <b aria-label={requests+" pending requests"}>{requests}</b>}</Link>}
        <AccountLink/>
      </nav>
      <SignOut/>
    </aside>
    <div className="dashboard-body">
      <div className="dash-heading">
        <div><h1>{title}</h1>
          <p>{description}</p>
        </div>
        <details id="account">
          <summary><Icon name="account"/><span>{user.name}<small>{role}</small></span></summary>
          <SignOut/>
        </details>
      </div>
      {children}
    </div>
  </div></Guard>;
}
