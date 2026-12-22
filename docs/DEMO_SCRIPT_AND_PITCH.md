# GridPulse Odisha — Demo Script, Final Deck Outline & Judge Q&A

**Team:** `void Crack()` · Komal Magar, VSSUT Burla  
**Problem:** 4 · Predictive Maintenance of Distribution Transformers  
**Tonight's Deadline:** 22 Dec 2026, 23:59 IST

---

## 1. Before You Record (2 Minutes)
1. Start the app locally:
   ```bash
   npm start
   ```
2. Open `http://127.0.0.1:3001` in Safari or Chrome.
3. Log in with: `engineer` / `OdishaGrid#2027`
4. Hit **Cmd + Shift + R** so you see the latest UI (Konark Chakra shadow cursor, circular sun/moon toggle, 12 themes, English / Odia / Hindi switcher).

---

## 2. Exact 3-Minute Demo Video Script (Speak Naturally)

**[0:00 – 0:25] Intro & Login Screen**
> "Hi, I'm Komal Magar from VSSUT Burla, Team void Crack. We built GridPulse Odisha for Problem 4 — predictive maintenance of distribution transformers. Instead of sending repair crews to the oldest transformers first, it gives engineers one ranked list every week, explains why in plain words, and learns from every inspection. Everything runs free on one laptop with zero external AI APIs."
- *Show:* Quick glance at the Odisha-themed login page, switch **English → ଓଡ଼ିଆ → English**, click the circular **Sun/Moon** button once, sign in as `engineer`.

**[0:25 – 1:10] Weekly Planner**
> "Once an engineer logs in, they see this week's priority queue. We rank units by failure risk multiplied by how many consumers are affected. About 1 in 5 slots are reserved for exploration — little-known units we haven't checked much — so the model fixes its own blind spots. Each row gives a short reason, like heavily loaded for weeks or prior faults. The engineer stays in charge: they can approve a visit, skip it, flag a questionable prediction, or log the inspection result — which retrains the model right away."
- *Show:* Click **Approve** on one row, click **Log Visit** to show the modal (close or submit one healthy check), point at an **Exploration** badge.

**[1:10 – 1:45] Backtest & Replay**
> "To test honestly, we train only on earlier weeks and replay later unseen weeks. On our 26-week Odisha demo replay, the gradient-boosted planner caught 118 out of 282 failures versus 54 for oldest-first — over 2 times better with the exact same number of visits."
- *Show:* Drag the **Replay Slider** left to right so judges see the gap grow week by week.

**[1:45 – 2:25] Stage 2 Rubric (Real Problem 4 Data)**
> "Here is the official Problem 4 dataset provided by the hackathon organisers, loaded strictly locally — never pushed to GitHub. We joined dt_master and May 2026 peak loading on dt_loading_key: 1,029 of 1,147 unique keys match, with 4 masking collisions documented honestly. Importantly, maintenance notifications use a separate dt_maint_id hash, so we never fake a join. We model the 329 June-to-September candidates directly from their fault history, recency, and work-note keywords like oil leak, breather, and burnt winding, and export the ranked CSV right here."
- *Show:* Scroll lightly to the **Work-Notes Risk Signals** and **Top 25 Ranked Candidates**, point at **Download 329 Candidate Ranking CSV**.

**[2:25 – 2:40] Impact**
> "These sliders show our Stage 1 example assumptions — 5 failures avoided saves about 5 lakh rupees and 7.2 megawatt-hours a year, and redirects 7.5 crew hours every week to higher-risk units. Divisions can plug in their own real costs."

**[2:40 – 3:00] Security & Wrap-Up**
> "Finally, security: scrypt hashed passwords, HttpOnly strict cookies, role-based access, PII blocking on CSV uploads, formula-injection protection on exports, zero third-party AI APIs, and a SHA-256 hash-chained audit log verified live here. Thank you!"
- *Show:* Click **Re-verify Hash Chain** showing `VERIFIED INTACT`.

---

## 3. 6-Slide Final Deck Content (Copy-Paste Into Your Template)

### Slide 1 — Title & Pitch
- **Title:** GridPulse Odisha — Predictive Maintenance of Distribution Transformers
- **Team:** `void Crack()` · Komal Magar, VSSUT Burla
- **Pitch:** A weekly planner that tells power engineers which transformers to inspect first, explains why in plain words, and gets smarter after every inspection.
- **Stack:** 100% free local CPU stack (Node, Express 5, pure-JS Gradient Boosted Trees, React + TypeScript). Zero GPU, zero paid APIs.

