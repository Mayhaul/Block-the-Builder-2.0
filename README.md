# Block the Builder 2.0

Design Minecraft structures through an AI architectural assistant. Refine a design through conversation, approve its specification, and generate a downloadable `.schem` file.

**Block the Builder 2.0 (BTB)** is an AI-powered Minecraft structure design platform built around a hierarchical pipeline: **MS1 (Chat) → MS2 (Geometry) → MS3 (Python Generator)**. Express coordinates the application, owns persistence, and handles artifact uploads.

> **Development status:** The service flow and generation handoffs are implemented. A complete live generation still depends on local setup and valid Groq, MongoDB, and Cloudinary credentials. Treat the pipeline as under active development until an end-to-end run has been verified.

## Features and implementation status

### Implemented
- React + Vite client with dashboard, projects, workspace, gallery, and account screens.
- Express API with MongoDB/Mongoose persistence.
- Passport Local authentication with Express sessions.
- Project-scoped conversations with persisted user and assistant messages.
- AI-assisted design conversation with request-scoped chat history.
- Structured LLM responses containing conversation state, design context, specification updates, and an architectural blueprint.
- Editable project specification persisted by Express.
- Generation jobs initiated from an approved specification and blueprint.
- MS1 → MS2 → MS3 orchestration.
- MS2 retrieval of Nucleation primitive documentation from a local Chroma vector store.
- Single-model geometry planning with Pydantic-validated output. There is currently no evaluator or retry loop.
- MS3 generation of Minecraft schematic files using Nucleation.
- Express Multer upload endpoint, signed Cloudinary upload, and generation-job artifact persistence.
- Project soft deletion with dependent chat-message cleanup.

### In progress / planned
- Reliable end-to-end verification across all services and external providers.
- Automated tests and production hardening.
- Retrieval over Minecraft design references in the chat workflow. MS2's Nucleation-tool retrieval is separate from this planned design-reference RAG.

## Architecture

The application uses a **hierarchical microservices architecture**. The client communicates only with Express. Express handles authentication, authorization, application data, and orchestration. Python services handle the AI and schematic-generation workloads.

```text
React Client
    |
    v
Express Application Server
    |
    v
MS1: Chat Service
    |
    v
MS2: Geometry Service
    |
    v
MS3: Python Generator
    |
    | .schem file (multipart upload)
    v
Express Upload Endpoint
    |
    v
Cloudinary
    |
    v
MongoDB (generation-job artifact reference)
```

### Service responsibilities

| Component | Technology | Responsibility |
|---|---|---|
| Client | React, Vite, Tailwind CSS | UI, project workspace, chat, specification editing, generation status, downloads |
| Application server | Node.js, Express | Authentication, authorization, API orchestration, persistence, upload handling |
| Database | MongoDB, Mongoose | Users, projects, messages, specifications, generation jobs |
| MS1: Chat | Python, FastAPI, LangChain, Groq | Conversation context, structured assistant responses, approved-blueprint handoff |
| MS2: Geometry | Python, FastAPI, LangChain, Chroma, Pydantic | Retrieve relevant Nucleation primitives and produce a spatial plan |
| MS3: Python Generator | Python, FastAPI, Nucleation | Turn the spatial plan into a `.schem` artifact |
| Artifact storage | Multer, Cloudinary | Receive, upload, and persist generated schematic references |

### Chat lifecycle

1. The client sends a message to Express.
2. Express authenticates the user, validates the project, and persists the user message.
3. Express calls MS1 with the project and persisted message identifiers.
4. MS1 fetches the project's messages and current saved specification from an internal Express endpoint.
5. MS1 reconstructs request-scoped conversation context, invokes the Groq model through LangChain, and validates the structured response.
6. If the specification was updated, MS1 asks Express to validate and persist it.
7. MS1 delegates assistant-message persistence to Express.
8. Express returns the persisted messages and current response data to the client.

Express remains the source of truth for application data. The chat service does not connect directly to MongoDB.

### Generation lifecycle

Generation is initiated through the authenticated Express endpoint `POST /api/generation/jobs`.

