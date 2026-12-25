# F16 · Prescription history and secure document viewing design prompt

Copy the entire text block into the existing Manoj Clinic Stitch project.

```text
Design F16, Prescription history and secure document viewing, for the private staff portal of Sri Venkateswara Multispeciality Dental Clinic & Implant Centre, Triplicane, Chennai. Extend the existing F10–F12 Stitch screens. Keep the full clinic name, deep green #004134, off-white #F8FAF7, white cards, editorial headings, legible sans-serif labels and familiar line icons. Reuse the desktop sidebar and mobile bottom navigation with Dashboard, Patients, Uploads, doctor-only Staff access and Account. Keep the signed-in name, role and Sign out. Show one staff role per frame. No role switcher or mock-state controls.

Extend the F11 patient details screen at /staff/patients/[id] and the prescription card detail at /staff/patients/[id]/cards/[cardId]. Help staff answer “Which visits belong to this card?” and “What did the original page show?” Make returning to the current consultation effortless. Use a compact clinical history, without a global timeline or reporting dashboard.

Create four paired screens at 390 px mobile and 1440 px desktop, eight main frames. Name each “F16 · [screen] · [device]”. Show a View only receptionist on mobile and a Doctor on desktop. All active roles can view authorized history. Hide capture from View only. Show Capture prescription to upload-authorized staff. Review or correction shortcuts appear only for authorized roles and open the existing review flow. Keep the history and original viewer read-only.

1. Patient history overview
Show Mira Sample, PT-1042, with compact identity details and a separate identity verification badge. Keep “Back to results” and restore the patient search and selection. List two physical prescription cards, C-201 and C-202, with distinct IDs, latest upload date, available consultation dates and review status. Label unknown dates “Date not recorded”. Include a first-visit variant with no cards. Do not imply a new consultation for every photograph.

2. Card C-201 · Consultations and uploads
Use two clearly labeled sections or tabs. Under Consultations show entries dated 15 Dec and 1 Dec 2026 with unique references, readable field summaries, review status and links to the relevant source page. Show older visits newest first with unknown dates grouped separately. Include a variant with two different consultations on 15 Dec. Under Uploaded copies show UP-1048, 2 pages, uploaded 15 Dec 2026 at 10:28 AM IST, and UP-1020, 1 page, uploaded 2 Dec. Label Latest and Earlier. Both photographs contain the 1 Dec entry. Display one consultation linked to both sources. Never replace the earlier photograph. Keep upload time distinct from visit date.

3. Consultation detail and comparison
Show the 15 Dec entry with “Sample note A”, a separately labeled unreadable dose and a clinical review badge. Show a reviewer and timestamp only when a review exists. Include a “Needs re-review” variant alongside an unchanged, verified patient identity. Keep raw machine text separate from current corrected values. On desktop retain the current visit while opening a previous entry in an adjacent panel. On mobile use “View previous visit” and a clear “Return to 15 Dec visit” action. Preserve the current card, tab and position when closing a comparison.

4. Private original viewer
Open UP-1048 on page 2 of 2 from a consultation. Display the patient ID, card ID, upload reference, selected page and capture timestamp. Give the document most of the screen. Provide zoom in, zoom out, Fit page, Previous page, Next page, and Close. Use accessible controls in addition to touch gestures. Offer a clearly labeled switch between Latest and Earlier copies. On mobile use a full-screen viewer with a persistent close control and compact bottom toolbar. Restore focus to the originating entry when closed. Keep the image unaltered. Omit public links, sharing, download, printing, deletion and overwrite controls.

Show compact states for history loading, no prior visits, incomplete extraction with an available original, an unavailable image with Retry, offline access, and permission or session expiry. Recheck access when retrying. Immediately remove private previews and patient information when access is lost. A failed image request should not imply that the record was deleted. Do not expose a stale preview while switching patients.

Use only fictional data. Mark any sample paper “SYNTHETIC SAMPLE”. Do not use real medical records, realistic treatment instructions, public storage URLs, object keys or credentials. Use concise English copy and IST timestamps. Ensure 44 px touch targets, visible keyboard focus, accessible status announcements, labels independent of color and no horizontal overflow. Keep sticky actions clear of navigation and mobile safe areas. Show the primary action and its destination in each state. Deliver high-fidelity interface frames, without code, implementation notes or developer labels.
```
