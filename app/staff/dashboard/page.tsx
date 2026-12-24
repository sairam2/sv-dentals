import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { clinicContent } from "../../content";
import { can, levels, validLevel } from "../access";
import { logout } from "../actions";
import { session } from "../auth";
import Guard from "../guard";
import { queues, summary, type Queue, type Upload } from "./summary";
import Icon from "./dashboard-icon";
import AccountLink, { Retry } from "./account-link";
import "./dashboard.css";

export const metadata = { title: "Staff dashboard" };
const home = "/staff/dashboard";
const time = new Intl.DateTimeFormat("en-IN", {
  timeZone:"Asia/Kolkata", dateStyle:"medium", timeStyle:"short",
});

function UploadStatus({row}:{row:Upload}) {
  return <span className="status-group">
    {row.associationStatus==="needs_identification" && <span className="identify">Needs identification</span>}
    {row.reviewStatus==="pending" && <span className="review">Pending review</span>}
    {row.reviewStatus==="verified" && <span className="verified">Verified</span>}
    {row.processingStatus && <span className={row.processingStatus==="failed"?"failed":"processing"}>
      {row.processingStatus==="completed"?"Processed":row.processingStatus}
    </span>}
  </span>;
}

function SignOut(){
  return <form action={logout}><button><Icon name="logout"/>Sign out</button></form>;
}

export default async function Dashboard({searchParams}: {searchParams: Promise<{queue?: string}>}) {
  const user = await session().catch(() => undefined);
  if (user === undefined) return <section role="alert">Unable to verify access.<Retry/></section>;
  if (!user) redirect((await cookies()).has("clinic_session") ? "/staff/expired" : "/staff/login");
  if (!can(user,"read")) redirect("/staff/denied");
  const {queue} = await searchParams;
  const selected = typeof queue === "string" && Object.hasOwn(queues,queue) ? queue as Queue : null;
  const doctor = can(user,"manageStaff");
  const capture = can(user,"upload");
  const data = await summary(user.id,doctor,selected).catch(() => null);
  const role = doctor ? "Doctor" : validLevel(user.permission) ? levels[user.permission] : "Receptionist";

  return <Guard id={user.id}><div className="dashboard">
    <aside>
      <div className="clinic-brand"><Icon name="clinic"/><strong>{clinicContent.name}<small>Triplicane, Chennai</small></strong></div>
      <nav aria-label="Staff navigation">
        <Link href={home} aria-current="page"><Icon name="dashboard"/>Dashboard</Link>
        {doctor && <Link href="/staff/users" prefetch={false}><Icon name="staff"/>Staff access
          {data && <b aria-label={data.requests+" pending requests"}>{data.requests}</b>}</Link>}
        <AccountLink/>
      </nav>
      <SignOut/>
    </aside>
    <div className="dashboard-body">
      <div className="dash-heading">
        <div><h1>Staff dashboard</h1>
          <p>{capture?"Patient lookup, prescription capture and record review":"Patient lookup and processing status · View only"}</p>
        </div>
        <details id="account">
          <summary><Icon name="account"/><span>{user.name}<small>{role}</small></span></summary>
          <SignOut/>
        </details>
      </div>
      <section className="lookup" aria-label="Patient search and prescription capture">
        <label>Find a patient
          <span><Icon name="search"/><input disabled type="search" placeholder="Name, phone, patient ID or email"/></span>
        </label>
        {capture && <button disabled><Icon name="camera"/>Capture or upload prescription</button>}
        <p>{capture?"Patient search and prescription capture are temporarily unavailable.":"Patient search is temporarily unavailable."}</p>
      </section>
      {!data ? <section role="alert"><h2>Unable to load dashboard items</h2>
        <p>Check your connection and try again.</p><Retry/></section> : <>
        <section aria-labelledby="work-heading">
          <h2 id="work-heading">Work queue</h2>
          <p>Processing and review are tracked separately. Only doctors can verify records.</p>
          <nav className="queue-filters" aria-label="Filter work queue">
            {Object.entries(queues).map(([key,item]) =>
              <Link key={key} href={selected===key?home:home+"?queue="+key} scroll={false}
                prefetch={false} aria-current={selected===key?"true":undefined}>
                {item.label}<b>{data.counts[key]}</b>
              </Link>)}
          </nav>
          {selected && <Link className="clear" href={home} scroll={false}>Clear filter ×</Link>}
          <div id="work-items">
            {data.work.length ? <ul>{data.work.map(row=>{
              const name = row.patientId && data.names.get(row.patientId);
              return <li key={row._id.toString()}>
                <div><strong>{row.patientId ? [name,row.patientId].filter(Boolean).join(" · ") : "Upload "+row.uploadId}</strong>
                  <small>{row.patientId ? row.uploadId : "Unlinked patient"} · {time.format(row.createdAt)} IST</small>
                </div>
                <UploadStatus row={row}/>
              </li>;
            })}</ul> : <p className="empty" role="status">{selected?"No items match this filter.":"No pending items in the work queue."}</p>}
          </div>
        </section>
        <div className="recent">
          <section>
            <h2>Recent patients</h2>
            {data.patients.length ? <ul>{data.patients.map(patient =>
              <li key={patient._id.toString()}><strong>{patient.name || "Name unavailable"}</strong><span>{patient.patientId}</span></li>)}</ul>
              : <p className="empty">No patient records yet.</p>}
          </section>
          <section>
            <h2>Recent uploads</h2>
            {data.uploads.length ? <ul>{data.uploads.map(row =>
              <li key={row._id.toString()}><div><strong>{row.uploadId}</strong><small>{time.format(row.createdAt)} IST</small></div>
                <UploadStatus row={row}/></li>)}</ul>
              : <p className="empty">No prescriptions uploaded yet.</p>}
          </section>
        </div>
      </>}
    </div>
  </div></Guard>;
}
