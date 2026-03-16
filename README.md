# Fixo — AI-Powered Service Desk Automation for MSPs

Fixo is a SaaS platform that deploys specialized AI agents to handle the full IT ticket lifecycle for Managed Service Providers: triage, dispatch, resolution, documentation, and quality assurance — all autonomously.

## Architecture

```
                           ┌─────────────────────────────────────────┐
                           │           React Frontend (Vite)         │
                           │  Clerk Auth │ React Router │ Recharts   │
                           │                                         │
                           │  /dashboard  /tickets  /technicians     │
                           │  /knowledge-base  /settings             │
                           └──────────────────┬──────────────────────┘
                                              │ REST API
                           ┌──────────────────▼──────────────────────┐
                           │         Express Backend (Node.js)       │
                           │  Clerk Middleware │ Multi-Tenant Auth    │
                           │                                         │
                           │  ┌─────────── Agent Pipeline ─────────┐ │
                           │  │                                    │ │
                           │  │  1. Triage Agent    → classify     │ │
                           │  │  2. Dispatch Agent  → assign tech  │ │
                           │  │  3. Resolution Agent→ solve/escal  │ │
                           │  │  4. Documentation   → save to KB   │ │
                           │  │  5. QA Agent        → score        │ │
                           │  │                                    │ │
                           │  └──────────────┬─────────────────────┘ │
                           │                 │                       │
                           │       ┌─────────▼─────────┐             │
                           │       │   OpenAI GPT-4o   │             │
                           │       └───────────────────┘             │
                           └──────────────────┬──────────────────────┘
                                              │
                           ┌──────────────────▼──────────────────────┐
                           │           MongoDB (Mongoose)            │
                           │                                         │
                           │  tenants │ users │ tickets │ knowledgebase│
                           └─────────────────────────────────────────┘
```

## Stack

| Layer          | Tech                                         |
| -------------- | -------------------------------------------- |
| Frontend       | React 18 + TypeScript + Tailwind CSS (Vite)  |
| Auth           | Clerk (frontend + backend SDK)               |
| Backend        | Node.js + TypeScript + Express               |
| AI             | OpenAI GPT-4o with function calling           |
| Database       | MongoDB (Mongoose)                           |
| Charts         | Recharts                                     |

## Project Structure

```
fixo/
├── client/                    # React + Vite frontend
│   └── src/
│       ├── layouts/           # ProtectedLayout (sidebar + auth gate)
│       ├── pages/             # Dashboard, Tickets, Technicians, KB, Settings
│       ├── lib/               # API helper with Clerk token injection
│       ├── types/             # TypeScript interfaces
│       ├── App.tsx            # Route definitions
│       └── main.tsx           # ClerkProvider + BrowserRouter
├── server/                    # Express backend
│   └── src/
│       ├── agent/
│       │   ├── agents/        # 5 specialized AI agents
│       │   ├── pipeline.ts    # Orchestrator (runs agents in sequence)
│       │   ├── agentLoop.ts   # Legacy ReAct loop (kept for reference)
│       │   └── knowledgeBase.ts # KB search algorithm
│       ├── data/              # Static knowledgeBase.json (10 IT issues)
│       ├── middleware/        # Clerk auth + API key auth
│       ├── models/            # Tenant, User, Ticket, KnowledgeBase
│       ├── routes/            # tickets, technicians, intake, analytics, KB, settings
│       ├── seed.ts            # Mock technician seeder
│       └── index.ts           # Server entry point
└── README.md
```

## Agent Pipeline

Every ticket flows through 5 specialized AI agents:

| # | Agent           | Purpose                                                    |
|---|-----------------|-------------------------------------------------------------|
| 1 | Triage Agent    | Classifies category/urgency, cleans title, detects vagueness |
| 2 | Dispatch Agent  | Assigns to best-fit technician by skills + load              |
| 3 | Resolution Agent| Searches KB, auto-resolves (>=75% confidence) or escalates   |
| 4 | Documentation   | Generates structured summary, saves to KB for learning loop  |
| 5 | QA Agent        | Scores response time, quality, and clarity (1-10)            |

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- OpenAI API key with GPT-4o access
- Clerk account (free tier works)

## Setup

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Set up Clerk

1. Create a free account at [clerk.com](https://clerk.com)
2. Create a new application in the Clerk dashboard
3. Copy your **Publishable Key** and **Secret Key**

### 3. Configure environment variables

**Backend** — `server/.env`:
```env
OPENAI_API_KEY=sk-your-openai-api-key
MONGODB_URI=mongodb://localhost:27017/fixo
PORT=3001
CLERK_SECRET_KEY=sk_test_your-clerk-secret-key
```

**Frontend** — `client/.env`:
```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your-clerk-publishable-key
```

### 4. Seed mock technicians

After starting the server at least once (so the DB is created), seed technicians:

```bash
cd server
npx ts-node-dev src/seed.ts
```

This creates 5 technicians: Alex Chen (network/hardware), Sarah Kim (software/account), Mike Johnson (network/software), Emily Davis (hardware/other), James Wilson (account/network).

### 5. Start development servers

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

## API Endpoints

### Authenticated (Clerk Bearer token)

| Method | Endpoint                 | Description                          |
|--------|--------------------------|--------------------------------------|
| POST   | /api/tickets             | Submit new ticket (runs full pipeline)|
| GET    | /api/tickets             | List tickets (with filters/pagination)|
| GET    | /api/tickets/:id         | Ticket detail with agent chain        |
| PATCH  | /api/tickets/:id         | Update ticket status/assignment       |
| GET    | /api/technicians         | List technicians                      |
| POST   | /api/technicians         | Add technician                        |
| PATCH  | /api/technicians/:id     | Update technician                     |
| DELETE | /api/technicians/:id     | Deactivate technician                 |
| GET    | /api/analytics           | Dashboard analytics                   |
| GET    | /api/knowledge-base      | List KB entries                       |
| GET    | /api/knowledge-base/:id  | KB entry detail                       |
| DELETE | /api/knowledge-base/:id  | Delete KB entry                       |
| GET    | /api/settings            | Get tenant settings                   |
| PATCH  | /api/settings            | Update tenant settings                |

### External Integration (API key via `x-api-key` header)

| Method | Endpoint               | Description                          |
|--------|------------------------|--------------------------------------|
| POST   | /api/intake            | Submit ticket from external PSA       |

### Simulated Channels (Clerk auth)

| Method | Endpoint               | Description                          |
|--------|------------------------|--------------------------------------|
| POST   | /api/simulate-email    | Simulate email ticket intake          |

## Database Collections

| Collection     | Purpose                                    |
|----------------|--------------------------------------------|
| tenants        | Organizations, API keys, settings           |
| users          | Technicians/admins with skills and load     |
| tickets        | Tickets with full agent chain and QA scores |
| knowledgebase  | Auto-documented resolutions (learning loop) |

## Multi-Tenancy

Every authenticated request is scoped to a tenant. On first login, Clerk auto-provisions a tenant record. All data queries filter by `tenantId` for isolation.

## Ticket Intake Channels

1. **Web Form** — Dashboard UI at /tickets
2. **REST API** — `POST /api/intake` with `x-api-key` header
3. **Email Simulation** — `POST /api/simulate-email` with `{ from, subject, body }`
