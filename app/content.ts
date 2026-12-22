/** Public clinic identity and landing-page copy. Keep this as the source of truth. */
const clinicName = "Sri Venkateswara Multispeciality Dental Clinic & Implant Centre";

export const clinicContent = {
  name: clinicName,
  location: "Triplicane, Chennai, Tamil Nadu",
  heroEyebrow: clinicName,
  heroTitle: "Dental care in Triplicane, Chennai",
  heroDescription: `Welcome to ${clinicName}, located in Triplicane, Chennai.`,
  aboutEyebrow: "About the clinic",
  aboutTitle: "A dental clinic in Triplicane",
  aboutBody: `${clinicName} is based in Triplicane, Chennai, Tamil Nadu. This website brings together information about the clinic and its dental team.`,
  aboutNote: "Triplicane · Chennai · Tamil Nadu",
  doctorsEyebrow: "The dental team",
  doctorsTitle: "Meet our doctors",
  doctorsDescription: "Get to know the doctors at our clinic.",
  treatmentsEyebrow: "Care and services",
  treatmentsTitle: "Treatments",
  treatmentsDescription:
    "The examples below are for design preview only and need clinic confirmation.",
  contactTitle: "Contact the clinic",
  contactDescription: `Visit ${clinicName} in Triplicane, Chennai, Tamil Nadu.`,
  footerNote: `${clinicName} · Triplicane, Chennai`,
} as const;

export const doctors = [
  { name: "Dr. C Manoj Kumar", slug: "dr-c-manoj-kumar" },
  { name: "Dr. Sujana Reddy", slug: "dr-sujana-reddy" },
] as const;

/** Illustrative preview copy only; these items do not confirm clinic services. */
export const treatmentExamples = [
  {
    name: "Routine dental check-up",
    category: "Preventive care",
    description: "A sample service card for the portfolio layout preview.",
  },
  {
    name: "Teeth cleaning",
    category: "Oral hygiene",
    description: "Example copy only; confirm the clinic’s services before publishing.",
  },
  {
    name: "Tooth restoration",
    category: "Restorative care",
    description: "A sample treatment entry to demonstrate the responsive card design.",
  },
  {
    name: "Dental implant consultation",
    category: "Consultation",
    description: "Illustrative content only; this is not a verified service listing.",
  },
] as const;
