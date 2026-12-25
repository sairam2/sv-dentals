# Database Design — V1.0

**Feature:** F07 — Technical design and Google Cloud Vision POC  
**Status:** Final whole-V1 database design baseline approved by the user  
**Date:** 22 December 2026  
**Depends on:** User-approved whole-V1 [System Design](system-design.md) and [REST API Design](api-design.md)  
**Baseline:** [Approved PRD](../PRD.md), [User flows](../USER-FLOWS.md)

This design defines MongoDB data ownership and relationships for the entire V1 product. It is not yet a production migration plan. The OCR POC uses only synthetic data and a small subset of these records. MongoDB Atlas free tier remains limited to synthetic POC data until a separate production security, privacy, backup and operating-cost review is approved.

## 1. Database design goals

- Model staff accounts and approval, patient identity, physical cards, immutable uploads, consultations, verification and required security/modification events.
- Preserve original image snapshots and raw OCR separately from edited structured data.
- Support multiple patients sharing a phone number and multiple visits on one physical card.
- Never silently merge patients, overwrite source images, infer unreadable data or label OCR success as verification.
- Keep images in private R2, not as binary data in MongoDB.
- Keep personally identifying/clinical values out of general logs and avoid unnecessary duplication of OCR content.
- Define state for failures/retries and usage-cap accounting without requiring an always-on listener for the synchronous POC.

## 2. Storage boundaries and identifiers

| Data | Proposed location | Notes |
|---|---|---|
| Staff, patients, cards, consultations, uploads, processing state, verification state, usage and audit metadata | MongoDB Atlas | API-only access from the trusted server. No browser connection to Atlas. |
| Original prescription images | Private Cloudflare R2 | Immutable object snapshots. Store opaque object keys in Mongo; never put a patient name/phone in an object key. |
| Session secrets, Vision credentials, R2 credentials and signing secrets | Deployment secret manager/environment | Not stored in source control or ordinary Mongo documents. Exact provider configuration remains open. |
| Raw Vision output and structured extracted fields | MongoDB, access-controlled | Sensitive record data. Raw provider output is untrusted and retained separately from corrected values. Size/retention limits remain open. |

Use MongoDB ObjectId or another opaque primary key internally, but expose an opaque API identifier. A separate patient-facing `patientId` is generated independently of patient name and phone. Whether that identifier is the Mongo `_id` or a separate value is left for review.

## 3. Proposed collections and relationships

The collections below are logical proposals. Exact BSON field names, validators, embedding decisions and indexes are for review.

### `users`

One record for each provisioned doctor or approved/pending receptionist account.

Proposed fields:

- Internal user ID and external auth-provider subject ID.
- Account type (`doctor` or `receptionist`), receptionist permission level where applicable, and account state (`pending`, `active`, `rejected`, `disabled`).
- Creation/update times, approver actor/time, and permission/account revision for session-revocation checks.
- No fixed or plaintext password. Credential storage belongs to the chosen auth provider.

Proposed constraints: provider subject must identify a single account; doctor and receptionist administration remains doctor-only. The unique login attribute and whether pending requests create a user record or remain separate are open choices.

### `staffRequests`

Receptionist access requests that have not yet been approved or rejected.

Proposed fields: request ID, minimum application/contact fields required for review, submission time, request state, reviewer actor/time and outcome. A request does not grant access or permit the applicant to select a role. Retention after rejection/approval requires clinic policy review.

### `patients`

One clinic patient identity record.

Proposed fields: unique patient ID; nullable name, normalized phone and optional email; current identity verification state; creator/updater and timestamps; current revision.

Constraints:

- At least one usable name or phone is required when creating a patient from an upload.
- Name and phone are not unique; a shared phone returns all matches.
- Missing or unreadable fields stay null/unknown.
- No automatic merge by name, phone or OCR confidence.

### `prescriptionCards`

Logical representation of a physical prescription sheet/notebook for one patient.

Proposed fields: card ID, patient ID, optional clinic-safe label/reference, creation/update actor and time, current revision/state. One patient can have multiple cards; one card can have multiple snapshots.

### `uploadSnapshots`

F12 uses the existing `staffLimits` collection for one upload window per actor. Before creating a transfer, an atomic MongoDB update drops expired entries and admits at most 20 distinct request-key digests in a rolling ten minutes. Concurrent starts with the same key share one slot. Existing transfer lookups bypass admission. A failed insert after admission can hold a slot until expiry, but the same key can retry without an additional charge. The expiry index removes idle windows. Rejections do not extend them.

