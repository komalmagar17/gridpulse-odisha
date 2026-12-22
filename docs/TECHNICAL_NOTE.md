# GridPulse Odisha — Technical Note
**Team:** `void Crack()` · Komal Magar, VSSUT Burla  
**Hackathon:** Odisha Energy Innovation Hackathon 2027 · Stage 2 Submission  
**Problem Statement:** 4 · Predictive Maintenance of Distribution Transformers  
**Repository:** `https://github.com/komalmagar17/gridpulse-odisha` (code only, no challenge data)

 1. What We Built and Why
Distribution transformers fail without much warning, and repair crews have limited time to cover spread-out feeders across Odisha. Instead of checking the oldest transformers first, **GridPulse Odisha** gives maintenance engineers one ranked list each week.
Each unit in the weekly list shows:
- a failure risk score from a local gradient-boosted model,
- a priority score weighted by how many consumers would lose power,
- a slot label (**Risk Priority** or **Exploration** — roughly 1 in 5 visits go to little-known units so the model fixes its own blind spots),
- a short plain-language reason (for example, `1 prior breakdown · 4 corrective faults` or `Heavily loaded for weeks (avg 94%)`),
- engineer controls to **Approve**, **Skip**, **Flag** a questionable prediction, or **Log Visit** (which updates the history and retrains the model immediately).

The tool only suggests. A human engineer approves every visit.
## 2. Data Inventory and Honest Join Audit
All official Problem 4 dataset files **provided by the hackathon organisers** were kept strictly in a local git-ignored folder (`backend/data/raw/`). Zero raw rows, CSVs, or Parquet files are committed to GitHub. (A separate synthetic 26-week placeholder dataset is included in `backend/ml/dataGenerator.js` only so the Weekly Planner demo still boots on a clean clone without challenge data.)

| Table | Rows | Unique Keys | Role |
| --- | ---: | ---: | --- |
| `dt_master` | 1,151 | 1,147 `dt_loading_key` | Static master: `dt_id`, `dt_loading_key`, `dt_name`, `feeder_name`, `rating_kva` |
| `dt_peak_loading_2026_05` | 12,385 | 6,982 `dt_loading_key` | Daily peak loading for **May 2026 only** (`loading_fraction`, `time_slot`, `persistent_loading_band`) |
| `train/maintenance_notifications` | 283 | 207 `dt_maint_id` | Before `2026-04-01`: 12 Breakdown, 141 Corrective, 130 Preventive |
| `val/maintenance_notifications` | 186 | — | `2026-04-01` to `2026-05-31`: 15 Breakdown, 17 Corrective, 154 Preventive |
| `test/prediction_candidates` | 329 | 329 `dt_maint_id` | Hidden test window: `2026-06-01` to `2026-09-30` |

### Key data findings and limits (documented honestly)
1. **`dt_master` ↔ `dt_peak_loading_2026_05` join:** Joined on `dt_loading_key`. **1,029** master keys match loading records; **118** unique master keys have no May 2026 loading. Four pairs of transformers share a `dt_loading_key` because of a masking collision in the source data. Loading bands across the 12,385 readings are: **1,034 Overloaded**, **7,372 Optimally Loaded**, and **3,979 Under Loaded**.
2. **`maintenance_notifications` cannot be joined to `dt_master`:** Notifications carry `dt_maint_id`, which comes from a different hash scheme than `dt_id`. We do **not** invent a fake join between them. We model the **329 `dt_maint_id` candidates** directly from their maintenance history, work notes, and location text, while keeping the May 2026 `dt_loading_key` overload view as a separate fleet monitoring table.
3. **Thin failure counts:** Only 237 breakdown/corrective notifications exist across the entire dataset (and the hidden June–September 2026 window contains 21 such notifications across 14 candidate transformers). There are no oil, temperature, weather, or outage-impact columns in the supplied tables.
## 3. Model Design and Validation
### Model choice
We wrote a lightweight binary **Gradient Boosted Trees** classifier in pure JavaScript (`backend/ml/gbm.js`):
- Logistic loss with mild positive-class weighting for rare failures
- Shallow depth-2 trees, `nEstimators = 32–38`, `learningRate = 0.12–0.14`, L2 leaf regularization (`regLambda = 4–5`)
- Runs entirely on a laptop CPU in under 100 ms — **no GPU, no paid APIs, no external ML packages**

### Features used for candidate ranking (`dt_maint_id`, strictly before cutoff date)
- `breakdown_count`, `corrective_count`, `preventive_count`, `total_events`
- `failure_ratio`, `days_since_last_event`, `days_since_last_fault`
- `parsed_kva_rating` (extracted from `equipment_text`)
- `location_fault_rate` (smoothed historical fault rate by office/substation prefix)
- `has_parts_serviced` and `work_note_risk_score` (keyword flags from `notification_text` and `parts_serviced`: oil/leak, overload/trip, burnt/overheat, bushing/terminal, moisture/breather, winding/coil, fuse/earthing)

