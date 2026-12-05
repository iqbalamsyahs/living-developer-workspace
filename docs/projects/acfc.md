# ACFC — Sanity draft

Source: `D:/Ibang/Project/Freelance/acfc` (two repos merged into one entry). Freelance / Zynera team project. Rules: no repo link. Client name, logo, and live site link approved (2026-11-14).
- `acfc-web` (GitHub ZyneraOfficial/acfc): the user wrote 34 of 36 commits, 2025-06-20 – 2025-08-18, solo frontend. Teammate Angga Saeful: 2 CI commits (2026-11-11), not claimed here.
- `acfc-landingpage` (GitHub ganganahmad/acfc): the user wrote 6 of 9 commits, 2025-05-20 – 2025-05-21. It is a first static version, superseded by `acfc-web`.

## Title
ACFC Corporate Group Website

## Slug
acfc-corporate-group-website

## Date
2025-05 – 2025-08

## Role
Frontend Developer

## Summary
Company profile website for ACFC (Australian Capital Finance Corporation), an investment and development group: a single-page site covering services, projects, sub-companies, and leadership, with themed detail pages per sub-company, built as a fully static Next.js export.

## Tech Stack
- Next.js 15 (App Router, static export)
- React 19
- TypeScript
- Tailwind CSS 4
- Swiper
- react-scroll
- GitHub Actions (FTP deploy)

## Highlights
- Built the one-page layout: hero, about, services, projects, sub-companies, organization, contact, and contact form sections, with scroll-linked navbar navigation
- Built per-sub-company detail pages and per-person organization pages from typed data, pre-rendered with `generateStaticParams` and falling back to `notFound()`
- Added per-sub-company theming (colors, borders, decorative patterns) that drives both the page and the navbar
- Built Swiper sliders for services and projects, and a project card showing structured project specs (area, units, phase, status, budget)
- Made the full site responsive across mobile, tablet, and desktop
- Set up static export (`output: 'export'`, unoptimized images) and a GitHub Actions workflow that builds and deploys to shared hosting over FTP
- Before that, built the first version as a static HTML/CSS/Bootstrap 5 landing page

## Outcomes
_(empty — add only real, shareable numbers)_

## Links
- Live site: https://acfcapitals.com/

## Body
This project is the company profile website for ACFC (Australian Capital Finance Corporation), an investment and development group with several sub-companies. Visitors scroll through one page covering the group's services, flagship projects, sub-companies, and leadership, then reach out through a contact form.

I built it as part of the Zynera team. It started as a static HTML and Bootstrap landing page, which I later rebuilt in Next.js and TypeScript. Content lives in typed data files, so each sub-company and each leader gets a pre-rendered detail page, and each sub-company page carries its own color theme and patterns. The site exports to plain static files, and a GitHub Actions workflow deploys it to shared hosting over FTP.

## Screenshots
Captured 2026-11-14 from the live site, in `.playwright-mcp/acfc/` (git-ignored; 1600x900, mobile 390x844).
- [x] Cover 16:9 — `01-home-hero.png`
- [x] Gallery — `02-services.png` (services slider)
- [x] Gallery — `03-sub-company.png` (ACFC Dubai, themed)
- [x] Gallery — `04-mobile.png`
- Optional: `06-sub-companies.png` (group chart), `08-write-to-us.png` (contact form).
- Don't use `05-project.png` (real project budget) or `07-organization.png` (real executives' photos and names).

## Before publish
- [x] Client name, logo, and live link OK to show (confirmed by the user 2026-11-14).
- [ ] Live site bug: `/sub-company/*` returns 404 when opened directly or refreshed (works only via in-app navigation). Fix the static export/hosting rewrite, or don't link deep pages.
- [ ] Optional: the contact form only opens a `mailto:` link (it has no backend). Don't describe it as form handling.
