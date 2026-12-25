# F17 · Shared security, session and recovery states design prompt

Copy the entire text block into the existing Manoj Clinic Stitch project.

```text
Design F17, Shared security, session and recovery states, for the private staff portal of Sri Venkateswara Multispeciality Dental Clinic & Implant Centre, Triplicane, Chennai. Extend the existing F10–F12 Stitch screens. Keep the full clinic name, deep green #004134, off-white #F8FAF7, white cards, editorial headings, legible sans-serif labels and familiar line icons. Reuse the desktop sidebar and mobile bottom navigation with Dashboard, Patients, Uploads, doctor-only Staff access and Account. Keep the signed-in name, role and Sign out. Show one staff role per frame. No role switcher or mock-state controls.

This is a component and interaction study for the V1 release. Apply the shared states to existing staff screens. Do not create a Security tab, an operations console, an audit dashboard, backup controls, a release checklist or a staff-facing OCR benchmark. Logging, backup restoration, usage enforcement and release testing are engineering work outside these screens. Do not claim compliance, backup success or readiness for real patient data.

Create four paired interaction sheets at 390 px mobile and 1440 px desktop, eight sheets total. Name each “F17 · [state family] · [device]”. Give each variant a separate artboard or clearly separated panel with its own heading and action. Show a single realistic state per panel. Put design annotations outside the interface. Use plain language that tells a receptionist what happened, what is safe and what to do next.

1. Session and permission changes
Reuse the F08 signed-out and access-denied layouts. While checking authorization show “Checking access…” with a neutral skeleton. For expiry show “Your session has expired. Sign in again to continue.” For revoked access show “Your access has changed. Sign in again.” For an active View only receptionist opening capture directly show “Upload permission required” and “View uploads”. For a receptionist opening Staff access show “Access denied” and “Back to dashboard”. With no valid session, remove private navigation and show only the clinic brand and safe sign-in actions. Never expose the previous patient, search text, document, cached preview or a blurred copy underneath a message.

2. Private record and document recovery
Show a private viewer losing authorization while open. Replace the document immediately with a neutral surface. Provide separate panels for a temporary image load failure, “Record unavailable” and a failed permission check. Retry must recheck access before showing any content. Avoid revealing whether a restricted record exists. When authorized, offer Back to history or Back to uploads. When signed out, use Sign in. Never show a stack trace, provider name, raw request, document URL or internal error code.

3. Interrupted work and safe retry
Extend F12 and F13. Show “Checking upload status” after an uncertain response. A confirmed upload displays one receipt and “View uploads”. A confirmed interruption displays “Retry upload” for the existing submission. Include an offline draft with unsent pages retained only in the current authorized tab. Include a rate-limit banner for a new submission with “Upload limit reached. Keep this tab open and retry in 3 minutes.” The time is illustrative and must reflect the actual server wait. Do not block checking an existing receipt. Show a distinct OCR usage-limit variant where the original is already safe, extraction is paused and “View uploads” is available. Do not confuse this with a failed upload.

4. Changes, conflicts and feedback
Apply to patient identity and prescription review. Show Saving with duplicate submission prevented, a successful save with reviewer and time where applicable, a stale revision with Reload and compare, and an interrupted save with status checking. Preserve safe unsaved values only while access remains valid. Show a confirmation before leaving an unsaved draft. Offer Stay and Discard changes. Include an example of a material clinical correction reopening only the affected review. Use compact, readable attribution without an interactive audit trail.

Show focus placement on the first meaningful action, keyboard return after dialogs, a screen-reader announcement for asynchronous outcomes and a reduced-motion loading state. Use one visually dominant recovery action per state. Avoid automatic retry loops or promises of offline recovery.

Use only fictional data. Mark any sample paper “SYNTHETIC SAMPLE”. Do not use real medical records, realistic treatment instructions, public storage URLs, object keys or credentials. Use concise English copy and IST timestamps. Ensure 44 px touch targets, visible keyboard focus, accessible status announcements, labels independent of color and no horizontal overflow. Keep sticky actions clear of navigation and mobile safe areas. Show the primary action and its destination in each state. Deliver high-fidelity interface frames, without code, implementation notes or developer labels.
```
