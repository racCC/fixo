# Fixo — AI Ticket Triage Agent

An intelligent IT support ticket triage web app powered by GPT-4o with a multi-step ReAct agent loop.

## How it works

When a ticket is submitted, the AI agent runs a 3-step agentic loop using OpenAI function calling:

1. **CLASSIFY** — Detects intent (network / hardware / software / account) and urgency (low / medium / critical)
2. **RESOLVE** — Searches a hardcoded knowledge base of 10 common MSP IT issues for a matching resolution
3. **DECIDE** — If confidence >= 0.75, auto-resolves with a human-like reply. If < 0.75, escalates with a summary

All tickets, decisions, confidence scores, and reasoning are persisted to MongoDB.

## Stack

| Layer | Tech |
|---|---|
| Backend | Node.js + TypeScript + Express |
| Frontend | React + TypeScript + Tailwind CSS (Vite) |
| AI | OpenAI GPT-4o with function calling |
| Database | MongoDB (Mongoose) |

## Project structure

```
fixo/
├── client/               # React + Vite frontend
│   └── src/
│       ├── components/   # TicketForm, ResponseCard, TicketHistory, DemoButtons
│       ├── types/        # Shared TypeScript types
│       └── App.tsx
├── server/               # Express backend
│   └── src/
│       ├── agent/        # agentLoop.ts (ReAct loop) + knowledgeBase.ts
│       ├── data/         # knowledgeBase.json (10 IT issues)
│       ├── models/       # Mongoose Ticket model
│       ├── routes/       # tickets.ts (POST + GET /api/tickets)
│       └── index.ts
├── .env.example
└── README.md
```

## Prerequisites

- Node.js 18+
- MongoDB running locally (or a MongoDB Atlas URI)
- OpenAI API key with GPT-4o access

## Setup

### 1. Clone and install dependencies

```bash
# Install root dev dependencies (concurrently)
npm install

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

Or use the shortcut from the root:

```bash
npm run install:all
```

### 2. Configure environment variables

Copy the example env file and fill in your values:

```bash
cp .env.example server/.env
```

Edit `server/.env`:

```env
OPENAI_API_KEY=sk-your-openai-api-key-here
MONGODB_URI=mongodb://localhost:27017/fixo
PORT=3001
```

### 3. Start the development servers

From the project root, run both servers concurrently:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

Or run them separately:

```bash
npm run dev:server   # Express API on :3001
npm run dev:client   # Vite dev server on :5173
```

## API endpoints

### `POST /api/tickets`

Submit a new ticket. Runs the full agent loop and returns the decision.

**Request body:**
```json
{
  "title": "Cannot connect to office WiFi",
  "description": "My laptop shows no internet access..."
}
```

**Response:**
```json
{
  "ticket": {
    "_id": "...",
    "title": "Cannot connect to office WiFi",
    "category": "network",
    "urgency": "medium",
    "status": "resolved",
    "action": "resolve",
    "confidence": 0.87,
    "reply": "Hi! I can help you with this WiFi issue...",
    "reasoning": "The ticket describes a classic WiFi connectivity issue...",
    "resolution": "1. Toggle WiFi off and back on...",
    "matchedKbIssue": "WiFi Not Connecting",
    "createdAt": "2025-01-01T00:00:00.000Z"
  }
}
```

### `GET /api/tickets`

Returns the last 50 tickets sorted by most recent.

```json
{
  "tickets": [...]
}
```

## Knowledge base

The agent searches `server/src/data/knowledgeBase.json` which contains 10 common MSP IT issues:

| ID | Category | Issue |
|---|---|---|
| kb-001 | Network | WiFi Not Connecting |
| kb-002 | Account | Password Reset Request |
| kb-003 | Hardware | Printer Offline |
| kb-004 | Network | VPN Connection Issues |
| kb-005 | Hardware | Slow Computer / Performance |
| kb-006 | Software | Email Not Syncing |
| kb-007 | Software | Software Installation Request |
| kb-008 | Hardware | Blue Screen of Death (BSOD) |
| kb-009 | Account | Account Locked Out |
| kb-010 | Hardware | Monitor / Display Issues |

## Demo tickets

The frontend includes 5 quick-fill demo buttons for testing:
- WiFi Issue
- BSOD Crash
- Password Reset
- VPN Drops
- Slow PC
