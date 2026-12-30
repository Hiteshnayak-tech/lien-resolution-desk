# Lien Resolution Desk

A full-stack demo for helping an innocent account holder (for example a shopkeeper) resolve a bank hold placed after a cyber-fraud complaint. It combines deterministic money tracing, a plain-language proof workflow in **English, Hindi and Marathi**, a staff console for bank analysts, approvers and police, and a tamper-evident audit log.

> **Synthetic demo only.** Every person, account, case, document and amount is made up for demonstration. The app is not connected to any bank, police or payment system, and nothing in it is legal advice. Uploaded documents stay on the local disk (`backend/data/uploads`) and are served only through authenticated API routes.

![Holder page: money on hold, what to do now, decisions and reasons](screenshots/03-holder-rohan-1440.png)

---

## Watch the explainer (2:23)

[![Lien Resolution Desk explainer — Rick, the cartoon host, points at the title card](video/poster.jpg)](video/out/lrd-explainer.mp4)

A **2:23 prototype explainer** in a Vox-style editorial collage, hosted by **Rick** — a hand-built SVG cartoon who points at the evidence, lip-syncs to the narration and exits through a portal at the end. The video is rendered deterministically from a web stage: kinetic typography, paper grain, highlight swipes, stamps, a dark data slate and real product screenshots annotated in place.

| Time | Act | What it covers |
| --- | --- | --- |
| 0:00 | Cold open + host | ₹1,85,000 frozen; a hold is not a finding of guilt; title card |
| 0:14 | I · The trap | Balance ₹2,47,450 = ₹1,85,000 on hold + ₹62,450 usable; only the traced amount is held — never the whole balance |
| 0:39 | II · Follow the money | FIFO replay across 11 accounts, 15 transfers and 4 layers; three rules (mixed money splits, loops counted once, cash is never held); every rupee accounted for |
| 1:18 | III · Proof, not guilt | Uploaded documents are read as data; the original sits beside the automated reading; a prompt injection is flagged, never obeyed; Rohan reads the reason in English, हिंदी and मराठी; a person decides |
| 1:49 | IV · Inside the console | An analyst recommends; a different approver signs off or returns with a note; police see only shared cases and the 365-day cap; append-only hash-chained audit — nobody edits history |
| 2:11 | Close | Three promises (clear amounts, replayable rules, proof with dignity), end card, portal exit |

| File | What it is |
| --- | --- |
| `video/out/lrd-explainer.mp4` | Final video: 1920×1080, 30 fps, H.264 + AAC, 2:23, −14 LUFS |
| `video/poster.jpg` | Poster / thumbnail frame |
| `video/src/` | The deterministic stage: scenes, Rick's SVG rig and choreography, timeline helpers |
| `video/scripts/script.json` | Narration script, beat by beat |
| `video/scripts/tts.py`, `mix.py`, `textures.py` | edge-tts narration with word timings, procedural underscore/SFX and loudness master, paper/grain textures |
| `video/scripts/render.mjs` | Headless Chrome capture over CDP at 30 fps, piped to ffmpeg and muxed with the mix |

Every visual is a pure function of time `t` (`window.DirectorTimeline.setTime(t)`), so any frame can be reproduced exactly. To rebuild:

```powershell
cd video
npm install
# optional: regenerate narration, word timings and the soundtrack
python scripts/tts.py
python scripts/mix.py
# serve the stage (in a second terminal)
npm run dev
# capture 4,290 frames and mux the final MP4
node scripts/render.mjs --workers 5 --out out/lrd-explainer.mp4
```

`render.mjs` needs `ffmpeg` on PATH and Chrome installed (or the `FFMPEG` / `CHROME` environment variables).

---

## What it does

| Who | What they get |
| --- | --- |
| **Account holder** | One page showing the amount on hold and the amount still usable as the largest figures, why money was held, who ordered it, the next deadline and what to do now. They can upload proof, see an automated reading of each document, read decisions and reasons in their language, and follow progress and deadlines. |
| **Bank analyst** | A keyboard-friendly review queue and a case workspace. They compare every original document with its automated reading side by side, read the money trail and "why this amount" breakdown, add comments, and recommend one of four outcomes with a holder-facing reason (optionally translated). They cannot approve their own recommendation. |
| **Bank approver** | A queue where pending recommendations come first. They approve or return a recommendation (a different person from the analyst), edit the deadline policy for live cases, and see exactly what approving will do before confirming. |
| **Police liaison** | Only cases shared with their unit. They read the shared record and comments and can direct an active hold to continue until a later date (never beyond 365 days from hold start). |
| **Everyone on the bank/police side** | A shared case timeline, a money-trail graph with "why this amount" explanations, the applied deadline policy, and an append-only hash-chained audit log. |

