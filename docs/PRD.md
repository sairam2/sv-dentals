# SV Dentals — Product Requirements Document

| Field | Value |
|---|---|
| Product | SV Dentals |
| Version | 1.0 — Approved product baseline |
| Clinic | Sri Venkateswara Multispeciality Dental Clinic & Implant Centre |
| Doctors | Dr. C Manoj Kumar and Dr. Sujana Reddy |
| Location | Triplicane, Chennai, Tamil Nadu |
| GitHub | sv-dentals |
| Preferred domain | svdentals.in (availability and registration unconfirmed) |
| Date | 22 December 2026 |
| Status | Approved — Version 1 product scope finalized |

## 1. Product overview and vision

SV Dentals is a single responsive web application with a public clinic and doctor portfolio and a private, authenticated clinic records dashboard. Its purpose is to digitize the existing handwritten prescription workflow with minimal administrative effort, make patient records searchable, and preserve prescription history.

The doctors and receptionist must be able to use the private dashboard on a phone, tablet or desktop. The interface should be accessible to staff with limited technical experience. The longer-term goal includes a secure patient-facing records portal and appointment booking.

## 2. Scope and release strategy

### Version 1

- Public clinic and doctor portfolio: clinic profile, location, contact information, doctors, verified qualifications, professional affiliations, treatments and specializations.
- Authentication, receptionist signup and doctor approval, configurable receptionist permissions, account disabling and session revocation.
- Mobile-friendly private dashboard: search, upload shortcuts for authorized staff, recent patients, recent prescription uploads, pending identification, processing failures and reviews.
- Prescription photo capture/upload by authorized staff, original document preservation, OCR/AI extraction, correction, patient matching and independent verification statuses.
- Patient records created from prescriptions rather than standalone manual registration. Either name or mobile number is required to create a record; email is optional.
- Search by name, mobile number, patient ID and optionally email; allow multiple patients to share a phone number.
- Prescription card history, including multiple dated consultation entries on the same physical card and successive photographs of that card.
- Baseline security, private document storage and minimum security and modification logging (see section 10).
- Only the main clinic's records are in scope. External hospitals are not included in the private patient database.

### Version 2 (future)

- V2-04 covers database and private document backups, scheduling and tested restoration. V1 staff workflows use synthetic data until these safeguards and clinical approvals are in place.

- Richer patient timeline, multi-location practice and authorized cross-location record linking.
- Follow-up scheduling and configurable WhatsApp reminders one or two days before consultation. Reminder delivery depends on reliable scheduled consultation data; full appointment and slot management remains V3/4.
- Detailed audit history, access reports, change comparison and administrative reporting.

### Version 3/4 (future)

- Walk-in registration and internal appointment management.
- Online appointment booking and slot allocation.
- Patient signup and identity verification, and access only to the patient's own records. Shared phone numbers must not grant access to every record associated with that number.
- Patient-facing medical records portal.

## 3. User roles and authentication

Doctor accounts are pre-provisioned by an authorized deployment administrator. Each doctor has individual credentials and is an application administrator. The intent is that doctors do not require public signup or approval. Do not store fixed passwords in source code or GitHub: use an initial account provisioning mechanism with a secure, changeable password and a password hash.

Receptionists register through a dedicated staff signup page and await doctor approval. Public signup must never grant access to patient records or allow users to choose privileged roles.

Account states: pending approval, active, rejected or disabled. Doctors can approve, reject, assign or change permission levels, and disable/re-enable accounts. Disabled accounts and reduced permissions must take effect on existing sessions as well as subsequent logins. Access is enforced server-side on every protected action.

### Approved role-based access control

| Capability | View only | Scan / limited edit | Admin-level edit | Doctor |
|---|---|---|---|---|
| Search patients and view authorized history | Yes | Yes | Yes | Yes |
| Capture/upload prescriptions | No | Yes | Yes | Yes |
| Review processing status | Yes | Yes | Yes | Yes |
| Correct identity and select/attach patient | No | Yes | Yes | Yes |
| Edit clinical prescription content | No | No | Yes | Yes |
| Mark patient identity staff-reviewed | No | Yes | Yes | Yes |
| Mark clinical extraction staff-reviewed | No | No | Yes | Yes |
| Mark information doctor-verified | No | No | No | Yes |
| Approve, reject or disable staff; assign, change or revoke permissions | No | No | No | Yes |

Admin-level editing permits record management equivalent to the doctor's editing powers, but a receptionist's action must not be labeled doctor verification. Account administration is strictly doctor-only, even for elevated receptionist accounts. Record access and role scope must reflect clinic authorization and minimum necessary access. The limited-edit role may correct identity details, resolve unmatched uploads and attach a card, without changing clinical fields.

