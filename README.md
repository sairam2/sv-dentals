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

Open http://localhost:3000 to view the responsive public landing page, clinic overview, doctor cards, example treatment cards and contact section. Doctor profiles are available at `/doctors/dr-c-manoj-kumar` and `/doctors/dr-sujana-reddy`. Clinic identity and editable copy live in `app/content.ts`. Treatment cards are development examples and are not a confirmed clinic service list. Telephone, street address, opening hours and directions are omitted until verified details are supplied.

## Available checks

```powershell
npm run lint
npm run typecheck
npm run build
```

This project uses the Next.js App Router, TypeScript, ESLint and plain CSS. The public showcase does not require a database, patient data, OCR or staff authentication. A PWA service worker is not part of the current public portfolio features.
