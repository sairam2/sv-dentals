import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can } from "../access";
import { session } from "../auth";
import { queues, summary, type Queue, type Upload } from "./summary";
import { Retry } from "./account-link";
import Workspace from "./workspace";
import { DashboardLookup } from "../patients/search-memory";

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
  return <Workspace user={user} requests={data?.requests} title="Staff dashboard"
    description={capture?"Patient lookup, prescription capture and record review":"Patient lookup and processing status · View only"}>
      <DashboardLookup actor={user.id} capture={capture}/>
      {!data ? <section role="alert"><h2>Unable to load dashboard items</h2>
        <p>Check your connection and try again.</p><Retry/></section> : <>
        <section aria-labelledby="work-heading">
          <h2 id="work-heading">Work queue</h2>
          <p>Processing and review are tracked separately. Only doctors can verify records.</p>
          <nav className="queue-filters" aria-label="Filter work queue">
            {Object.entries(queues).map(([key,item]) =>
              <Link key={key} href={"/staff/uploads?filter="+key}
                prefetch={false} aria-current={selected===key?"true":undefined}>
                {item.label}<b>{data.counts[key]}</b>
              </Link>)}
          </nav>
          {selected && <Link className="clear" href={home} scroll={false}>Clear filter ×</Link>}
          <Link prefetch={false} href={"/staff/uploads"+(selected?"?filter="+selected:"")}>Open processing and review queue →</Link>
          <div id="work-items">
            {data.work.length ? <ul>{data.work.map(row=>{
              const name = row.patientId && data.names.get(row.patientId);
              return <li key={row._id.toString()}>
                <div><Link prefetch={false} href={"/staff/uploads/"+row.uploadId+(selected?"?filter="+selected:"")}>{row.patientId ? [name,row.patientId].filter(Boolean).join(" · ") : "Upload "+row.uploadId}</Link>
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
              <li key={patient._id.toString()}><Link prefetch={false} href={"/staff/patients/"+encodeURIComponent(patient.patientId)}>{patient.name || "Name not recorded"}</Link><span>{patient.patientId}</span></li>)}</ul>
              : <p className="empty">No patient records yet.</p>}
          </section>
          <section>
            <h2>Recent uploads</h2>
            {data.uploads.length ? <ul>{data.uploads.map(row =>
              <li key={row._id.toString()}><div><Link href={"/staff/uploads/"+row.uploadId} prefetch={false}>{row.uploadId}</Link><small>{time.format(row.createdAt)} IST</small></div>
                <UploadStatus row={row}/></li>)}</ul>
              : <p className="empty">No prescriptions uploaded yet.</p>}
          </section>
        </div>
      </>}
  </Workspace>;
}
