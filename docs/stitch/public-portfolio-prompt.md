# Public portfolio design prompt

**Type:** Public website portfolio design  

Copy and paste the prompt below directly into Stitch. The clinic name is confirmed; other clinic facts and doctor credentials must be supplied and verified before display.

```text
Design a polished, modern public website for Sri Venkateswara Multispeciality Dental Clinic & Implant Centre in Triplicane, Chennai, Tamil Nadu. Create a responsive desktop and mobile design for the clinic portfolio and two doctor profile pages. The confirmed doctors’ names are Dr. C Manoj Kumar and Dr. Sujana Reddy.

Use the full confirmed clinic name as the public wordmark on every screen. Do not display “SV Dentals” or an “SV” monogram; that name belongs to the source repository only. Use simple interface labels such as “About,” “Doctors,” “Treatments,” “Contact,” and “View profile.” Do not invent clinic facts, credentials, treatments, contact details, testimonials, statistics, prices, awards or affiliations. Omit unconfirmed factual fields from the rendered public design rather than filling them with guessed values. Doctor names may be shown as supplied; leave qualifications and biographies out until verified.

SITE STRUCTURE

1. One long-scrolling public portfolio landing page at `/`.
2. Separate doctor profile pages at `/doctors/dr-c-manoj-kumar` and `/doctors/dr-sujana-reddy`.
3. About, doctors, treatments, and contact are sections on the landing page, not separate pages.
4. Doctor cards on the landing page link to the corresponding dedicated profile page. Each doctor profile has a clear link back to the clinic landing page and a contact call to action.

LANDING PAGE SECTIONS

- Header with the full clinic name, anchor navigation and a prominent contact action. Keep the navigation compact and usable on mobile.
- Hero with an editorial headline about dental care in Triplicane, a factual short introduction, primary and secondary actions, and a quiet abstract visual until authorized clinic photography is provided.
- About the clinic with a concise factual introduction using the confirmed clinic name and location.
- Doctors section with exactly two profile cards, one for each named doctor. Show only their names until verified profile details are supplied. Link each card to its profile page.
- Treatments section with a simple section heading and no service claims or service cards until the clinic confirms its treatments.
- Contact section with the confirmed Triplicane, Chennai location. Do not show phone, street address, hours, email or map controls until verified details are supplied.
- Footer with the full clinic name and location.

DOCTOR PROFILE PAGES

Design one reusable profile page layout and show both named doctor variants. Use the doctor name and clinic identity. Omit portrait, title, qualifications, biography, experience, specializations and affiliations until verified content and authorized photography are supplied. Do not invent a title or degree.

VISUAL DIRECTION

- Create a calm, welcoming dental-clinic identity with a refined editorial layout and quiet abstract imagery until authorized clinic photography is supplied.
- Use a light background, restrained teal or deep green accents, dark readable text, and one subtle warm accent. Keep contrast strong and visual decoration quiet.
- Use generous spacing, clear typography hierarchy, simple line icons, and a consistent button style.
- Avoid generic stock-photo-heavy layouts, exaggerated medical claims, cartoon teeth, overly clinical blue gradients, and crowded cards.
- Make the design feel appropriate for a real local clinic while keeping every unverified detail visibly replaceable.
- Define a small, reusable visual system with color tokens, typography, spacing, buttons, cards, form controls and icon style. Keep it flexible enough to carry into a future mobile-first clinic PWA so the public website and installed application can feel related.
- Use familiar mobile-app interaction patterns where they fit, including clear page titles, predictable back navigation on doctor profiles, comfortable touch targets and layouts that work well on narrow screens. Keep the public site a regular website with section navigation.

RESPONSIVE AND ACCESSIBLE BEHAVIOUR

- Provide desktop and mobile frames for the landing page and both doctor profiles.
- On mobile, use a compact menu that jumps to landing-page sections and closes after selection. Keep call and contact actions easy to reach.
- Ensure layouts respect mobile safe areas and remain comfortable when viewed full-screen from an installed PWA. The current deliverable remains the public website design.
- Use semantic heading order, visible keyboard focus, accessible button and link contrast, and comfortable touch targets.
- Include a clear active or hover state for navigation and doctor cards. Respect reduced-motion preferences for scrolling or transitions.

CONTENT SOURCE AND OUTPUT

- Do not invent facts or use temporary realistic values for unknown details. Omit unavailable details until supplied and verified.
- Provide the landing page and the reusable doctor profile design in desktop and mobile variants.
- Include a short section map listing the editable text and content areas that need clinic-provided values later.
- Do not design private staff tools, patient records, appointment booking, login, or prescription workflows.
```
