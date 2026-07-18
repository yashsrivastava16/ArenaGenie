# 🏆 ArenaGenie AI
### GenAI-Powered Co-Pilot for MetLife Stadium & FIFA World Cup 2026 Operations

---

## 📌 Project Overview
Large-scale sporting events like the **FIFA World Cup 2026** attract hundreds of thousands of spectators, volunteers, and stadium staff. Managing crowd movement, accessibility navigation, multilingual communication, and real-time operational directives is a massive logistical challenge.

**ArenaGenie AI** is a Generative AI-powered platform designed to optimize stadium operations and enhance the fan experience through intelligent, real-time, context-aware assistance.

---

## 🚀 Key Features

### 1. AI Stadium Assistant (RAG)
* **Grounded Knowledge**: Fully aware of MetLife Stadium entrances, sections, food concessions, restroom queues, and safety/medical clinics.
* **Strict Safety Guardrails**: Configured to refuse non-stadium requests (such as solving math formulas or writing code). It keeps interactions focused strictly on stadium and match day affairs.
* **Smart Context Parsing**: Automatically uses scanned ticket parameters (match, section, gate, seat) to personalize responses.

### 2. Smart Congestion-Aware Navigation (Dijkstra Algorithm)
* **Dynamic Routing**: Rather than relying on static maps, it represents the stadium as a `NetworkX` graph.
* **Crowd Sensor Integration**: Dynamically fetches crowd numbers from Redis. Highly congested pathways incur weight penalties, routing spectators via clearer routes.
* **Elevator-Only Accessibility Route**: Spectators requiring wheelchair-accessible navigation can toggle accessibility mode to disable stair segments, routing them exclusively through elevators and ramps.

### 3. Multilingual Volunteer Portal
* **Real-time Translations**: Bridges language gaps between international fans and stadium volunteers.
* **Supported Languages**: English, Spanish, French, Hindi, Arabic, and Portuguese.
* **Bilingual Interfaces**: Translates fan input to English for volunteer dashboard review, and parses volunteer response back to the fan's native language.

### 4. Organizer Dashboard
* **Live Heatmap**: Interactive crowd density matrix mapping high-congestion areas in real-time.
* **Centralized WebSocket Activity Feed**: Broadcasts live sensor checks and alerts using an efficient background broadcast loop.
* **AI Recommendation Engine**: Generates real-time operational insights summarizing hotspot mitigation tasks.

---

## 🛠️ Technology Stack

### Frontend
* **Next.js 15** & **React 19**
* **TypeScript**
* **Tailwind CSS** (v4 setup)
* **Lucide React** (icons library)
* **shadcn/ui** & Framer Motion
* **Interactive SVG map layout** with dynamic animated path rendering.

### Backend
* **FastAPI** (Python 3.12 / 3.11)
* **NetworkX** (graph modeling & pathfinding)
* **SQLAlchemy** (asyncpg drivers)
* **Redis** (caching and sensor feeds)

### AI & Embeddings
* **Google Generative AI (Gemini SDK)**
* **LangChain** / **LangGraph** workflow structures

---

## 🛡️ Security, Accessibility, & Efficiency Details

* **SQL Parameterization**: Vector database upsert statements in `vector_store.py` are parameterized to secure the database layer against SQL Injection.
* **CORS Hardening**: Strict credentials exchange restricted to specified client domains (`localhost:3000`/`127.0.0.1:3000`).
* **WebSocket Optimization**: Single FastAPI lifespan worker task broadcasts to all clients simultaneously, optimizing CPU cycles and limiting Redis polling to once every 5 seconds.
* **Screen Reader Accessibility (Aria)**: Fully compliance-tested with screen readers by adding ARIA roles, buttons, and custom description labels across the interactive SVG map, select dropdowns, and chat inputs.

---

## ⚙️ Setup & Installation

### Prerequisites
* Python 3.11+
* Node.js 18+
* PostgreSQL with pgvector (or Docker Desktop)
* Redis (or Docker Desktop)

### Environment Configuration
Copy the template `.env.example` in the root folder to `.env` and fill in your Gemini credentials:
```bash
cp .env.example .env
```

Edit the `.env` file:
```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/arena_genie
REDIS_URL=redis://localhost:6379
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

### Running Locally
To launch both the backend and frontend servers locally, you can use the provided PowerShell helper script:
```powershell
./run_local.ps1
```

Or run manually:

#### 1. Start the Backend
```bash
cd backend
python -m venv .env
source .env/bin/activate  # On Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8005
```

#### 2. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application.

---

## 🧪 Testing
Automated backend unit tests verify routing, translation API, and insights generation:
```bash
cd backend
.\.venv\Scripts\python -m pytest
```

Output:
```text
collected 9 items
tests\test_health.py .                                                   [ 11%]
tests\test_stadium_features.py ........                                  [100%]
======================== 9 passed in 23.54s ========================
```