### What the demo looks like

| | |
| --- | --- |
| ![Persona sign-in](screenshots/01-sign-in-1440.png) | ![Analyst queue](screenshots/08-queue-analyst-1440.png) |
| Persona sign-in (no passwords, synthetic sessions) | Analyst review queue with filters, search and keyboard navigation |
| ![Proof review with original beside automated reading](screenshots/10-case-proof-reading-1440.png) | ![Money trail graph](screenshots/13-money-trail-1440.png) |
| Original document beside the automated reading | Money trail: 11 accounts, 15 transfers, 4 layers, selectable amounts |
| ![Holder page in Hindi on a phone](screenshots/06-holder-ananya-hi-390.png) | ![Dark mode holder page in Marathi](screenshots/07-holder-imran-mr-1440-dark.png) |
| Overdue holder page in Hindi at 390 px | Resolved holder page in Marathi, dark theme |

More screenshots are listed at the end of this file.

---

## Quick start (one command)

Requirements: **Python 3.11+** (tested on 3.12) and **Node.js 20+** with npm (tested on Node 24), plus network access on the first run to install dependencies.

From the repository root:

```powershell
python start.py
```

`start.py` is a zero-dependency launcher that:

1. creates `backend/.venv` and installs `backend/requirements.txt` on first run;
2. installs frontend packages and builds `frontend/dist` if the build is missing or `--build` is passed;
3. starts FastAPI with Uvicorn, which serves both the API and the built single-page app on the same port.

Then open **http://127.0.0.1:8000/** and pick a persona. Useful flags:

```powershell
python start.py --build                 # force a fresh frontend production build
python start.py --reset-demo            # delete backend/data (database + uploads) and reseed the demo
python start.py --host 0.0.0.0 --port 8080
```

On Windows, if `python` is not on your PATH, use the backend virtual environment's interpreter (`backend\.venv\Scripts\python.exe start.py` once it exists).

When the server starts with an empty `backend/data`, it creates a fresh SQLite database and seeds the synthetic cases relative to "today", so deadlines always include upcoming, due-soon and overdue examples.

Key URLs served by the single process:

| URL | Purpose |
| --- | --- |
| `http://127.0.0.1:8000/` | Web app (persona sign-in) |
| `http://127.0.0.1:8000/api/docs` | Interactive OpenAPI documentation |
| `http://127.0.0.1:8000/api/health` | Health check |

---

## Demo personas and cases

### Sign-in personas

Authentication is a synthetic demo login: `POST /api/auth/demo-login` issues an opaque bearer token stored in the `sessions` table. The browser keeps `{token, user}` in `localStorage`, and every API call sends `Authorization: Bearer <token>`.

| Persona | Role | Scope |
| --- | --- | --- |
| **Rohan Kulkarni** — Kulkarni Electricals (`u_rohan`) | Holder | Case 0142: hold ₹1,85,000, usable ₹62,450, proof uploaded and ready for review |
| **Ananya Rao** — Rao Design Studio (`u_ananya`) | Holder | Case 0138: hold ₹42,500, reply overdue, no proof, a pending "continue hold" recommendation |
| **Imran Shaikh** — Shaikh Sports & Fitness (`u_imran`) | Holder | Case 0121: resolved in full with an ₹18,000 release and translated reasons |
| **Aditi Sen** (`u_aditi`) | Bank analyst | All five cases; reviews proof and submits recommendations |
| **Vikram Iyer** (`u_vikram`) | Bank approver | All five cases; approves/returns recommendations, edits the deadline policy |
| **Inspector Kavita Deshmukh** (`u_kavita`) | Police, Pune Cyber Crime Cell | Only cases whose police unit is Pune Cyber Crime Cell (0142, 0139, 0121) |

### Seeded cases

| Case | Holder | Title | What it demonstrates | Seeded state |
| --- | --- | --- | --- | --- |
| CASE-2026-0142 | Rohan Kulkarni | Fake purchase order credit | Full tracing graph: 11 accounts, 15 transfers, mixed funds, a 3-edge loop, cash withdrawal, FIFO packets; four documents with one carrying a prompt-injection attempt | Under review, proof ready, decision due soon |
| CASE-2026-0138 | Ananya Rao | Unrecognised transfer from payment aggregator | Overdue reply, no proof, reminder/overdue flags, pending recommendation (`continue_hold`) waiting for the approver | Under review, awaiting approval, overdue |
| CASE-2026-0139 | Sneha Patil | Vendor settlement from a new buyer | Two documents ready for analyst review; shared with Pune police | Under review, proof to review |
| CASE-2026-0145 | Farhan Qureshi | Multiple UPI credits after job offer | Fresh case waiting on the holder, no proof yet | Under review, waiting on holder |
| CASE-2026-0121 | Imran Shaikh | Marketplace refund credit | Resolved in full, released amount, reasons stored in English, Hindi and Marathi | Resolved |

