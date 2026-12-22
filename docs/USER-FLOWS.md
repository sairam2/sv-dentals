# SV Dentals — User flows and screen mapping

**Version:** 0.2 (review draft) | **Source:** [Approved PRD v1.0](PRD.md) | **Date:** 22 December 2026

This document proposes functional screens and journeys, not final visual styling, API contracts or database schemas. Implement the public portfolio independently first; refine the private flows before implementation. Feature IDs are tracked in [project-status.md](../project-status.md).

## 1. Users and navigation

- Public visitor: clinic, doctor profiles, services, contact/location. No patient login, booking or clinical records.
- Staff applicant: signup, login, pending/rejected/disabled account messaging. No record access until approved.
- View-only receptionist: dashboard, patient search/history and processing status.
- Scan/limited-edit receptionist: view capabilities plus camera/upload, identity correction and matching; cannot edit clinical data.
- Admin-edit receptionist: scan capabilities plus clinical correction and staff-reviewed marking; no doctor verification or staff administration.
- Doctor: all record capabilities, independent doctor verification, staff approval/permissions/revocation.

Public and staff navigation must be distinct; permissions hide unavailable actions but server-side authorization is mandatory. Staff sign-in is a separate experience, not a patient portal. Routes below are proposed, not final.

## 2. Screen inventory — public portfolio (first showcase)

| Screen | Proposed route | Feature | Essential actions and content |
|---|---|---|---|
| P01 Portfolio landing page | / | F01–F05 | One scrolling page with clinic introduction, about, doctor cards, treatments, contact and footer. Navigation links scroll to named sections. |
| P02 Dr. C Manoj Kumar profile | /doctors/dr-c-manoj-kumar | F03 | Dedicated profile page with verified photo, qualifications, experience, affiliations and specializations. |
| P03 Dr. Sujana Reddy profile | /doctors/dr-sujana-reddy | F03 | Dedicated profile page with verified photo, qualifications, experience, affiliations and specializations. |
| P04 Not found / error | framework fallback | F06 | Helpful recovery links to the landing page; no staff or patient data. |

### Public visitor journeys

1. Visitor lands on the portfolio page → scrolls through clinic and service sections → selects a doctor card to open that doctor's dedicated profile.
2. Visitor reads a doctor profile → returns to the landing page → scrolls to Contact and taps a verified call or directions link.
3. Visitor uses the landing-page navigation → jumps to the About, Doctors, Treatments or Contact section. The app does not reserve an appointment.
4. Mobile visitor opens the compact navigation → jumps to any landing-page section or doctor profile; desktop delivers equivalent access.

### Public portfolio content and review gate

Obtain doctor-approved photographs and permission to use them; official clinic name, logo (if available), address, phone, opening hours, profiles, qualifications, professional affiliations, services and final copy. Do not fabricate credentials, services, testimonials, phone numbers, statistics, awards or imagery suggesting actual clinic facilities. Use obvious placeholders only in local previews; no unverified claims on a published site. Verify accessibility, responsive layouts, basic metadata, links, image optimization and deploy preview before marking the showcase complete. Public site works without database, OCR or staff authentication.

## 3. Screen inventory — private clinic (later V1 features)

| Screen | Proposed route | Feature | Essential actions and states |
|---|---|---|---|
| S01 Staff login | /staff/login | F08 | Credentials, validation, invalid login, disabled/pending guidance; recovery mechanism to be designed. |
| S02 Staff signup | /staff/signup | F08A | Receptionist submits account request; pending approval confirmation; no privilege self-selection. |
| S02A Doctor account setup | Invitation route to be chosen | F08A | Authorized administrator provisions or invites the doctor; the doctor sets a password without selecting a role or using public signup. |
| S03 Dashboard | /staff/dashboard | F10 | Search, recent patients/uploads, needs identification, review and failures; upload action only when permitted. |
| S04 Staff management | /staff/users | F09 | Doctor-only list, approve/reject, permission selector, disable/re-enable and confirmation. |
| S05 Patient search/results | /staff/patients | F11 | Name, phone, patient ID or optional email; display every match, missing fields, verification status; loading/empty/error. |
| S06 Patient detail | /staff/patients/[id] | F11, F16 | Identity, verification, cards, consultations and original photos; authorized correction and upload shortcut. |
| S07 Capture/upload | /staff/uploads/new | F12 | Camera or file, preview/retake, add pages, remove before submit, progress, submit once. |
| S08 Upload queue | /staff/uploads | F12, F13 | Uploaded, processing, completed, failed, unmatched, pending review; retry when permitted. |
| S09 Upload detail/review | /staff/uploads/[id] | F13, F14, F15 | Original, raw/extracted fields, editable authorized values, unreadable indicators, processing status. |
| S10 Patient matching | context within S09 | F14 | Candidates with IDs/name/phone, create unverified record if at least one identity field available, select person, defer when uncertain. |
| S11 Card association | context within S09 | F15 | Create new card or select existing card; compare older/latest photos and propose individual consultation entries. |
| S12 Clinical correction/verification | context within S09/S06 | F15 | Doctor or admin-edit clinical correction; independent identity/clinical status; doctor-only verification; partial review; save and re-review. |
| S13 Prescription history/detail | /staff/patients/[id]/cards/[cardId] | F16 | Previous and latest snapshots, multiple dated consultation entries, secure original image view, current visit context. |
| S14 Permission/error/session state | shared | F08, F09, F17 | Forbidden, expired or revoked access, transient errors, not found; no unauthorized data leakage. |

