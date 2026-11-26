# Meraki Web Client

> **Notice:** just a copy of the real website: prioritize the use of [meraki-education.app](https://meraki-education.app)
>
> **Credit:** thanks for the API, to:[earth1283](https://github.com/Earth1283)

A zero-build, static browser client for Meraki built with vanilla ES modules and a modular CSS token design system (Warm Ceramic light mode, Carbon & Signal dark mode, and 5 switchable accent palettes).

## Privacy & Architecture

- **No backend server:** Pure static HTML/CSS/JS running entirely in your browser.
- **Direct to Supabase:** When signed in, credentials and JWTs stay in your browser `localStorage` and talk directly to Meraki's Supabase backend over HTTPS.
- **Offline Preview Mode:** Click **"Open Offline Preview (Joshua W.)"** on the sign-in screen to test every view locally with sample data and zero network requests.

## Features

- **Overview Studio:** Hero Pulse Banner with 7-day workload bars, live weighted GPA/average, course standing strip, recent grade meters, and activity timeline.
- **Classes & Assignments:** Slide-over Class Hub (category weights, roster, files) and Assignment Drawer (auto-saved local drafts, drag-and-drop uploads, inline teacher annotations, rubric criterion breakdowns, `returned` status lock).
- **Grades & What-If Simulator:** Interactive SVG trajectory chart, Report Cards, inline-editable scores, and hypothetical What-If score modeling with real-time GPA delta calculation.
- **Quizzes & Calendar:** Built-in timed Quiz Runner (`seroval` server functions) with graded answer review, plus a unified Month Calendar with private local reminders.
- **Messages, Wellbeing & Portfolio:** Split-pane threaded inbox with auto mark-read and teacher notification toggle, daily 1–5 wellbeing check-ins (with automatic `403` fallback), and portfolio artifacts with Undo-on-delete.
- **Security & Ergonomics:** `⌘K` / `Ctrl+K` Command Palette, one-click Privacy Blur mode, TOTP MFA enrollment & backup codes, cross-tab `navigator.locks` token refresh, Postgres `57014` timeout degradation, and global sign-out (`POST /auth/v1/logout?scope=global`).

## Run Locally

Double-click `start.bat` on Windows, or run:

```bash
python serve.py
```

Then open **http://127.0.0.1:8080** or **http://localhost:8080** (binds both IPv4 and IPv6).

## GitHub Pages Deployment

Live site (once GitHub Pages is enabled with **Settings → Pages → Source: GitHub Actions**):
**https://qianpinjun.github.io/meraki_web_d/**

This repository includes `.github/workflows/pages.yml` and `.nojekyll`. Every push to `main` automatically deploys the static site.

## Reference

- Reverse-engineered API notes are documented in [MERAKI_API.md](./MERAKI_API.md).
- thanks for the API, to:earth1283
- just a copy of the real website: prioritize the use of meraki-education.app
