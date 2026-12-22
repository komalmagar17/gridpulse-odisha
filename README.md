# GridPulse Odisha — Predictive Transformer Maintenance Planner

**Team:** `void Crack()` (Komal Magar, VSSUT Burla)  
**Hackathon:** PanIIT Odisha Energy Innovation Hackathon 2027 · Problem Statement 4

A weekly planner that tells power engineers which distribution transformers to inspect first, explains why in plain English, reserves ~1 in 5 visits for little-known units, and retrains after every inspection.

## 100% Free Stack
- **Backend & ML:** Node.js + Express 5 + pure JavaScript Gradient Boosted Trees (`backend/ml/gbm.js`) — runs locally on CPU, zero GPU, zero paid APIs, zero extra npm installs.
- **Frontend:** React 19 + TypeScript + Vite (`frontend/vite-project`).
- **Data:** Includes a deterministic masked Odisha demo dataset (160 transformers, 26 weeks). Drop any masked utility CSV into **Data & Assets** when supplied.

## Security Built In
- Salted **`scrypt`** password hashing with `crypto.timingSafeEqual`
- **HMAC-SHA256** signed `HttpOnly`, `SameSite=Strict` session cookies (no localStorage tokens)
- **RBAC**: `engineer` role required for plan approvals, inspection feedback, and CSV uploads; `reviewer` is read-only
- **Rate limiting** on login (12/15 min), writes (45/min), and reads (180/min)
- **Security headers**: CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cache-Control: no-store`
- **PII Safety Guard**: blocks CSV uploads containing email, phone, Aadhaar patterns, or PII column names
- **CSV formula-injection neutralization** on exported weekly plans
- **SHA-256 hash-chained audit log** persisted in `backend/data/audit.jsonl` (verifiable in the **Security & Audit** tab)
- Binds to `127.0.0.1` loopback only with strict CORS allowlist

## Quick Start

### Option A: Single-port production mode (recommended for demo)
```bash
npm start
```
Then open `http://127.0.0.1:3001`.

### Option B: Dev mode (two terminals)
```bash
# Terminal 1 — API server
npm run server

# Terminal 2 — Vite dev server (proxies /api -> 127.0.0.1:3001)
npm run dev:frontend
```
Then open `http://127.0.0.1:5173`.

## Demo Credentials
| Role | Username | Default Password |
| --- | --- | --- |
| Engineer (Full Access) | `engineer` | `OdishaGrid#2027` |
| Reviewer (Read-Only) | `reviewer` | `ReviewOnly#2027` |

Set `ENGINEER_PASSWORD`, `VIEWER_PASSWORD`, and `SESSION_SECRET` (32+ chars) environment variables to override defaults.

## Replacing with Real Hackathon CSV Data
Required columns: `transformer_id`, `age_years`, `load_pct`, `failure`.  
Optional columns: `week`, `season`, `division`, `feeder_type`, `kva_rating`, `consumers_served`, `travel_time_hrs`, `days_since_inspection`, `inspection_count`, `prior_failures`, `oil_temp_c`, `peak_load_pct`.
