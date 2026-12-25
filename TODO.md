# SV Dentals — APIs and Pending Checklist

Keep this list short and current. Never put credential values in this file or in source control.

## APIs and credentials

- Google Cloud Vision API — `DOCUMENT_TEXT_DETECTION` is used by the synthetic smoke test. Local Application Default Credentials were used; no API key is stored in the repo. Set up production credentials securely before deployment.
- Google Maps directions — uses a public directions URL; no API key or Maps API integration is used.
- MongoDB Atlas — selected for the private app, not yet used by implemented app features. Production connection string/credentials still need secure setup.
- Cloudflare R2 — selected for private prescription image storage, not yet used by implemented app features. Production access credentials still need secure setup.
- Resend — not currently used or selected; no API key required unless email delivery is added.
- Staff authentication provider — not selected; no auth API credentials yet.

## Pending

- [ ] Review and finish public site; clinic to confirm contact details, service list, doctor information, imagery, and testimonial publication permission.
- [ ] Select and configure production auth/session provider.
- [ ] Configure production MongoDB Atlas and private Cloudflare R2 credentials through the deployment secret store.
- [ ] Select and implement durable asynchronous OCR processing for production.
- [ ] Complete the synthetic 30–50 handwritten-card OCR benchmark and set/verify the usage cap before processing real clinical data.
- [ ] Finish secure upload, patient matching, review, verification, and history workflows.
- [ ] Complete security/access logging and V1 release QA.
- [ ] V2-04 — Back up MongoDB and private R2 originals and verify an isolated restore before processing real patient data.
- [ ] Confirm deployment region, environment secrets, and production deployment settings.

Update this file when an API/provider is added, removed, or configured. Record provider names and setup status only; never record keys, tokens, passwords, or connection strings.
