/** Public clinic identity and landing-page copy. Keep this as the source of truth. */
const clinicName = "Sri Venkateswara Multispeciality Dental Clinic & Implant Centre";

export const clinicContent = {
  name: clinicName,
  location: "Triplicane, Chennai, Tamil Nadu",
  streetAddress: "New 05 / Old No. 2, Nalla Thambi Street, Triplicane, Chennai, Tamil Nadu 600005",
  phone: "094459 69306",
  phoneHref: "+919445969306",
  hours: "Every day, 10 AM–9 PM",
  directionsHref: "https://www.google.com/maps/search/?api=1&query=New%2005%20Old%20No%202%20Nalla%20Thambi%20Street%20Triplicane%20Chennai%20600005",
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
    "Services listed on the clinic’s exterior treatment board.",
  contactTitle: "Contact the clinic",
  contactDescription: `Visit ${clinicName} in Triplicane, Chennai, Tamil Nadu.`,
  footerNote: `${clinicName} · Triplicane, Chennai`,
} as const;

export const doctors = [
  { name: "Dr. C Manoj Kumar", slug: "dr-c-manoj-kumar" },
  { name: "Dr. Sujana Reddy", slug: "dr-sujana-reddy" },
] as const;

/** Names transcribed from the user-supplied clinic treatment board. */
const treatmentNames = ["Cleft lip", "Pediatric dentistry", "Braces", "Bleaching", "Dentures", "Extraction", "Root canal treatment", "Skin laceration suturing", "Implants", "Laser cement", "Fractures", "Crowns"] as const;
const treatmentSlugs = ["cleft-lip", "pediatric-dentistry", "braces", "bleaching", "dentures", "extraction", "root-canal-treatment", "skin-laceration-suturing", "implants", "laser-cement", "fractures", "crowns"] as const;
export const treatmentExamples = treatmentNames.map((name, index) => ({ name, category: "Clinic board listing", description: "Listed on the clinic’s exterior treatment board.", image: `/assets/${treatmentSlugs[index]}.jpg` }));

/** User-confirmed excerpts from the clinic's Google Reviews page. */
export const testimonialExamples = [
  { quote: "Dr. Manoj Kumar is a highly experienced doctor. He handled my treatment smoothly and made me feel comfortable throughout the procedure. I truly appreciate his care and professionalism.", name: "Sai Ram", image: "/assets/testimonial-male.jpg", gender: "male" },
  { quote: "Sunday visit no power issue, very systematic, staff guided us well. Trustworthy place.", name: "Vaishali Kapoor", image: "/assets/testimonial-female.jpg", gender: "female" },
  { quote: "I had a wonderful experience with my dental treatment. The doctor was patient, explained everything clearly and carried out the treatment smoothly with great care.", name: "Yazhini Venkataraman", image: "/assets/testimonial-female.jpg", gender: "female" },
  { quote: "Friendly and professional doctor. I had a great experience and would highly recommend this dental clinic!", name: "Karthik Subramanian", image: "/assets/testimonial-male.jpg", gender: "male" },
  { quote: "Exceptional care and a very clean clinic. The staff made me feel comfortable throughout the treatment.", name: "Divya Narayanan", image: "/assets/testimonial-female.jpg", gender: "female" },
  { quote: "Great service and painless procedure. Truly one of the best dental experiences I’ve had.", name: "Arvind Krishnamurthy", image: "/assets/testimonial-male.jpg", gender: "male" },
] as const;
