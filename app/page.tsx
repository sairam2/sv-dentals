import Link from "next/link";
import Image from "next/image";
import { clinicContent, doctors, treatmentExamples, testimonialExamples } from "./content";

function ArrowMark() {
  return <span aria-hidden="true" className="arrow-mark">↗</span>;
}

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <Link className="brand" href="#top" aria-label={`${clinicContent.name} home`}>
          <span className="brand-name">{clinicContent.name}<small>{clinicContent.location}</small></span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="#about">Our clinic</Link>
          <Link href="#doctors">Doctors</Link>
          <Link href="#treatments">Treatments</Link>
          <Link href="#contact">Contact</Link>
          <Link className="nav-cta" href="#contact">Get in touch <ArrowMark /></Link>
        </nav>
        <details className="mobile-menu">
          <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
          <nav aria-label="Mobile navigation">
            <Link href="#about">Our clinic</Link>
            <Link href="#doctors">Doctors</Link>
            <Link href="#treatments">Treatments</Link>
            <Link href="#contact">Contact</Link>
          </nav>
        </details>
      </header>

      <main id="main-content">
      <section className="hero" id="top" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" />{clinicContent.heroEyebrow}</p>
          <h1 id="hero-title">{clinicContent.heroTitle}</h1>
          <p className="hero-description">{clinicContent.heroDescription}</p>
          <div className="hero-actions">
            <Link className="button button-dark" href="#about">Discover our clinic <ArrowMark /></Link>
            <span className="hero-location"><span aria-hidden="true">⌖</span> {clinicContent.location}</span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-sun" />
          <div className="art-arch"><div className="art-inner"><span className="art-sparkle">✳</span></div></div>
          <span className="art-index">01 <i /> 03</span>
        </div>
        <a className="scroll-cue" href="#about"><span /> Scroll to explore</a>
      </section>

      <section className="about-section" id="about" aria-labelledby="about-title">
        <div className="about-grid">
          <div>
            <p className="eyebrow muted">{clinicContent.name}</p>
            <h2 id="about-title">{clinicContent.aboutTitle}</h2>
          </div>
          <div className="about-copy">
            <p>{clinicContent.aboutBody}</p>
            <div className="about-note"><span className="note-icon" aria-hidden="true">✳</span><span>{clinicContent.aboutNote}</span></div>
          </div>
        </div>
        <div className="about-footer">
          <span className="location-label">Based in</span>
          <span className="location-value">{clinicContent.location}</span>
          <Link href="#contact" className="text-link">Find contact details <ArrowMark /></Link>
        </div>
      </section>

      <section className="doctors-section" id="doctors" aria-labelledby="doctors-title">
        <div className="section-heading-row">
          <div>
            <h2 id="doctors-title">{clinicContent.doctorsTitle}</h2>
            <p>{clinicContent.doctorsDescription}</p>
          </div>
          <span className="section-count">02 <i /> DOCTORS</span>
        </div>
        <div className="doctor-cards">
          {doctors.map((doctor, index) => (
            <article className="doctor-card" key={doctor.slug}>
              <div className={`doctor-art doctor-art-${index + 1}`} aria-hidden="true">
                <span>{index === 0 ? "CMK" : "SR"}</span>
              </div>
              <div className="doctor-card-copy">
                <p className="eyebrow muted">Doctor profile</p>
                <h3>{doctor.name}</h3>
                <Link className="text-link" href={`/doctors/${doctor.slug}`}>View profile <ArrowMark /></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="treatments-section" id="treatments" aria-labelledby="treatments-title">
        <div className="section-heading-row">
          <div>
            <h2 id="treatments-title">{clinicContent.treatmentsTitle}</h2>
            <p>{clinicContent.treatmentsDescription}</p>
          </div>
        </div>
        <div className="treatment-cards">
          {treatmentExamples.map((treatment, index) => (
              <article className="treatment-card treatment-card-featured" key={treatment.name}>
              {treatment.image && <Image className="treatment-image" src={treatment.image} alt={`${treatment.name} illustration`} width={352} height={352} sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw" />}
              {!treatment.image && <div className="treatment-image-placeholder" aria-hidden="true">{treatment.name}</div>}
              <div className="treatment-card-top"><span>0{index + 1}</span><span aria-hidden="true">✳</span></div>
              <h3>{treatment.name}</h3>
              <p className="treatment-description">{treatment.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="treatments-section testimonials-section" id="testimonials" aria-labelledby="testimonials-title">
        <div className="section-heading-row"><div><h2 id="testimonials-title">Testimonials</h2></div></div>
        <div className="testimonial-cards">{testimonialExamples.map((item) => <article className="testimonial-card" key={item.name}><Image className="testimonial-image" src={item.image} alt={`Illustrated ${item.gender} patient portrait`} width={430} height={430} sizes="(max-width: 640px) 38vw, 180px" /><div className="testimonial-copy"><p className="testimonial-quote">“{item.quote}”</p><h3>{item.name}</h3></div></article>)}</div>
      </section>

      <section className="contact-section" id="contact" aria-labelledby="contact-title">
        <div className="contact-intro">
          <p className="eyebrow light"><span className="eyebrow-line" />Start a conversation</p>
          <h2 id="contact-title">{clinicContent.contactTitle}</h2>
          <p className="contact-copy">{clinicContent.contactDescription}</p>
        </div>
        <div className="contact-details">
          <div><span>Address</span><p>{clinicContent.streetAddress}</p><a className="text-link" href={clinicContent.directionsHref} target="_blank" rel="noreferrer">Get directions <ArrowMark /></a></div>
          <div><span>Phone</span><p><a href={`tel:${clinicContent.phoneHref}`}>{clinicContent.phone}</a></p></div>
          <div><span>Hours</span><p>{clinicContent.hours}</p></div>
        </div>
      </section>

      </main>

      <footer className="site-footer">
        <Link className="brand footer-brand" href="#top">
          <span className="brand-name">{clinicContent.name}<small>{clinicContent.location}</small></span>
        </Link>
        <p>{clinicContent.footerNote}</p>
        <span className="copyright">© {new Date().getFullYear()} {clinicContent.name}</span>
      </footer>
    </>
  );
}
