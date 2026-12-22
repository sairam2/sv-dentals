import Link from "next/link";
import { clinicContent } from "../content";

type Doctor = { name: string; slug: string };

export function DoctorProfile({ doctor }: { doctor: Doctor }) {
  return (
    <main className="profile-page">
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

      <section className="profile-hero">
        <div className="profile-art" aria-hidden="true"><span>{doctor.name === "Dr. C Manoj Kumar" ? "CMK" : "SR"}</span></div>
        <div className="profile-intro">
          <p className="eyebrow"><span className="eyebrow-line" />Doctor profile</p>
          <h1>{doctor.name}</h1>
          <p className="profile-location">{clinicContent.location}</p>
          <p className="profile-copy">This page is ready for the doctor’s clinic-approved profile information.</p>
          <div className="profile-actions">
            <Link className="button button-dark" href="/#contact">Contact the clinic <span aria-hidden="true">↗</span></Link>
            <Link className="profile-back" href="/#doctors">← Back to all doctors</Link>
          </div>
        </div>
      </section>

      <section className="profile-details">
        <p className="eyebrow muted">About the doctor</p>
        <h2>{doctor.name}</h2>
        <p>Professional details, qualifications and areas of practice can be added here after clinic verification.</p>
        <Link className="text-link" href="/#doctors">Return to the clinic website <span aria-hidden="true">↗</span></Link>
      </section>
      <footer className="site-footer profile-footer">
        <Link className="brand footer-brand" href="/">
          <span className="brand-name">{clinicContent.name}<small>{clinicContent.location}</small></span>
        </Link>
        <span className="copyright">© {new Date().getFullYear()} {clinicContent.name}</span>
      </footer>
    </main>
  );
}