### Observed work-note signals across the 469 pre-June notifications
- Winding / coil / transformer mentions: **162**
- Moisture / breather: **15**
- Oil leak / top-up: **11**
- Overheating / burnt: **6**
- Bushing / HT-LT terminal: **1**

### Validation approach and honesty note
1. **End-to-end weekly replay (synthetic 26-week Odisha demo dataset):** Trained strictly on weeks 1–16 and replayed week by week on unseen weeks 17–26 (`top-15` visits/week, 20% exploration).
   - **GBM + Exploration:** `118 / 282` real failures caught (**41.8%**)
   - **Oldest-First Baseline:** `54 / 282` real failures caught (**19.1%**)
   - **Lift:** **2.19×** more failures caught in the same number of visits.
2. **Official Problem 4 candidate split (`train < Apr 2026` → `val Apr–May 2026` → `test Jun–Sep 2026`):**
   - Out of 207 unique `dt_maint_id`s seen in train, **14** reappear with a breakdown or corrective event in `val` (`Apr–May 2026`).
   - Top-25 / Top-50 / Top-100 recall tracking is built into the **Stage 2 Rubric** tab against an oldest/unvisited-first baseline. Because the current validation pass in `officialSchema.js` trains on `train` features with `val` labels for calibration, we treat those `val` recall figures as indicative rather than strictly blind holdout scores, and we refit on pre-June 2026 records using a blended GBM + transparent fault-recency prior to produce the final `329`-candidate ranking (`backend/data/submission_problem4_329.csv`, kept locally).

---

## 4. Architecture and User Workflow

```
Masked local CSV/Parquet ──► Node/Express 5 API (127.0.0.1 only)
                                ├── Pure-JS GBM scorer & explainer
                                ├── Appendix 4 join-audit engine
                                ├── scrypt auth + HttpOnly cookies + RBAC
                                └── SHA-256 hash-chained audit log
                                         │
                                         ▼
                        React 19 + TypeScript Dashboard
        Weekly Planner · Backtest · Stage 2 Rubric · Data · Impact · Security
        Languages: English / Odia (ଓଡ଼ିଆ) / Hindi (हिन्दी) · 12 Themes + Dark/Light
```

- **Local-only runtime:** Starts with `npm start` on `http://127.0.0.1:3001`.
- **Language accessibility:** Full interface switching across **English**, **Odia (`ଓଡ଼ିଆ`)**, and **Hindi (`हिन्दी`)** so division staff can work in their preferred language.
- **Feedback loop:** Logging an inspection result (`healthy`, `minor_wear`, or `defect_found`) updates visit history and retrains the model immediately.

---

## 5. Security, Privacy, and Responsible AI

- **Zero third-party AI APIs:** Every prediction runs locally on CPU. No prompts, IDs, or utility tables leave the laptop.
- **Authentication & RBAC:** Salted `scrypt` password hashing with `crypto.timingSafeEqual`, HMAC-SHA256 signed `HttpOnly` + `SameSite=Strict` session cookies, and role checks (`engineer` can approve/edit/upload; `reviewer` is read-only).
- **Request & CSV hardening:** Sliding-window rate limits (login, writes, reads), strict CSP / `X-Frame-Options: DENY` / `nosniff` / `no-store` headers, loopback-only binding, formula-injection neutralization on CSV exports, and an automatic **PII Safety Guard** blocking uploads with emails, phone numbers, or Aadhaar patterns.
- **Auditability & human control:** Every login, approval, flag, upload, and inspection event is appended to a **SHA-256 hash-chained audit log** (`backend/data/audit.jsonl`) verifiable directly inside the **Security & Audit** tab. Any signed-in user can click **Flag** on a questionable ranking to record it for review.

---

## 6. Cost, Scalability, and Next Steps

- **Cost to run:** ₹0 in licensing or API costs. Runs on a single laptop or low-cost Linux VM.
- **Scalability:** Scores all `1,151` master transformers and `329` candidates in milliseconds; handles any division sharing the same CSV/Parquet schema.
- **Illustrative division impact (Stage 1 assumptions — replace with measured DISCOM values):**
  - **5 failures avoided / year × ₹1 lakh** = **₹5 lakh/year** saved
  - **5 outages × 30 kW × 48 hours** = **7.2 MWh/year** unserved energy avoided
  - **5 weekly visits redirected × 1.5 hours** = **7.5 crew hours/week** focused on higher-risk units
- **Next steps if piloted:** Request a verified link between `dt_maint_id` and `dt_id` inside the DISCOM's internal network, add seasonal weather/outage logs, and evaluate monthly hit-rate against division baseline over one full monsoon cycle.
