# GridPulse Odisha — Predictive Transformer Maintenance Planner

**Team:** `void Crack()` · Komal Magar, VSSUT Burla  
**Hackathon:** PanIIT Odisha Energy Innovation Hackathon 2027 · Stage 2 Submission  
**Problem Statement:** 4 · Predictive Maintenance of Distribution Transformers

A free, local weekly planner that tells power engineers which distribution transformers to inspect first, explains why in plain language, reserves ~1 in 5 visits for little-known units, and retrains after every inspection.

## Features
- **Weekly Maintenance Planner:** Ranks transformers by **Risk × Consumers Affected**, reserves **~20% (1-in-5) exploration slots** for little-known units, shows plain-language reasons, and lets engineers **Approve**, **Skip**, **Flag** questionable predictions, or **Log Visit** (retrains immediately).
- **Pure-JS Gradient Boosted Trees:** Runs entirely on a regular laptop CPU (`backend/ml/gbm.js`) — **zero GPU, zero paid APIs, zero third-party AI SDKs**.
- **Backtest & Replay:** Strict temporal split comparing **GBM + Exploration** against the **Oldest-First baseline** on unseen later weeks (`118/282` vs `54/282` = **2.19× lift** on the 26-week synthetic Odisha demo replay) with an interactive replay slider and feature importances.
- **Official Appendix 4 (Problem 4) Schema Support:** Auto-loads masked `dt_master`, `dt_peak_loading_2026_05`, `maintenance_notifications`, and `prediction_candidates` (329 units for `2026-06-01` to `2026-09-30`) from a local git-ignored folder, documents the `dt_loading_key` join (`1,029` matched, `4` masking collisions) and unlinked `dt_maint_id` honestly, extracts work-note risk signals, and exports the ranked `329`-candidate CSV.
- **Impact Calculator:** Interactive sliders for ₹/year saved, MWh/year avoided, and crew hours/week redirected.
- **Odisha-First UX:**
  - Full language switcher: **English**, **Odia (`ଓଡ଼ିଆ`)**, and **Hindi (`हिन्दी`)**
  - **10 color palettes × Light & Dark mode** (20 color-matched combinations) with a circular Sun/Moon toggle
  - Subtle Sambalpuri / Ikat diamond background pattern & spinning **Konark Chakra** cursor with trailing shadows
- **Zero Challenge Data in Git:** `.gitignore` strictly blocks `*.csv`, `*.parquet`, `*.xlsx`, `*.jsonl`, `backend/data/`, and `.env*`.

## Security & Privacy
- Salted **`scrypt`** password hashing + `crypto.timingSafeEqual`
- **HMAC-SHA256** signed `HttpOnly`, `SameSite=Strict` session cookies (no `localStorage` tokens)
- **RBAC:** `engineer` role required for approvals, inspection logging, and uploads; `reviewer` is read-only
- **Rate limiting** on login, write, and read routes
- **Security headers:** CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cache-Control: no-store`
- **PII Safety Guard** blocking CSV uploads containing emails, phone numbers, Aadhaar patterns, or PII headers
- **CSV formula-injection neutralization** on exported plans
- **SHA-256 hash-chained append-only audit log** (`backend/data/audit.jsonl`), verifiable live inside the **Security & Audit** tab
- **In-app prediction flagging** (`POST /api/planner/:week/:transformerId/flag`) logged to the audit chain
- **On-device AI disclosure:** zero external AI APIs; no utility data leaves the machine

## Submission Documents
- [Technical Note](docs/TECHNICAL_NOTE.md) (export to PDF, ≤ 4 pages)
- [3-Minute Demo Script, 6-Slide Deck Outline & Judge Q&A](docs/DEMO_SCRIPT_AND_PITCH.md)

## Quick Start
```bash
npm start
```
Open **http://127.0.0.1:3001** in your browser.

### Demo Credentials (override via env vars)
| Role | Username | Default Password |
| --- | --- | --- |
| Engineer (Full Access) | `engineer` | `OdishaGrid#2027` |
| Reviewer (Read-Only) | `reviewer` | `ReviewOnly#2027` |

Set `ENGINEER_PASSWORD`, `VIEWER_PASSWORD`, and `SESSION_SECRET` (32+ chars) in your environment to override defaults.
