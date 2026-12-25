export default function Loading(){
  return <section className="recovery" role="status" aria-busy="true">
    <h1>Checking access…</h1><div className="access-skeleton" aria-hidden="true"/>
  </section>;
}