F12 implementation update, 24 December 2026. Each confirmed submission is one immutable snapshot with an ordered `pages` array. Each page contains a private object key, MIME type, byte size and SHA-256. The snapshot stores the bucket, reference, page count, actor, displayed uploader name, server time, independent storage and processing states, and an embedded creation event. The role and time checks are made by the server. Only validated submissions enter this collection.

The separate `uploadTransfers` collection reserves a unique actor and request-key digest, upload reference, ordered manifest, private object keys and confirmed page indexes. The transfer and its final snapshot share a MongoDB ID. Conditional writes prevent original replacement, and an insert-only upsert prevents duplicate publication. Partial transfers never appear in the completed list. Retention and reconciliation for pending objects remain open before live use.

One submitted snapshot is retained even when OCR later fails and there is no patient association.

Proposed fields:

- Upload ID, uploader ID/time, R2 bucket reference and opaque object key, content type, byte size and integrity checksum.
- Storage state, OCR processing state, association state, optional patient/card reference, current extraction revision pointer, created/updated time and record revision.
- Separate current identity-review and clinical-review pointers/statuses only if needed by the API; detailed history belongs in review/audit events.

An upload can be unassociated. A re-upload creates a new immutable snapshot. Never use its bucket/key/prefix to represent verification. Avoid storing raw image bytes in MongoDB.

### `processingAttempts`

Proposed separate record for each OCR attempt against an upload, including retries.

Fields: attempt ID, upload ID, provider/feature, start/end times, state, usage units, safe error category, and raw Vision response or protected reference if large. Do not log OCR text. Keep attempt history rather than replacing a prior response. Whether raw responses are embedded or stored separately is open based on size and Atlas limits.

### `consultations`

One proposed dated or undated visit/entry associated with a patient and optionally a card and source snapshot.

Proposed fields: consultation ID, patient ID, optional card ID, source upload/attempt reference, optional consultation date, corrected/structured clinical fields, unreadable/unknown markers, current clinical review state and revision. Preserve source traceability.

One upload can yield several proposed consultation entries. Two visits may occur on the same date; date alone is not a duplicate key. Re-uploaded old visits must be explicitly matched rather than silently duplicated. Exact edit history is represented by audit/review metadata, not by overwriting source OCR.

### `reviewEvents` (or equivalent append-only review records)

Proposed append-only events for identity review and clinical extraction review, including scope, result, actor ID, actor role, time, revision reviewed and unresolved fields/status. Doctor verification must be distinct from receptionist staff review. A current status may be duplicated on the patient/consultation for efficient reads, but the event record is the history source.

### `auditEvents`

Minimum security/modification events required for V1: upload created/retried, original accessed, patient association changed, identity/clinical value corrected, review/verification recorded, staff request handled, permission/account state changed, and security-relevant denials where useful.

Store event ID, actor, actor role, action, target type/ID, time, request/correlation ID and safe metadata. Do not copy patient names, phones, prescriptions, raw OCR or image bytes into event payloads. Full audit dashboard is not required.

### `usageCounters` (proposal)

Support the configurable OCR usage cap by period/provider/feature. Updates must be atomic enough to avoid concurrent requests exceeding the approved cap. Exact counter shape, period/timezone, reset/override process and reconciliation against `processingAttempts` need review.

## 4. Relationships

```mermaid
erDiagram
  USER ||--o{ STAFF_REQUEST : reviews
  USER ||--o{ UPLOAD_SNAPSHOT : uploads
  PATIENT ||--o{ PRESCRIPTION_CARD : owns
  PATIENT ||--o{ CONSULTATION : has
  PRESCRIPTION_CARD ||--o{ UPLOAD_SNAPSHOT : captures
  UPLOAD_SNAPSHOT ||--o{ PROCESSING_ATTEMPT : processes
  UPLOAD_SNAPSHOT ||--o{ CONSULTATION : proposes
  USER ||--o{ REVIEW_EVENT : performs
  USER ||--o{ AUDIT_EVENT : acts
```

One upload may be unassociated or may have multiple extracted consultations. Associations to patient/card/consultation are explicit decisions and must retain their source upload references. The diagram is conceptual; it does not decide embedding versus references.

## 5. Index and query proposals

Indexes must support the approved workflows while preserving non-unique identity values:

- Unique internal keys for each collection and a unique independent patient ID.
- Non-unique normalized-phone index and name search support; never unique indexes on patient name or mobile.
- Staff account lookup by provider subject and state; doctor-only staff management queries by account state/role.
- Upload listing by processing state, association state, creation time and optional patient/card reference.
- Card history by patient and creation time; consultations by patient/card and consultation date while allowing missing dates and multiple same-date visits.
- Processing attempts by upload and start time; audit/review events by target and time plus actor/time for scoped review.
- Atlas Search or ordinary normalized indexes for partial name/email lookup remains an implementation choice. Explain shared phone behavior in API/UI regardless of search index type.