1. Express loads the project's saved specification and latest assistant blueprint, creates a generation job, and calls MS1.
2. MS1 validates and normalizes the approved component blueprint. Components passed downstream must be structured objects, not plain component-name strings.
3. MS1 sends the structure description, component details, dimensions, materials, and constraints to MS2.
4. MS2 retrieves relevant Nucleation primitive documentation from Chroma and uses one Groq model to produce a Pydantic-validated spatial plan.
5. MS1 forwards the plan to MS3.
6. MS3 builds the structure using Nucleation and creates a `.schem` file.
7. MS3 uploads the file to Express using the internal multipart upload endpoint.
8. Express uploads the file to Cloudinary and persists the artifact reference on the generation job.
9. The completed generation job is returned to the client, where the artifact can be downloaded.

**Important boundaries**
- MS1 owns the chat-to-generation handoff and coordinates MS2 and MS3.
- MS2 plans component geometry; it does not generate the final schematic.
- MS3 generates the schematic; it does not own MongoDB or Cloudinary credentials.
- Express owns application persistence and Cloudinary credentials.
- MS2 currently uses one model. There is no evaluator/scoring loop.

## Tech stack

**Frontend**
- React 18
- Vite
- React Router
- Tailwind CSS
- Axios
- Framer Motion
- Lucide React
- React Markdown

**Application backend**
- Node.js
- Express 5
- MongoDB
- Mongoose
- Passport Local
- Express Session
- Multer
- Cloudinary

**Python microservices**
- Python 3.12+
- FastAPI
- LangChain
- Groq
- Chroma
- Pydantic
- Nucleation

## Repository structure

```text
.
├── client/                         # React + Vite frontend
├── server/                         # Express application server
│   └── src/
│       ├── config/
│       ├── models/
│       └── routes/
├── microservices/
│   ├── chat-service/               # MS1: conversation and generation orchestration
│   ├── geometry-service/           # MS2: retrieval-grounded geometry planning
│   └── python-generator/            # MS3: Nucleation schematic generation
├── docs/
│   ├── Decisions.md                # Architectural decision log
│   ├── API_CONTRACTS.md            # API contracts
│   ├── GENERATION_PIPELINE.md      # Generation flow and service setup
│   └── HLD/                        # High-level design documents
├── architecture-2026-12-06.json
└── MIGRATION.md
```

## Getting started

### Prerequisites

- Node.js and npm
- Python 3.12+
- MongoDB, local or hosted
- Groq API key
- Cloudinary account and API credentials

Create separate terminals for the Express server, each Python microservice, and the React client. Do not commit real `.env` files or credentials.

### 1. Clone the repository

```bash
git clone https://github.com/Mayhaul/Block-the-Builder-2.0.git
cd Block-the-Builder-2.0
```

### 2. Configure and run Express

```bash
cd server
npm install
```

Create `server/.env` (use `server/.env.example` as a reference):

```env
MONGO_URI=your_mongodb_connection_string
SESSION_SECRET=your_long_random_session_secret
CHAT_SERVICE_URL=http://localhost:8001
INTERNAL_SERVICE_KEY=your_shared_internal_service_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Start Express:

```bash
node src/server.js
```

The server listens on port `8080`.

### 3. Configure and run MS1: Chat Service

```bash
cd microservices/chat-service
python -m venv .venv
```

Activate the environment:

```powershell
# Windows PowerShell
.venv\\Scripts\\Activate.ps1
```

```bash
# macOS / Linux
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `microservices/chat-service/.env`:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
EXPRESS_MESSAGES_API_ENDPOINT=http://localhost:8080/internal/ms1/conversations
EXPRESS_SAVE_MESSAGE_ENDPOINT=http://localhost:8080/internal/ms1/messages
EXPRESS_SAVE_SPECIFICATION_ENDPOINT=http://localhost:8080/internal/ms1/specifications
GEOMETRY_SERVICE_URL=http://localhost:8002
PYTHON_GENERATOR_URL=http://localhost:8003
INTERNAL_SERVICE_KEY=the_same_secret_used_by_express
```

Run MS1:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8001
```

### 4. Configure and run MS2: Geometry Service

In a new terminal:

```bash
cd microservices/geometry-service
python -m venv .venv
```

Activate the virtual environment and install dependencies:

```powershell
# Windows PowerShell
.venv\\Scripts\\Activate.ps1
```

```bash
# macOS / Linux
source .venv/bin/activate
```

```bash
pip install -r requirements.txt
```

Create `microservices/geometry-service/.env`:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
CHROMA_COLLECTION=nucleation_tools
INTERNAL_SERVICE_KEY=the_same_secret_used_by_express
```

Run MS2:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8002
```

MS2 ingests the Nucleation reference material into its local Chroma collection during startup. The first run may download the configured embedding model.