### Slide 2 — The Problem & Real Data Findings
- Unexpected failures cut power to homes and shops; limited crews can't check every unit.
- **Real Problem 4 data audited:**
  - `dt_master`: 1,151 transformers (4 masking key collisions on `dt_loading_key`)
  - `dt_peak_loading_2026_05`: 12,385 rows (1,029 joined to master; 1,034 overloaded readings)
  - `maintenance_notifications`: 283 train + 186 val rows (27 breakdown, 158 corrective, 284 preventive)
  - **Key honest gap:** `dt_maint_id` ≠ `dt_id` — no ID join exists; loading is May 2026 only; no oil/temp/weather data.

### Slide 3 — Solution & Working Prototype
- *(Insert 1–2 screenshots: Weekly Planner + Stage 2 Rubric)*
- **Risk × Consumers Affected** scoring with shallow, fast Gradient Boosted Trees
- **1-in-5 Exploration slots** to fix blind spots on little-known rural units
- **Plain-English reasons** + **work-note keywords** (winding, moisture/breather, oil leak, burnt, bushing)
- **Multilingual UI:** English, Odia (`ଓଡ଼ିଆ`), and Hindi (`हिन्दी`) + 12 themes & Dark/Light mode

### Slide 4 — Validation & Baseline Comparison
- *(Insert screenshot: Backtest & Replay chart)*
- **Baseline:** Checking oldest / least-recently-visited transformers first (same top-N visits).
- **26-week synthetic replay (train W1–16 → unseen W17–26, top-15/week):**
  - GBM + Exploration: **118 / 282** failures caught (**41.8%**)
  - Oldest-First Baseline: **54 / 282** failures caught (**19.1%**) → **2.19× lift**
- **Official 329-candidate ranking:** Generated for `2026-06-01` to `2026-09-30` from pre-June maintenance history + fault recency + work-note signals (kept locally; code only in GitHub).

### Slide 5 — Security, Privacy & Adoption
- *(Insert screenshot: Security & Audit tab)*
- **Zero third-party AI APIs** — runs 100% locally on CPU; no utility data leaves the machine.
- `scrypt` password hashing, HMAC `HttpOnly` `SameSite=Strict` cookies, RBAC (`engineer` / `reviewer`), rate limiting, CSP headers.
- **PII Safety Guard** blocks personal data in CSV uploads; CSV exports neutralize formula injection.
- **SHA-256 hash-chained audit log** + in-app **Flag** button on every prediction. Human approves every visit.

### Slide 6 — Impact & Practical Viability
- **Illustrative division estimate (assumptions stated):**
  - **₹5 lakh/yr** (5 failures avoided × ₹1 lakh each)
  - **7.2 MWh/yr** (5 outages × 30 kW × 48 hrs)
  - **7.5 crew hrs/wk** (5 visits redirected × 1.5 hrs each)
- **Cost to run:** ₹0 API/GPU cost — runs on one laptop or small VM.
- **Pilot path:** Start with one division, link `dt_maint_id` ↔ `dt_id` inside the DISCOM's secure network, evaluate over one monsoon cycle.

---

## 4. Quick Judge Q&A (Natural, Short Answers)
- **Q: Why didn't you join `maintenance_notifications` to `dt_master`?**  
  *"They use two different hashed ID schemes (`dt_maint_id` vs `dt_id`). Rather than invent a noisy name match, we documented the gap honestly, modeled the 329 candidates from maintenance history and work notes, and kept May 2026 `dt_loading_key` overloading as its own view."*
- **Q: Why pure JavaScript GBM instead of a heavy deep learning model?**  
  *"Failures are very rare — only 237 breakdown/corrective rows total. A deep net would overfit badly and need a GPU. Shallow gradient-boosted trees train in under 100 ms on any laptop, give clear feature attributions, and cost nothing to run."*
- **Q: What stops a false alarm from wasting a crew visit?**  
  *"The tool only recommends — the engineer approves, skips, or flags every row. And logging what the crew finds feeds straight back into the model."*
- **Q: Did you push any challenge data to GitHub?**  
  *"No. `.gitignore` blocks all CSV, Parquet, Excel, and `backend/data/` files. The repo is code only."*