S10–S12 can be steps or panels rather than separate full screens. Doctor verification is not required to finish an upload. No appointment, walk-in registration, patient account or WhatsApp screen in V1.

## 4. Private end-to-end journeys

### J01 — Doctor login
Pre-provisioned individual account → sign in → dashboard. Invalid credentials do not reveal sensitive account details. A revoked or expired session returns to safe sign-in.

### J02 — Receptionist approval and change
Staff signup → pending status (no records) → doctor reviews request → approves and assigns view-only, scan/limited edit or admin edit → staff signs in. Doctor changes permissions or disables/re-enables account; effective rights change even within existing sessions. Rejected requests are not active accounts. Log security-relevant events.

### J03 — New prescription upload
Doctor or authorized receptionist → capture/upload one or more permitted images → preview → submit → securely persist immutable original and upload actor/timestamp → show uploaded/processing without blocking dashboard → extraction completes or fails. On failure original remains and retry is available to authorized users. Duplicate submit/retry must not create duplicate logical uploads. OCR output is untrusted and not verified.

### J04 — Patient matching and incomplete identity
From upload detail, compare extracted name, phone and candidates:
- Name and phone: suggest possible matching patients; explicitly select a match or create a separate unverified patient when appropriate.
- Name only: allow unverified name-only record; never auto-link solely by name.
- Phone only: return all candidates sharing number; select explicitly if linking, or create an unverified phone-only record.
- Neither: retain an unmatched upload; do not create a patient until authorized staff resolve at least one field.
- Shared phone: display every patient with same contact number; selecting one must not overwrite or combine the others.
Allow authorized identity edits and association correction; do not silently merge records or overwrite verified fields.

### J05 — Existing physical card and repeated visits
After patient association → select new or existing physical prescription card → show dated entries in the uploaded snapshot → compare with existing consultations → add genuinely new entries or link previously captured entries. Different visits can share a date; date alone is not a deduplication key. Retain all original snapshots. Unknown consultation dates remain unknown; upload time is separate.

### J06 — Review and corrections
Open original image beside extraction → allowed user corrects relevant fields, saves or leaves unreadable values unknown → staff-reviewed status when permitted → doctor separately reviews patient identity and clinical extraction. If doctor approves a partial extraction, unknown fields stay clearly flagged. A material change resets affected verified status. Never equate OCR success or receptionist admin-edit with doctor verification. Record actor and timestamp.

### J07 — Patient lookup and history
Search by name/phone/ID/optional email → see all matches → open selected patient → view identity and prior cards, dated entries and snapshots → select latest or older original securely. View-only receptionist cannot upload or edit; authorized users see only controls permitted by role.

## 5. State matrix and exception coverage

| Dimension | States | Expected UI |
|---|---|---|
| Account | pending, active, rejected, disabled | Explicit status; no record content except active authorized sessions |
| Processing | uploaded, processing, completed, failed | Progress/status; original available to authorized users; safe retry |
| Association | needs identification, candidate match, linked | Resolve, select, defer; no silent links |
| Identity verification | unverified, staff-reviewed, doctor-verified | Independent badge; permitted reviewer and timestamp |
| Clinical verification | unreviewed, staff-reviewed, doctor-verified | Independent badge; unreadable fields remain visible |
| Network/input | offline, invalid file, upload interrupted, permission denied | Preserve safe local form state where practical; retry without duplicate records |

## 6. Design order

1. Approve the public map (P01–P07) and verified content; build a responsive showcase feature by feature.
2. Run OCR POC on fictional handwritten cards, then validate private flow details.
3. Review private screen grouping, auth mechanism, allowed file formats/size, repeat-card behavior and clinical content visibility with doctors before finalizing private Stitch prompts.
4. Develop one tested feature at a time; update the tracker rather than silently expanding scope.

**Confirmed portfolio structure:** one scrolling landing page for the full portfolio, with separate dedicated pages for both doctors. About, treatments and contact are landing-page sections rather than separate pages. Obtain real portfolio content before a public launch.