## 4. Clinic workflow

1. Patient arrives as a walk-in or after arranging an appointment by phone.
2. Receptionist welcomes the patient and the patient waits.
3. Doctor consults, treats and writes on a paper prescription or existing patient card.
4. Authorized staff photographs the card and submits it before the patient takes it away, or uploads an existing authorized copy.
5. Backend securely saves the original image, records uploader and upload timestamp, then processes the image asynchronously.
6. OCR/AI attempts to extract patient identity and dated clinical entries.
7. The app identifies possible patient matches and keeps uncertain items available for resolution.
8. Authorized staff may correct identity and associate a record; doctors and elevated editors may correct clinical extraction.
9. Doctor may verify patient information and extracted prescription information independently. Uploading without verification is explicitly supported.

No registration form before consultation, check-in, appointment system or follow-up reminder is required for V1.

## 5. Patient identity, search and matching

### Required fields and record rules

- Name OR mobile number: at least one usable value is necessary for a patient record.
- Email: optional; capture only when provided.
- Generate a unique patient ID independent of name and phone.
- Record created/updated timestamps and verification metadata.
- A phone number is a searchable contact field, not a unique patient identifier; database indexes must permit duplicate mobile numbers. Names are also not unique.

| Extraction result | Action |
|---|---|
| Name and phone | Search for possible matches. Propose matching records; create an unverified record if no suitable existing patient is found. |
| Name only | Allow an unverified record with missing phone; show possible name matches as suggestions but do not automatically link based on name alone. |
| Phone only | Allow an unverified record with missing name; show all existing patients sharing the phone and require explicit selection if linking. |
| Neither | Preserve upload in a Needs identification queue; no patient record until an authorized user resolves at least one field. |
| Multiple matching records | Show all candidates with patient ID, name and phone where available; allow explicit selection, or creation of a separate patient from the upload. |

Do not silently merge or overwrite a verified identity based on OCR. Normalization of phone formats must not impose uniqueness. Unreadable values remain null rather than invented placeholders. Where an unverified provisional record later turns out to be an existing patient, an authorized user resolves/reassigns its upload; avoid permanent automatic merges.

Search by whole or partial name, normalized phone, unique patient ID, and email when supplied. A shared mobile search must show every corresponding patient, including a parent’s multiple children. Name-only and phone-only records display missing information and verification status clearly.

## 6. Prescription card and consultation history

A paper prescription may be used as a patient notebook, with new dates, revisit observations or treatment entries added over time. Do not assume one prescription upload equals one consultation.

- A Patient can have multiple Prescription Cards and dated Consultations.
- A Prescription Card is a logical representation of a physical sheet or notebook.
- A card can have multiple immutable Upload Snapshots, including one or more photographed pages, captured at different times.
- One snapshot can represent multiple consultation entries.
- Each new dated consultation entry is proposed individually and may be linked to an existing consultation. Re-uploaded old entries must not silently create duplicate visits.
- Different dates can denote distinct consultations; multiple visits on the same date may also be legitimate. Do not deduplicate on date alone.
- For V1, allow authorized staff to select an existing card or create a new card from the upload; use extraction as a suggestion rather than forcing automatic card matching.
- Original photos remain unchanged. Image upload date is separate from consultation date; unknown or illegible dates remain unspecified.
- A patient history view shows cards, latest and previous snapshots, dated entries, processing/verification statuses and originals. Prior prescriptions are accessible alongside a current consultation without building a full timeline feature.

Example: a card is first photographed on 1 December with an entry dated 1 December. The same card is photographed on 15 December after a follow-up entry is added. Both images remain available; only the new consultation entry is added after review.

## 7. Prescription ingestion and extraction

### Upload and processing

- Mobile camera capture and image file selection; common image types. PDF support where practical (not required for the initial POC).
- Store documents in private S3/R2 object storage. Upload progress, asynchronous processing state, retry and failure handling.
- Extract patient name and mobile if legible; email only if available. Attempt to identify dated consultation entries, diagnosis/observations, medicines, dose, frequency, duration and notes.
- Distinguish the patient's details from printed clinic contact numbers, doctor names and letterhead.
- Preserve the raw OCR output and editable structured extraction. Unknown or unreadable fields remain null or flagged. Never infer missing medicines, doses, names or digits.
- Validate extraction output server-side and treat it as untrusted data. Do not enable automatic clinical recommendations.

### Selected OCR provider and proof-of-concept validation

