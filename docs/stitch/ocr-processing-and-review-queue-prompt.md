# F13 · OCR processing and review queue design prompt

Copy the entire text block into the existing Manoj Clinic Stitch project.

```text
Design F13, OCR processing and review queue, for the private staff portal of Sri Venkateswara Multispeciality Dental Clinic & Implant Centre, Triplicane, Chennai. Extend the existing F10–F12 Stitch screens. Keep the full clinic name, deep green #004134, off-white #F8FAF7, white cards, editorial headings, legible sans-serif labels and familiar line icons. Reuse the desktop sidebar and mobile bottom navigation with Dashboard, Patients, Uploads, doctor-only Staff access and Account. Keep the signed-in name, role and Sign out. Show one staff role per frame. No role switcher or mock-state controls.

Help staff answer three questions immediately. Is the original safe? Has text extraction finished? What needs a person’s attention? Continue from the F12 receipt and its existing Uploads queue. Do not create another top-level navigation destination.

Create four paired screens at 390 px mobile and 1440 px desktop, eight main frames in total. Name each “F13 · [screen] · [device]”. Use a Scan / limited edit receptionist for the phone queue and a Doctor for desktop. Use an Admin-level edit receptionist for the phone extraction preview. Provide a compact View only variant with status and permitted read-only actions.

1. Processing and review queue · /staff/uploads
Extend the existing newest-first queue. Include All, Processing, Needs identification, Pending review and Failed filters. Show the selected filter, Clear filter, a visible range and Previous and Next. Dashboard queue chips open the matching filter. Preserve the filter, page and focused row when returning. Show reference, page count, uploaded by, time and an action. Use a desktop table and stacked mobile cards. Omit clinical text and images in the list.

Use these examples throughout. UP-1048 has 2 saved pages, uploaded by Ananya Sample on 15 Dec 2026 at 10:28 AM IST. Extraction completed, candidate match, pending review. UP-1047 has 1 saved page and is processing. UP-1046 has 2 saved pages and text extraction failed. UP-1045 has no readable identity and needs identification. A row can qualify for more than one filter. Keep storage, extraction, patient association and verification distinct.

2. Processing status · /staff/uploads/[id]
Show a link back to Uploads, the reference, uploader, timestamp and page count. Use “Original saved” and “Reading prescription” with an indeterminate indicator and “You can leave this screen. Processing will continue.” Include “View uploads”. Show an earlier Uploaded, waiting to process variant. Avoid invented completion times, numeric confidence scores and fake progress percentages. Do not make staff wait for a doctor to finish uploading.

3. Review extracted text · UP-1048
Place the private original and read-only extraction side by side on desktop. On mobile use Original and Extracted tabs that retain the selected page. Include page 1 of 2, previous and next, zoom and a clear way back. Label the extraction “Machine-read text · Check against original”. Show Mira Sample, mobile 00000 00000, email not provided, and two possible entries dated 1 Dec and 15 Dec 2026. Group observations, medicine, dose, frequency, duration and notes under each entry. Use harmless text such as “Sample note A”. Mark unclear writing “Unreadable” and absent information “Not recorded”. Never infer missing digits or doses. Keep clinic letterhead separate from patient details. Put the raw transcription in a separate collapsed read-only panel for authorized users. Render text literally. No recommendations or automatic approval.

Offer “Review identity” for permitted staff as the handoff to patient matching. For a linked patient, offer “Review prescription” only where permitted. This screen previews extraction. Leave matching, correction and verification forms to their own designs. Hide restricted fields and actions when access is limited.

4. Failure and recovery · UP-1046
Show “Text extraction failed” and “Your original is saved. You do not need to upload it again.” Offer Retry extraction to doctors and upload-authorized receptionists. Retry uses the same reference and original. Show a single pending action during retry. Do not offer retry on a completed extraction. Include a usage-limit state with retry unavailable, a plain explanation and “Back to uploads”. Separate an extraction error from a failed network refresh, which offers “Reload status”.

Add compact variants for queue loading, no uploads, no matches with Clear filter, an unreadable page, processing delayed, interrupted refresh, access denied and session expiry. Hide protected content immediately on access loss.

Use only fictional data. Mark any sample paper “SYNTHETIC SAMPLE”. Do not use real medical records, realistic treatment instructions, public storage URLs, object keys or credentials. Use concise English copy and IST timestamps. Ensure 44 px touch targets, visible keyboard focus, accessible status announcements, labels independent of color and no horizontal overflow. Keep sticky actions clear of navigation and mobile safe areas. Show the primary action and its destination in each state. Deliver high-fidelity interface frames, without code, implementation notes or developer labels.
```