Sneha and Farhan are staff-visible cases only; they are not sign-in personas.

### Suggested walkthrough

1. Sign in as **Rohan** and switch the holder page between English, हिंदी and मराठी. Open a document to see the original beside the automated reading.
2. Sign in as **Ananya** to see the overdue state, the "Upload proof" action and a reminder in the bell menu; upload a PDF, image or CSV and watch the proof checklist and automated readings update.
3. Sign in as **Vikram** and open case 0138: return the pending recommendation with a note (the note is required). Then sign in as **Aditi**, open case 0138 and submit a new recommendation (for example a partial release with Hindi and Marathi translations). Open the same case as Aditi to confirm there is no approve button; self-approval is also rejected by the API.
4. Back as **Vikram**, approve the recommendation: the hold, holder page, timeline, notifications and audit log update immediately.
5. Sign in as **Kavita**, open a Pune case and record a police direction to continue the hold. Sign back in as the holder to read the direction in all three languages.
6. As **Vikram**, edit the deadline policy on **Deadline policy** and save: active cases recompute immediately. Reset to defaults afterwards if you like.
7. Check **Audit log** (hash chain intact) and the **Audit** tab on any case.

---

## Configuration

### Environment variables

| Variable | Where | Default | Purpose |
| --- | --- | --- | --- |
| `HOST` / `PORT` | `start.py` | `127.0.0.1` / `8000` | Address and port for the single-process server |
| `FRONTEND_ORIGINS` | Backend | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173` | Comma-separated CORS allow-list when the frontend is hosted separately (the single-process setup needs no CORS) |
| `DATABASE_PATH` | Backend | `backend/data/lien_resolution.db` | SQLite database file |
| `UPLOAD_DIR` | Backend | `backend/data/uploads` | Private directory for uploaded files |
| `LLM_API_KEY` | Backend | unset | Optional API key for an OpenAI-compatible chat-completions endpoint used to read documents |
| `LLM_BASE_URL` | Backend | `https://api.openai.com/v1` | Optional base URL for that endpoint |
| `LLM_MODEL` | Backend | `gpt-4o-mini` | Optional model name |
| `VITE_API_BASE_URL` | Frontend build | empty (same origin) | Base URL of a separately hosted backend; leave empty when FastAPI serves the built frontend |

Examples are in [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example).

### Document reading without and with an LLM

- Without `LLM_API_KEY`, documents are read by the built-in deterministic reader (`local-extractor-v1`): PDF text layers and CSV statements are parsed locally; images are reported honestly as "text could not be read" instead of guessing.
- With `LLM_API_KEY`, the backend asks the configured model for a structured reading. The prompt treats all document text as untrusted evidence. Prompt-injection attempts are detected, flagged to the reviewer, and never followed. Judgement words (for example "approve" or "release") are withheld from any summary.
- Either way, the automated reading is only a helper for **amount and date** checks. It never verifies authenticity and never decides anything; the original is always shown beside it for a person to read.

### Deadline policy (editable in the app by an approver)

| Setting | Default | Meaning |
| --- | --- | --- |
| `response_days` | 20 | Holder reply deadline, counted from hold start |
| `decision_after_response_days` | 10 | Bank decision deadline, counted from the holder's reply |
| `decision_no_response_days` | 30 | Bank decision deadline from hold start when there is no reply (still at most the current hold end date) |
| `max_hold_days` | 60 | Longest the bank may hold without a police direction |

- Each deadline is `upcoming`, `due_soon` (within 3 days) or `overdue`; a reminder appears in the bell menu for deadlines that are due soon or overdue.
- The reply stage is marked **Done** as soon as the holder replies or the bank records a decision. The decision stage completes when a bank decision is recorded. The hold-end stage completes when the hold is released.
- Saving a new policy recomputes active cases immediately without rewriting their stored response or decision dates.
- A police direction replaces the hold-end date (`legal_hold_until`) and can never exceed 365 days from hold start.

---

## How the system works

### 1. Deterministic money tracing (no AI)

`backend/app/tracing.py` replays each case's transactions in chronological order. All amounts are integer paise, formatted as INR (`₹1,00,000`) only for display.

