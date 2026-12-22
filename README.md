# SV Dentals repository

Responsive Next.js application for Sri Venkateswara Multispeciality Dental Clinic & Implant Centre and future staff workflows. “SV Dentals” is the repository name only and is not used as the public clinic brand.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally

```powershell
npm install
npm run dev
```

Open http://localhost:3000 to view the responsive development preview, clinic overview and doctor cards. Doctor profiles are available at `/doctors/dr-c-manoj-kumar` and `/doctors/dr-sujana-reddy`. Clinic identity and editable copy live in `app/content.ts`. The development preview also shows example treatments, contact details and profile guidance for layout review. The user identifies the testimonials in `app/content.ts` as excerpts from the clinic's Google Reviews page. Review wording and display before publication.

The public pages include skip links and a branded not-found screen. No staff or patient workflows are exposed from the public site.

## Available checks

```powershell
npm run lint
npm run typecheck
npm run build
```

This project uses the Next.js App Router, TypeScript, ESLint and plain CSS. The public showcase does not require a database, patient data, OCR or staff authentication. A PWA service worker is not part of the current public portfolio features.
