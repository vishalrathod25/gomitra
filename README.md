# GoMitra — Your Smart Companion for Every Commute

GoMitra is a Pune-focused multimodal urban commute recommendation web application built for **AAVISHKAR 2027 (Engineering & Technology)**. It compares single-mode and combined journeys across Pune Metro, PMPML bus corridors, auto-rickshaws, cabs, bike taxis, and walking, then ranks and explains options based on user preferences.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, MapLibre GL JS (OpenFreeMap OSM vector tiles)
- **Backend:** Python 3.12, FastAPI, SQLAlchemy, SQLite, Pydantic, `httpx`
- **External Services:** Photon / Nominatim (Pune-scoped geocoding), OSRM (`routing.openstreetmap.de` for road & footpath geometry)

---

## Running Locally

Open **two terminal windows**—one for the FastAPI backend and one for the Vite frontend.

### 1. Backend (FastAPI on port `8000`)

First-time setup (if `.venv` is not created yet):
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Start the backend server:
```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

- API Health Check: `http://127.0.0.1:8000/health`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

### 2. Frontend (Vite on port `5173`)

First-time setup (if `node_modules` is not installed yet):
```bash
cd frontend
npm install
```

Start the frontend dev server:
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Running Tests & Production Build

**Backend tests (`pytest`):**
```bash
cd backend
source .venv/bin/activate
pytest -v
```

**Frontend TypeScript check & production build:**
```bash
cd frontend
npm run build
```

---

## Data Provenance & Prototype Notes

- **Live / External:** OpenFreeMap vector tiles, Photon/Nominatim geocoding (Pune bounding box), and OSRM road/walking geometry & distances.
- **Scheduled / Curated Demo:** Pune Metro stations (Purple, Aqua, Line 3) in `pune_transit.py`, plus the **community static PMPML GTFS snapshot** (`croyla/pmpml-gtfs`, 7,011 stops & 346 routes) imported into SQLite for time-independent nearest-stand & bus-number lookup (`/api/v1/pmpml/*`).
- **Estimated / Simulated:** Pune RTA auto-rickshaw meter formula (₹30 base 1.5 km + ₹20/km, +25% night surcharge `00:00–05:00`) and simulated Ola/Uber/Rapido fare estimates with peak-hour multipliers.

To re-import the PMPML GTFS dataset into SQLite:
```bash
cd backend
source .venv/bin/activate
python scripts/import_pmpml_gtfs.py
```