Do not create uniqueness by phone/name. Exact compound indexes, partial filters, sort order and Atlas free-tier support must be validated against target query shapes in the Database Design review.

## 6. State and write invariants

- Storage, OCR processing, association, identity review and clinical review are separate dimensions.
- OCR success moves processing state only; it does not create verified patient/clinical state.
- Raw Vision output is immutable per processing attempt. Corrected fields create a new current extraction/consultation revision and preserve actor/time history.
- Image object key remains stable and private. A later photograph of a physical card gets a new snapshot and does not overwrite an earlier one.
- A material identity edit invalidates identity verification; a material clinical edit invalidates clinical verification. Preserve the prior review event.
- At least one usable name or phone is needed for a patient created from an upload. If neither exists, keep upload unmatched.
- Shared phone matches return all candidates and require explicit selection. No auto-merge or date-only consultation deduplication.
- A disabled or changed-permission user is denied based on current account/permission state, including an already-issued session.
- Audit events contain actor/time/action identifiers but no copied clinical values.

## 7. R2/Mongo consistency, retries and cleanup

R2 and MongoDB do not share a transaction. Proposed flow writes the original to R2 and persists upload/processing metadata; failures between these systems must be recoverable.

Draft direction:

- Generate an opaque upload ID and deterministic non-PII object key before persistence.
- Track storage and OCR states separately; retain the original when OCR fails.
- Repeated upload requests use an idempotency key and return/recover the same logical upload rather than silently creating duplicates.
- Maintain a reconciliation/cleanup process for an R2 object written without its Mongo record and a record whose expected object is missing. Do not delete an original because extraction or verification failed.
- Each OCR retry creates an attempt linked to the same upload and consumes usage units; successful prior attempts remain traceable.

Exact ordering, idempotency retention, reconciliation frequency, safe orphan deletion criteria and retry locks are open for review. Avoid destructive R2 lifecycle policies until retention/deletion requirements are confirmed.

## 8. Privacy, retention, backup and operational boundaries

- Atlas and R2 are private backend stores; all reads/writes go through authenticated server APIs with role and record-level authorization.
- POC database contains synthetic data only. Free-tier capacity, support, backup/restore and security characteristics must be reviewed before any production patient data is considered.
- Encryption in transit and at rest must be configured and verified for each provider; region/residency selection is unresolved.
- Define retention, correction/deletion, legal hold, patient request and backup expiry with the clinic before live data. No retention period is invented here.
- V2-04 covers backups and a restore test before real patient data is used. Backup provider, frequency, recovery point/time objectives and restore responsibility remain open.
- Add only minimum audit/modification data required by V1; the full audit dashboard/history comparison is deferred.
- Measure record and OCR response sizes. Do not store image binaries in Atlas; decide whether large raw OCR responses are embedded or held as restricted objects.

## 9. POC subset and acceptance evidence

The first smoke test needs only a synthetic staff actor, one synthetic upload snapshot, one processing attempt, raw Vision output, a validated extraction result and minimal usage count. It must confirm private original retention, retry behavior, status separation and the application-level cap.

The later 30–50 fictional-card benchmark should exercise shared fictional phone numbers, missing identity, illegible values, repeated card snapshots, multiple same-day consultations and field-level corrections. Use AI-generated examples for pipeline smoke tests only unless they are demonstrated to represent the clinic’s handwriting. Do not use a real or internet-found patient prescription in the POC.

F07 is not complete until the POC evidence and benchmark, cost/usage cap, error cases, and approved whole-V1 system/API/database design are recorded.

## 10. Implementation gates

1. Should `staffRequests` be separate from `users`, or should pending users share one collection?
2. Which staff and patient login attributes are required/unique? Keep patient name and phone non-unique.
3. Should current review state be embedded on patient/consultation with append-only `reviewEvents`, or kept fully separate?
4. How should OCR raw output and extraction revisions be stored to respect document-size limits and protect sensitive content?
5. What fields are essential for an upload, card, consultation, actor/access event and correction snapshot?
6. How should Atlas Search/partial matching be implemented for the free-tier POC and production plan?
7. What idempotency retention, OCR usage counter period/cap, retry lock and R2/Mongo reconciliation policy are acceptable?
8. What retention/deletion, region, encryption, backup and restore requirements must clinic/security reviewers approve before live data?
9. What MongoDB Atlas configuration/plan is required before production; the free tier is limited to synthetic POC data under this draft.

## 11. Approval and implementation boundaries

The user approved this whole-V1 database design baseline. The implementation gates above must be resolved before the affected feature is implemented. This design does not authorize real patient data, production deployment or a schema migration without the required privacy/security, backup and restore review.
