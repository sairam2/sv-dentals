import Link from "next/link";
import { clinicContent } from "../content";

type Doctor = { name: string; slug: string };

export function DoctorProfile({ doctor }: { doctor: Doctor }) {

  return (
    <div className="profile-page">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <Link className="brand" href="/" aria-label={`${clinicContent.name} home`}>
          <span className="brand-name">{clinicContent.name}<small>{clinicContent.location}</small></span>
        </Link>
        <nav className="desktop-nav" aria-label="Profile navigation">
          <Link href="/#doctors">Our doctors</Link>
          <Link className="nav-cta" href="/#contact">Contact the clinic <span aria-hidden="true">↗</span></Link>
        </nav>
        <details className="mobile-menu">
          <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
          <nav aria-label="Mobile navigation">
            <Link href="/#doctors">Our doctors</Link>
            <Link href="/#contact">Contact the clinic</Link>
          </nav>
        </details>
      </header>

      <main id="main-content">
      <section className="profile-hero">
        <div className="profile-art" aria-hidden="true"><span>{doctor.name === "Dr. C Manoj Kumar" ? "CMK" : "SR"}</span></div>
        <div className="profile-intro">
          <p className="eyebrow"><span className="eyebrow-line" />Doctor profile</p>
          <h1>{doctor.name}</h1>
          <p className="profile-location">{clinicContent.location}</p>
          <p className="profile-copy">Visit {clinicContent.name} in {clinicContent.location} to learn more about Dr. {doctor.name.replace(/^Dr\.\s*/, "")} and discuss your dental care.</p>
          <div className="profile-actions">
            <Link className="button button-dark" href="/#contact">Contact the clinic <span aria-hidden="true">↗</span></Link>
            <Link className="profile-back" href="/#doctors">← Back to all doctors</Link>
          </div>
        </div>
      </section>

      </main>
      <footer className="site-footer profile-footer">
        <Link className="brand footer-brand" href="/">
          <span className="brand-name">{clinicContent.name}<small>{clinicContent.location}</small></span>
        </Link>
        <span className="copyright">© {new Date().getFullYear()} {clinicContent.name}</span>
      </footer>
    </div>
  );
}
