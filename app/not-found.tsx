import Link from "next/link";
import type { Metadata } from "next";
import { clinicContent } from "./content";

export const metadata: Metadata = {
  title: "Page not found",
  description: `The requested page could not be found on ${clinicContent.name}.`,
};

export default function NotFound() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <Link className="brand" href="/" aria-label={`${clinicContent.name} home`}>
          <span className="brand-name">{clinicContent.name}<small>{clinicContent.location}</small></span>
        </Link>
      </header>
      <main id="main-content" className="not-found">
        <p className="eyebrow"><span className="eyebrow-line" />Page not found</p>
        <h1>We couldn’t find that page.</h1>
        <p>Return to the clinic website to find the information you need.</p>
        <Link className="button button-dark" href="/">Back to the clinic website</Link>
      </main>
    </>
  );
}