- **Fraud credits** (the reported credits that entered the traced accounts) create packets of traced money at the account that received them.
- **Spending order** is FIFO by arrival time. When money leaves an account, clean money (the holder's own money already there) is spent first, so traced money stays behind as long as possible.
- **Mixed transfers** split into a tainted slice and a clean slice. Every outgoing transfer is split into packets that remember which fraud credit they came from, so a packet can be followed through pass-through accounts.
- **Splits, loops and cash**: when traced money is split across several transfers, each packet is divided without ever counting the same rupee twice. Returns between accounts (loops) move packets without creating new money. Cash withdrawals remove money from the traced accounts and can never be held.
- **Outside accounts**: money sent to accounts outside the traced books leaves the traced pool and is reported as dissipated.
- **Conservation**: `traced total = still in traced accounts + dissipated (cash + outside)` for every case. The replay never invents traced money when an account has insufficient traced balance; it records a warning instead.
- The **hold is capped at traced money**, never the whole balance. "Why this amount" breaks the hold into traced money, clean money, packets held and packets elsewhere.
- The staff **money-trail graph** draws accounts by layer and transfers as edges whose labels carry the traced amount (or "clean" / "of total" for mixed money). Large graphs show amounts for the selected account's transfers so labels never pile up; selecting an account or transfer updates the inspector below with each packet's path.

### 2. Proof workflow

- Holders upload documents in four categories: **invoice** and **delivery / service-completion record** (required for "Ready for review"), plus **chat screenshot** and **bank statement** (helpful, optional).
- Uploads are validated in the browser and again on the server: allowed types are PDF, JPG/JPEG, PNG, WebP and CSV, up to 10 MB, with the content type and extension checked. Files are stored privately under random names under `UPLOAD_DIR`; the original name, size, SHA-256 and uploader are kept in the database.
- Each stored document gets an automated reading: extracted names, reference numbers, amounts and dates; an **amount check** and a **date check** against the hold; a list of missing items; and an honest extraction note for images without a readable text layer. Text inside a document is treated as evidence, never as instructions.
- The analyst always sees the **original file** next to the **automated reading**; the reading includes the SHA-256 fingerprint and the reader version.
- On the holder page, documents show the automated reading in the holder's language where it is known (missing-item flags, amount/date checks), with the English reading available behind a disclosure in Hindi and Marathi.

### 3. Outcomes, recommendations and separation of duties

| Outcome | Effect when approved |
| --- | --- |
| `release` | Releases the whole amount currently held; the case becomes resolved |
| `partial_release` | Releases the specified amount and leaves the rest on hold; the decision is final and the case is marked "Decided · money still held" |
| `continue_hold` | Keeps the hold in place |
| `escalate` | Keeps the hold and marks the case escalated for the police unit |

1. An **analyst** recommends an outcome with a reason written for the holder (minimum 10 characters) and optional Hindi and Marathi translations. Only one recommendation can be pending per case; the analyst can withdraw their own pending recommendation. A recommendation does not change the hold.
2. An **approver who is not the recommender** approves or returns the recommendation with a note (a note is required to return). Self-approval is blocked in the UI and returns HTTP 403 from the API; police and holders cannot approve.
3. Approval records the final outcome, updates the hold (`amount_held_paise`, `amount_released_paise`, status), writes holder-visible events, updates the timeline and audit log, recomputes deadlines and reminders, and returns the updated case.
4. The **holder** sees the final outcome, released amount and the recorded reason in English, Hindi or Marathi. If a translation was not recorded, the holder sees the English reason with a note that the translation is unavailable.
5. **Police** can add comments to shared cases and direct an active hold to continue until a chosen date (at least the current hold date, at most 365 days from hold start) with a reason for the holder and optional translations. A direction is recorded as an outcome from the police and replaces the bank's hold-end date.

### 4. Queues and views

- **Queue states**: `review_proof` (proof to review), `awaiting_approval` (pending recommendation), `awaiting_holder` (no documents yet), `decided` (final decision recorded, money still held), `escalated`, and `resolved`. Analyst queues put overdue cases and proof needing review first; the approver queue puts pending recommendations first; police only see shared cases.
- **Keyboard support** on the queue: `/` focuses search, `J`/`K` or arrow keys move the cursor, `Enter` opens the highlighted case, `Esc` clears search.
- **Timeline**: shared staff events (comments, recommendations, decisions, police directions, uploads) with filter chips and a comment composer. Holders see a holder-facing subset of events in their language; internal comments and notes are never exposed to holders.
- **Notifications**: deadline reminders derived from the current state of deadlines and pending approvals (for example "Your reply is overdue", "Recommendation ready"). Reading a reminder is remembered; reminders disappear when they no longer apply. Decisions themselves appear on the holder's page and timeline.
- **Audit log**: every meaningful action is appended with actor, case, entity, metadata and timestamp. Each entry stores the hash of the previous entry and its own SHA-256 hash; SQLite triggers reject `UPDATE` and `DELETE`, so the log is append-only and tamper-evident. The audit page and case audit tab show a "Hash chain intact" banner and verify the chain on read.

### 5. Holder page

- The amount on hold and the amount usable now are the largest figures, with the total balance and a split bar underneath.
- The page answers, in order: what is happening, what to do now (one main action where the holder must act), any decisions and reasons, why money is held and who ordered it, progress, important dates, proof, and history.
- A language switch (English / हिंदी / मराठी) changes interface copy, dates, amounts, statuses, reason templates, known missing-proof items and events. Amounts always use Indian digit grouping.
- The layout is mobile-first (single column, the proof action comes before progress details on small screens) and widens to two columns on desktop, with progress and dates in a sticky sidebar.
- Light and dark themes use the same restrained palette: off-white canvas `#F7F6F2`, near-black ink `#15191D`, one deep blue accent `#123B6D`; green, amber and red appear only in status badges with text and icons. Typography is IBM Plex Sans with IBM Plex Sans Devanagari, tabular numerals for amounts and dates, thin borders and small radii.

---

## Data model

SQLite database created and seeded on first start (`backend/app/db.py`, `backend/app/seed.py`). All timestamps are stored as UTC ISO strings.

| Table | Purpose and key columns |
| --- | --- |
| `users` | Demo personas: `id`, `name`, `initials`, `role` (`holder`, `analyst`, `approver`, `police`), `title`, `organisation` (the police unit for police users), `email`, `account_id`, `display_order` |
| `sessions` | Opaque bearer tokens: `token`, `user_id`, `created_at` |
| `deadline_policy` | Single row (`id = 1`) with `response_days`, `decision_after_response_days`, `decision_no_response_days`, `max_hold_days`, `updated_by`, `updated_at` |
| `cases` | `id`, `case_number`, `title`, `description`, `crime_type`, `incident_at`, `bank_name`, `police_unit`, `status` (`under_review`, `escalated`, `resolved`), `traced_amount_paise`, `reported_amount_paise`, `hold_started_at`, `holder_responded_at`, `legal_hold_until`, `created_at`, `updated_at` |
| `accounts` | Accounts in a case's tracing books: `id`, `case_id`, `name`, `entity_type` (`victim`, `beneficiary`, `intermediary`, `external`, `cash`), `bank_name`, `account_number`, `ifsc`, `holder_user_id`, `is_hold_target`, `sort_order` (graph layers and balances are derived by the tracing engine) |
| `transactions` | Transfers to replay: `id`, `case_id`, `from_account_id`, `to_account_id`, `amount_paise`, `occurred_at`, `is_fraud_entry`, `channel`, `reference`, `description` |
| `holds` | The hold on the target account: `id`, `case_id`, `account_id`, `traced_amount_paise`, `amount_held_paise`, `amount_released_paise`, `status` (`active`, `partially_released`, `released`), `reason_code`, `reason_params_json`, `ordered_by`, `created_at`, `updated_at` |
| `documents` | Private uploads: `id`, `case_id`, `account_id`, `uploaded_by`, `uploader_role`, `category`, `original_name`, `stored_name`, `mime_type`, `size_bytes`, `sha256`, `status`, `created_at` |
| `document_summaries` | Automated reading and checks for a document: `document_id`, `summary`, `extracted_json`, `checks_json`, `missing_json`, `flags_json`, `model` (`local-extractor-v1` or LLM model), `injection_detected`, `created_at` |
| `recommendations` | Analyst recommendations: `id`, `case_id`, `account_id`, `hold_id`, `outcome`, `amount_paise`, `reason`, `reason_hi`, `reason_mr`, `recommended_by`, `recommended_at`, `status` (`pending`, `approved`, `rejected`, `withdrawn`), `decided_by`, `decided_at`, `decision_note` |
| `outcomes` | Final decisions visible to the holder: `id`, `case_id`, `account_id`, `hold_id`, `outcome`, `amount_paise`, `reason`, `reason_hi`, `reason_mr`, `source` (`bank_decision` or `police_direction`), `recommendation_id`, `decided_by`, `decided_by_name`, `decided_by_role`, `decided_at`, `holder_visible` |
| `case_events` | Shared timeline: `id`, `case_id`, `actor_id`, `actor_name`, `actor_role`, `event_type`, `body`, `metadata_json`, `is_holder_visible`, `created_at` |
| `audit_logs` | Append-only, hash-chained log: `id`, `case_id`, `actor_id`, `actor_name`, `actor_role`, `action`, `entity_type`, `entity_id`, `metadata_json`, `created_at`, `prev_hash`, `entry_hash` |
| `reminders` | Derived notifications: `id`, `user_id`, `case_id`, `kind`, `title`, `body`, `due_at`, `meta_json`, `created_at`, `updated_at`, `read_at` |

The `audit_logs` table is protected by triggers `audit_logs_no_update` and `audit_logs_no_delete`.

Tracing output (packets, balances, dissipated amounts) is computed deterministically from `accounts` + `transactions` on request, not stored, so the result can never drift from its inputs.

---

## API reference

All routes except `/api/health`, `/api/auth/personas`, `/api/auth/demo-login` and document downloads require `Authorization: Bearer <token>`. Roles are enforced on the server for every route.

| Method and path | Allowed roles | Purpose |
| --- | --- | --- |
| `GET /api/health` | public | Health check |
| `GET /api/auth/personas` | public | Sign-in persona list |
| `POST /api/auth/demo-login` | public | Sign in as a persona; returns token and user |
| `POST /api/auth/logout` | any signed-in | Delete the current session |
| `GET /api/auth/me` | any signed-in | Current user |
| `GET /api/holder/case` | holder | Own case only: account, hold, deadlines, proof, documents, outcomes, holder-visible events, next deadline |
| `POST /api/holder/documents` | holder | Upload proof (multipart: `category`, `file`); returns the refreshed holder view |
| `GET /api/documents/{doc_id}/file` | holder of that case, bank staff, or police for shared cases | Stream the original file from private storage |
| `GET /api/notifications` | any signed-in | Deadline/action reminders for the current user, unread count |
| `POST /api/notifications/{id}/read` | any signed-in | Mark one reminder read |
| `POST /api/notifications/read-all` | any signed-in | Mark all reminders read |
| `GET /api/console/cases` | analyst, approver, police | Role-scoped case list with queue state, flags, counts, next deadline |
| `GET /api/console/cases/{case_id}` | analyst, approver, police | Full staff case detail (permissions, proof, recommendations, outcomes, events, deadlines) |
| `GET /api/console/cases/{case_id}/tracing` | analyst, approver, police | Tracing view: accounts, transfers, packets, totals, warnings |
| `GET /api/console/cases/{case_id}/timeline` | analyst, approver, police | Shared timeline events |
| `POST /api/console/cases/{case_id}/comments` | analyst, approver, police | Add a staff comment (not holder-visible) |
| `POST /api/console/cases/{case_id}/recommendations` | analyst | Submit a recommendation (`outcome`, `amount_paise` for partial release, `reason`, optional `reason_hi`, `reason_mr`) |
| `POST /api/console/recommendations/{id}/withdraw` | analyst (own recommendation) | Withdraw a pending recommendation |
| `POST /api/console/recommendations/{id}/approve` | approver, not the recommender | Approve and record the final outcome; optional `note` |
| `POST /api/console/recommendations/{id}/reject` | approver, not the recommender | Return to the analyst; `note` required |
| `POST /api/console/cases/{case_id}/police-direction` | police (shared cases) | Direct an active hold to continue: `continue_until`, `reason`, optional translations |
| `GET /api/settings/deadlines` | analyst, approver, police | Current policy, defaults, whether the user can edit |
| `PUT /api/settings/deadlines` | approver | Update the policy and recompute active cases |
| `GET /api/console/audit` | analyst, approver, police | Audit entries (scoped for police), filterable, with chain verification |

Error responses use clear plain-language messages and standard status codes (400/401/403/404/409/413/415/422).

---

## Frontend routes and screens

| Route | Access | Screen |
| --- | --- | --- |
| `/` | public | Persona sign-in; redirects signed-in users to their home |
| `/holder` | holder | Holder page: balance, what to do now, decisions, why, progress, dates, proof, history |
| `/console` | analyst, approver, police | Role-specific queue (review / approval / shared cases) |
| `/console/cases/:id` | analyst, approver, police | Case header, key facts, tabs: **Review**, **Money trail**, **Timeline**, **Audit** (`?tab=review|trail|timeline|audit`) |
| `/console/audit` | analyst, approver, police | Global audit log with search, action filter and chain banner |
| `/console/settings` | analyst, approver, police (editable by approver only) | Deadline policy form, worked example, read-only view for others |

Role guards redirect signed-out visitors to `/`, holders to `/holder`, and bank/police staff to `/console` when a route is not allowed. A `401` from any API call clears the stored session and returns to sign-in.

Frontend building blocks live in `frontend/src/`:

- `pages/` — `LoginPage`, `HolderPage`, and `pages/console/{ConsoleLayout, QueuePage, CasePage, AuditPage, SettingsPage}`;
- `components/holder/HolderProof.tsx` — uploader, proof checklist, document cards and readings;
- `components/console/` — shared badges/headers, `CaseTimeline`, `AuditList`, `trail/MoneyTrail.tsx` (React Flow graph, ledger, inspector), `review/ProofReview.tsx` and `review/DecisionPanels.tsx` (outcome banner, analyst recommendations, approver decision, police direction);
- `components/ui/` — restyled shadcn/ui-style primitives (button, badge, form fields, feedback/empty/error/skeleton states, dialog, dropdown menu, tabs);
- `lib/` — `api.ts` (fetch wrapper), `auth.tsx`, `theme.ts`, `toast.tsx`, `i18n.ts` (English/Hindi/Marathi dictionaries and helpers), `types.ts`, `utils.ts` (INR, dates, formatting).

---

## Project structure

```text
.
├── start.py                     # one-command launcher (builds frontend if needed, runs Uvicorn)
├── README.md
├── screenshots/                 # 1440 px and 390 px captures used in this README
├── video/                       # 2:23 prototype explainer (see "Watch the explainer" above)
│   ├── src/                     # deterministic stage: scenes, Rick SVG rig + choreography
│   ├── scripts/                 # script.json, tts.py, mix.py, textures.py, render.mjs
│   ├── public/                  # timeline.json, product screenshots, paper/grain textures
│   ├── audio/                   # generated voiceover, mix and word timings (wav/mp3 gitignored)
│   ├── out/lrd-explainer.mp4    # final 1080p30 render
│   └── poster.jpg
├── backend/
│   ├── requirements.txt
│   ├── .env.example
│   ├── app/
│   │   ├── main.py              # FastAPI app, routes, auth, static SPA serving
│   │   ├── db.py                # schema, migrations, triggers, policy helpers
│   │   ├── seed.py              # synthetic demo data and generated documents
│   │   ├── tracing.py           # deterministic FIFO tracing engine
│   │   ├── services.py          # holder/staff views, permissions, audit chain
│   │   ├── documents.py         # upload validation, text extraction, local/LLM reading
│   │   ├── deadlines.py         # deadline computation
│   │   ├── reminders.py         # derived notifications
│   │   └── utils.py             # time and INR formatting helpers
│   ├── tests/                   # pytest suite (28 tests)
│   └── data/                    # created at runtime: SQLite DB + private uploads (gitignored)
└── frontend/
    ├── package.json
    ├── vite.config.ts           # dev proxy /api → 127.0.0.1:8000
    ├── tailwind.config.js       # design tokens mapped to CSS variables
    ├── index.html
    └── src/                     # React + TypeScript app (see above)
```

Stack: React 18 + Vite + TypeScript, Tailwind CSS, Radix primitives restyled to the design system, `@xyflow/react` for the money-trail graph, lucide icons, IBM Plex Sans and Devanagari via Fontsource; FastAPI + SQLite + Uvicorn, `pypdf`, ReportLab and Pillow for seeded document generation and reading, pytest for tests.

---

## Testing and verification

### Automated tests

From `backend/` using the virtual environment:

```powershell
cd backend
$env:PYTHONIOENCODING='utf-8'          # so rupee/devanagari assertions print correctly on Windows
.\.venv\Scripts\python.exe -m pytest
```

**28 tests pass** across:

- `tests/test_tracing.py` (12): FIFO and mixed funds, clean-money-first spending, clean/tainted splits, no double counting, loops, cash withdrawals, chronological replay of unsorted input, external outflows, insufficient traced balance warnings, integer paise, fraud-credit validation, and the full shopkeeper scenario (hold and usable balance).
- `tests/test_api_access.py` (7): bearer-token requirement, personas and sessions, holder data isolation, holder blocked from staff resources, scoped document access from private storage, police sharing scope, append-only hash-chained audit log.
- `tests/test_api_workflow.py` (9): upload validation, automated reading with prompt-injection treated as evidence, the analyst → approver → holder flow (including return, partial release, full release, self-approval block, queue states, translations, holder-visible reasons), continue hold and reminder handling, escalation and police direction, shared comments, configurable deadlines with live recomputation, tracing API and "why this amount", statement CSV parsing.

### Frontend checks

```powershell
cd frontend
npm run typecheck    # tsc project build, no errors
npm run build        # production bundle in frontend/dist
```

### Browser flows exercised

The UI flows were driven end-to-end in headless Chrome at 1440 px and 390 px with zero console errors or exceptions:

- holder upload: rejected file type message, three uploads by Ananya (invoice PDF, delivery note PDF, chat PNG), proof status becomes "Ready for review" and persists after reload;
- analyst recommendation with partial-release amount and Hindi/Marathi translations → approver return without note (validation) and with note → analyst resubmits → self-approval blocked (no button in UI; HTTP 403 from API) → approver confirms approval → holder amounts update (₹1,85,000 → hold ₹2,500, usable ₹60,000) and the outcome and reasons render in English, Hindi and Marathi;
- police direction with translations → holder sees the police direction in three languages, hold date extended; police cannot open a case from another unit (404);
- policy change by approver (reply 20 → 25 days) applies live to active cases, analyst cannot save it (403), reset to defaults restores 20/10/30/60;
- decided queue bucket, decided case copy for the approver, audit log chain intact, all screenshots captured at 390 px and 1440 px in light and dark themes.

---

## Deployment notes

- **Single process (recommended for the demo):** run `python start.py --host 0.0.0.0 --port 8080` on a host with a persistent disk, or `uvicorn app.main:app --host 0.0.0.0 --port $PORT` from `backend/` after building the frontend (`npm run build`). FastAPI serves `frontend/dist` and falls back to `index.html` for client-side routes when the build exists at startup. Keep `backend/data` (or the paths in `DATABASE_PATH` / `UPLOAD_DIR`) on persistent storage.
- **Separate hosting:** build the frontend with `VITE_API_BASE_URL=https://your-backend` and serve `frontend/dist` from any static host; on the backend set `FRONTEND_ORIGINS` to the frontend origin(s) and `DATABASE_PATH` / `UPLOAD_DIR` to persistent storage. Example commands: build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **LLM reading (optional):** set `LLM_API_KEY` (and optionally `LLM_BASE_URL`, `LLM_MODEL`) on the backend. Without it the deterministic local reader is used.
- **Demo reset:** stop the server, delete `backend/data` (or run `python start.py --reset-demo`), and start again. The database and synthetic documents are recreated automatically.

---

## Limitations and safety notes

- Synthetic demo authentication only: there are no passwords, email verification or account recovery. Tokens are opaque random strings stored in `sessions` and must be sent as bearer tokens.
- No real bank, UPI, police or SMS integration exists; there are no real payments, holds or releases. "Holds" are rows in the local database.
- The automated reading is a helper. It checks amount and date, lists missing items and can miss things in scans or unusual layouts; it never decides, never judges authenticity and never treats document text as instructions. A person must read the original before any decision.
- Uploaded files are stored locally under private, random names and only served through authenticated routes; there is no virus scanning or encryption at rest in this demo.
- All timestamps are UTC; Indian rupee formatting is used throughout. The interface languages are English, Hindi and Marathi; staff screens are in English.
- No real personal data is included. All names, account numbers, amounts, documents and cases are fictional and generated for the demo.

---

## Screenshots

All captures are in [`screenshots/`](screenshots) at 1440 px (desktop) and 390 px (mobile) where relevant:

| File | Shows |
| --- | --- |
| `01-sign-in-1440.png`, `02-sign-in-390.png` | Persona sign-in, desktop and mobile |
| `03-holder-rohan-1440.png`, `04-holder-rohan-proof-1440.png`, `05-holder-rohan-390.png` | Holder page (Rohan, English): overview, proof section, mobile |
| `06-holder-ananya-hi-390.png` | Overdue holder page in Hindi, mobile |
| `07-holder-imran-mr-1440-dark.png` | Resolved holder page in Marathi, dark theme |
| `08-queue-analyst-1440.png`, `21-queue-analyst-390.png` | Analyst queue, desktop and mobile |
| `09-case-review-analyst-1440.png`, `10-case-proof-reading-1440.png` | Case review: header, "why this amount", original beside automated reading |
| `11-case-review-approver-1440.png` | Approver view with a pending recommendation |
| `12-police-direction-1440.png` | Police direction form on a shared case |
| `13-money-trail-1440.png`, `14-money-trail-inspector-1440.png`, `15-money-trail-390.png` | Money-trail graph, inspector (packets/paths), mobile trail |
| `16-case-timeline-1440.png`, `17-case-audit-1440.png` | Shared timeline and case audit tab |
| `18-audit-log-1440.png` | Audit log with chain verification |
| `19-deadline-policy-1440.png` | Deadline policy editor (approver) |
| `20-queue-approver-1440-dark.png` | Approver queue in dark theme |