Use Google Cloud Vision DOCUMENT_TEXT_DETECTION plus simple Next.js server-side parsing/validation (e.g. normalization and phone candidate extraction). The service lists the first 1,000 units/month at no charge, followed by a standard published rate of USD 1.50 per 1,000 units in the next tier. Each processed page/image is a unit for one OCR feature; reprocessing consumes additional units. Cloud billing must be enabled. Implement an application usage cap to avoid unexpected OCR charges.

Google Cloud Vision is the selected V1 starting provider. Alternative OCR or multimodal AI providers are out of the initial implementation scope; consider them later only if the pilot identifies a material accuracy or cost gap. No provider has yet been benchmarked against the clinic's handwriting.

Use a representative set of 30–50 fictional cards handwritten by the doctors, including shared phone numbers, unclear writing, card updates and multiple dates. Measure exact name and phone extraction, correct separation of new/old visits, clinical transcription mistakes, unresolved cases, review time, and per-page cost. Production use of real records requires prior review of provider terms, data handling, authorization, applicable obligations and clinic safeguards.

## 8. Processing, edits and verification

Use separate states rather than conflating OCR success with doctor approval:

- Upload processing: uploaded, processing, extraction completed, failed.
- Patient/card association: needs identification, candidate match, linked.
- Patient identity: unverified, staff-reviewed (optional), doctor-verified.
- Prescription extraction: unreviewed, staff-reviewed (if permitted), doctor-verified; indicate unreadable fields even if reviewed.

Authorized operators may fix extraction, and doctors may approve a partially legible prescription without requiring every optional clinical field to be completed. The doctor verifies what can be read and records unresolved fields explicitly. Verification does not imply that blank or unknown values were confirmed. A later material edit resets the affected verified state for re-review; preserve previous verification metadata and make the current review status clear.

Keep original image/snapshot and raw extraction intact. Show edited values in the application; verification captures the actual reviewer, time and scope.

## 9. Dashboard and portfolio

Private dashboard priorities: large patient search, capture/upload shortcut where permitted, recent patients, recent uploads, needs identification, pending reviews and failed processing. Provide simple labels, prominent actions, mobile camera support, clear empty/error states, and no appointment or follow-up widgets until those features exist.

Public portfolio uses the official clinic brand and the two named doctors. Include homepage, clinic information, validated qualifications and experience, services, affiliations, location and phone/contact links. Online booking and patient login are not part of V1. No patient information is accessible on public pages.

## 10. Nonfunctional requirements and security

- Server-side authorization, least privilege, secure session handling, input and upload validation, rate limiting and protected staff signup.
- Encrypt in transit and at rest; store object keys rather than public document URLs; authorize every access and use short-lived signed URLs or secure streaming.
- Preserve originals and prevent destructive changes without authorized handling.
- Avoid patient data in application logs, development environments and unapproved AI tools. Use synthetic data for development and demos.
- Keep baseline metadata for uploader, modifier, verifier, timestamps, patient association and staff approval/role/revocation actions. Log sensitive-record access and security-relevant changes using identifiers rather than medical contents before going live. Minimum security and modification logging is required in V1. Defer the full audit dashboard, advanced reporting and interactive change history to V2.
- Confirm applicable privacy, consent, record retention and deletion requirements with the clinic before real patient data is processed anywhere.
- Responsive interface, quick search, asynchronous processing and visible upload progress; do not promise OCR accuracy or uninterrupted free-tier availability.

## 11. Technology stack

| Layer | Proposed choice |
|---|---|
| Frontend/backend | Next.js / React, server-side APIs |
| Database | MongoDB |
| Object storage | AWS S3 or Cloudflare R2 |
| OCR | Google Cloud Vision (selected); validate on synthetic data before rollout |
| Email | Resend (optional staff/account communication; patient emails not required) |
| Hosting | Vercel or AWS, to be decided |
| UI design | Google Stitch |
| Development | OpenAI Codex with Stitch MCP |

Keep extraction behind a provider interface so a different service can be selected later without redesigning patient/card logic. Do not store provider keys in GitHub. Final hosting, authentication library, job processing and schema design follow PRD confirmation.

## 12. Conceptual data model

| Entity | Purpose / illustrative fields |
|---|---|
| User | userId, individual login, account type, permission level, account status, approvedBy, timestamps |
| Patient | patientId, nullable name, nullable normalized phone, optional email, verification status, timestamps |
| PrescriptionCard | cardId, patientId, createdAt, optional reference/label |
| UploadSnapshot | uploadId, nullable cardId/patientId, private object keys, uploadedBy, uploadedAt, processing/association status, raw extraction |
| Consultation | consultationId, patientId, optional date, clinical fields, source card/snapshot references, review metadata |
| ClinicLocation | locationId and main clinic address (one clinic in V1) |

