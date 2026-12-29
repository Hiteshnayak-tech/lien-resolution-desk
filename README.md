# Lien Resolution Desk

A full-stack web application for managing lien resolution workflows, document uploads, deadlines, and notifications.

## Tech Stack

- **Frontend (`frontend/`):** React 18, TypeScript, Vite, Tailwind CSS, Radix UI
- **Backend (`backend/`):** FastAPI, Uvicorn, SQLite, `pypdf`, ReportLab

## Project Structure

```text
.
├── backend/          # FastAPI API, SQLite database, document processing, pytest suite
├── frontend/         # React + Vite SPA
├── .gitignore
└── README.md
```

## Local Development

### 1. Backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies and start the API server:

```bash
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

API docs are available at `http://127.0.0.1:8000/api/docs`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. In local development, Vite proxies `/api` requests to `http://127.0.0.1:8000`.

## Running Tests & Checks

- **Backend tests:**
  ```bash
  cd backend
  pytest
  ```
- **Frontend typecheck & production build:**
  ```bash
  cd frontend
  npm run typecheck
  npm run build
  ```

## Deployment

### Backend (`backend/`)
Deploy to a host with a persistent process and persistent disk/volume (such as **Render**, **Railway**, or **Fly.io**), since the backend stores data in SQLite and uploaded files on disk.

- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Environment variables:**
  - `FRONTEND_ORIGINS` — comma-separated list of allowed frontend origins for CORS (e.g. `https://your-app.vercel.app`)
  - `DATABASE_PATH` *(optional)* — path to the SQLite database file (defaults to `backend/data/lien_resolution.db`)
  - `UPLOAD_DIR` *(optional)* — path to uploaded documents directory (defaults to `backend/data/uploads`)

### Frontend (`frontend/`)
Deploy the static build (`dist/`) to **Vercel**, **Cloudflare Pages**, or **Netlify**.

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:**
  - `VITE_API_BASE_URL` — base URL of your deployed backend (e.g. `https://your-backend.onrender.com`)

See [frontend/.env.example](frontend/.env.example) and [backend/.env.example](backend/.env.example) for reference.