### 5. Configure and run MS3: Python Generator

In a new terminal:

```bash
cd microservices/python-generator
python -m venv .venv
```

Activate the environment, then install dependencies:

```powershell
# Windows PowerShell
.venv\\Scripts\\Activate.ps1
```

```bash
# macOS / Linux
source .venv/bin/activate
```

```bash
pip install -r requirements.txt
```

Create `microservices/python-generator/.env`:

```env
EXPRESS_UPLOAD_URL=http://localhost:8080/internal/uploads/schematic
INTERNAL_SERVICE_KEY=the_same_secret_used_by_express
```

Run MS3:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8003
```

### 6. Configure and run the React client

In another terminal:

```bash
cd client
npm install
```

Create `client/.env` using `client/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_USE_MOCK_DATA=false
VITE_JOB_POLL_INTERVAL_MS=3000
```

Start Vite:

```bash
npm run dev
```

Open the local URL printed by Vite. The browser communicates with Express; it does not call the Python services directly.

### Internal service authentication

The internal service endpoints use the `x-internal-service-key` header. Set the same `INTERNAL_SERVICE_KEY` value in `server/.env` and all three microservice environment files. Health endpoints are public. Keep this secret private and do not expose it through the client.

## API overview

The main application API is mounted under `/api`.

| Area | Route | Purpose |
|---|---|---|
| Authentication | `/api/auth` | Registration, login, logout, session actions |
| Projects | `/api/projects` | Create, list, retrieve, and soft-delete projects |
| Conversations | `/api/chat/conversations` | Retrieve project conversations and messages |
| Chat | `POST /api/chat/messages` | Persist a user message and request an assistant response |
| Specifications | `PUT /api/chat/conversations/:projectId/specification` | Update a project's saved specification |
| Generation | `POST /api/generation/jobs` | Start the MS1 → MS2 → MS3 generation pipeline |
| Gallery | `/api/gallery` | Gallery API surface |

Internal Express endpoints used by the microservices include:

- `GET /internal/ms1/conversations/:projectId`
- `POST /internal/ms1/messages`
- `POST /internal/ms1/specifications`
- `POST /internal/uploads/schematic`

Microservice endpoints include:

- MS1 chat: `POST /ms1/chat/{projectId}`
- MS1 generation: `POST /ms1/generate`
- MS2 geometry planning: `POST /ms2/plan`
- MS3 schematic generation: `POST /ms3/generate`

See [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md) and [docs/GENERATION_PIPELINE.md](docs/GENERATION_PIPELINE.md) for detailed contracts and payloads.

## Structured design and blueprint

The chat service returns structured JSON rather than relying only on free-form text. The response includes conversational content, response type, intent, clarification state, design context, and (when ready) a blueprint. Specification changes are returned as a complete specification with a `specificationUpdated` flag and persisted by Express.

A generation-ready blueprint contains a non-empty `components` array. Each component must be a structured object with a unique ID and meaningful architectural details. The core fields are:

```json
{
  "component_id": "main-room",
  "component_name": "Main Room",
  "description": "The central enclosed living space.",
  "geometry": "A rectangular room with four connected walls and a flat roof.",
  "dimensions": {
    "width": 5,
    "height": 4,
    "length": 5
  },
  "aliases": [],
  "anchors": {},
  "dependencies": [],
  "constraints": []
}
```

The specification editor may store component labels as strings. Before generation, Express normalizes approved components into the detailed object contract expected by MS1 and MS2, preserving matching blueprint details and ensuring component IDs are unique.

## Development notes

- The project is under active development; routes, schemas, and service contracts may evolve.
- Chat and generation are separate workflows. Chat updates the conversation and saved specification; generation starts from an approved specification and blueprint.
- MS2 retrieves Nucleation tool documentation. Retrieval over external or existing Minecraft design references in MS1 is planned, not yet implemented.
- MS2 currently uses a single Groq model and Pydantic validation. No evaluator or retry loop is configured.
- The full pipeline requires all services to be running and correctly configured.
- Do not commit `.env` files, API keys, session secrets, or database credentials.

## Documentation

- [Architecture decisions](docs/Decisions.md)
- [API contracts](docs/API_CONTRACTS.md)
- [Generation pipeline](docs/GENERATION_PIPELINE.md)
- [Migration notes](MIGRATION.md)
- [High-level design documents](docs/HLD/)

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