Logical relationships are not a final MongoDB schema. Preserve the relationship between source images, extracted entries and corrected values.

## 13. V1 acceptance criteria

1. Public portfolio works on mobile and desktop.
2. Individual doctors can log in; receptionist signup is pending until approved. Only doctors may approve, reject, disable staff or assign, change or revoke access; disabled staff and changed permissions are enforced, including existing sessions.
3. View-only staff cannot upload or edit; scan/limited-edit staff can upload and resolve patient identity but cannot edit clinical content; admin-edit staff have elevated record editing without falsely marking their actions doctor-verified.
4. Authorized staff can capture/upload a photo without waiting for doctor review; original is private and retained on extraction failure.
5. A patient record may be created with only name or only phone; email is optional.
6. An upload with neither name nor phone remains available in the identification queue and creates no patient record prematurely.
7. Multiple patients can share one phone number; search returns all of them; linking requires explicit selection when ambiguous.
8. Patient search supports name, phone, patient ID and available email.
9. A doctor can correct information and independently verify patient identity and clinical extraction. Unreadable fields can remain explicitly unknown.
10. A prescription card can be photographed again, with older and new consultation entries preserved without silently duplicating visits.
11. Original image(s), history and verification status are accessible to authorized users.
12. Dashboard displays recent records and processing/identification/review states.
13. Unauthorized users cannot access patient records or original images.
14. The synthetic POC uses Google Cloud Vision, demonstrates extraction and correction, documents sample results, and has a configurable OCR usage cap.
15. Minimum security and modification logs capture upload, editing, verification, association and staff access changes with actor IDs and timestamps; sensitive record access is logged without copying medical content into log messages. No full audit dashboard is required.

## 14. Explicit V1 exclusions

Standalone manual registration, appointment/slot management, walk-in workflow, public booking, follow-up scheduling and WhatsApp reminders, patient signup/portal, advanced timeline, external hospital records, multi-location management and automatic cross-hospital identity joins. Advanced audit/reporting UI is deferred, not basic security controls.

## 15. Approval and implementation decisions

### Approved product decisions (22 December 2026)

- Only doctors approve staff, assign or revoke permissions and disable accounts; receptionist admin-edit access does not grant staff administration.
- Google Cloud Vision is the selected OCR provider for the initial release and POC.
- Minimum security and modification logging is part of V1; the full audit dashboard is deferred to V2.

### Remaining technical design and release-readiness items

These are implementation and validation tasks, not unresolved V1 feature-scope decisions.

- Map screen flows and states, including unmatched uploads, shared mobile numbers, repeat card captures and permission-specific actions.
- Define logical relationships, physical MongoDB schema, indexes, validation rules and record association/reassignment behaviour.
- Establish API contracts, authentication and authorization implementation, asynchronous processing, idempotency, retry and secure image access.
- Validate Google Cloud Vision on synthetic handwritten cards; record accuracy, review time and usage, and revisit the provider only if the pilot warrants a change.
- Choose hosting, object storage, authentication library and job processing infrastructure.
- Confirm multi-page/partial capture behaviour with the clinic; the model permits multiple pages and snapshots.
- Verify portfolio content and domain availability. Complete privacy, retention, access-control, backup and security checks before processing real patient data.

## Sources for the OCR and security approach

Checked 21 December 2026; prices and quotas may change.

- Google Cloud Vision pricing: https://cloud.google.com/vision/pricing
- Handwriting detection: https://docs.cloud.google.com/vision/docs/handwriting
- Vision setup/billing: https://docs.cloud.google.com/vision/docs/setup
- Cloud Vision data usage: https://docs.cloud.google.com/vision/docs/data-usage
- OWASP logging guidance: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP secrets management: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html

## 16. Recommended delivery sequence

1. Confirm end-to-end user journeys, screen inventory and edge-case states from this approved PRD.
2. Run a small Google Cloud Vision POC on synthetic handwritten cards to validate extraction and inform the data model.
3. Produce system architecture and conceptual data design; then design MongoDB collections, relationships, indexes and constraints.
4. Define API contracts, role requirements, errors, processing states and idempotency; iterate with the database design where necessary.
5. Prepare Stitch prompts for public portfolio and private mobile-first dashboard; validate designs against workflows and API/data requirements. Public portfolio visual design may begin independently once verified content is available.
6. Establish Codex project instructions, engineering conventions, test strategy and implementation milestones; build incrementally and validate against section 13.
7. Conduct a synthetic-data demo and review with doctors; complete production readiness checks before live clinic use.

**Change control:** This approved PRD is the V1 product baseline. Record any material scope change in a subsequent revision rather than silently expanding V1. Technical designs may evolve without changing approved product requirements.
