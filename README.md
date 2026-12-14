# Block the Builder 2.0

Design Minecraft structures through an AI architectural assistant. Refine a specification through conversation, then generate a Minecraft schematic through a hierarchical three-microservice pipeline.

**Block the Builder 2.0 (BTB)** is being developed as an AI-powered Minecraft structure design and generation platform. The application includes project and conversation management, AI-assisted specifications, retrieval-grounded geometry planning, Nucleation schematic generation, and Express-owned Cloudinary artifact storage. The generation pipeline is implemented as MS1 → MS2 → MS3.

## Current progress

### Implemented
- React frontend with Vite, routing, dashboard, projects, workspace, gallery, and account screens.
- Express API with MongoDB/Mongoose persistence.
- User authentication using Passport Local and session-based authentication.
- Project creation, listing, retrieval, and soft deletion.
- Project-scoped conversations with persisted user and assistant messages.
- FastAPI chat microservice using LangChain and Groq
- Single-model geometry microservice using Chroma retrieval, local embeddings, and Pydantic output validation
- Python Generator microservice mapping validated plans to the current Nucleation Shape API
- Express Multer upload endpoint with signed Cloudinary upload and generation-job artifact persistence
- Hierarchical MS1 → MS2 → MS3 generation handoff.
- Structured JSON responses from the LLM, including conversational content, intent, clarification state, design context, and a blueprint field.
- Request-scoped conversation context reconstructed from persisted messages.
- Express-owned persistence for assistant messages and structured LLM output.
- Initial specification data model and save/retrieve API groundwork.
- Mongoose post middleware to remove a project's chat messages when that project is soft-deleted.

### In progress / planned
- Complete Specifications section and its frontend editing experience.
- Blueprint approval and handoff into the generation workflow.
- Geometry microservice for component placement and primitive planning.
- Builder/generator service for creating Minecraft schematic files.
- Cloud artifact storage and download flow.
- Self-evaluation and correction loops for generated designs.
- Retrieval-augmented generation (RAG) using existing Minecraft designs and references.
- Production hardening, internal-service authentication, automated tests, and deployment configuration.

The repository contains early scaffolding and models for parts of the future generation pipeline. Their presence does not mean the full pipeline is operational yet.

## Architecture

BTB uses a **hierarchical microservices architecture**. The React client communicates with the Express application server. Express owns user-facing APIs, authentication, authorization, and database persistence. It delegates AI-specific work to Python services over HTTP/JSON.

```text
                         React Client
                              |
                              | HTTP / JSON
                              v
                     Express Application
                      /       |        \
                     /        |         \
                MongoDB   MS1 Chat Service
                           FastAPI + LangChain
                              |
                              v
                         MS2 Geometry Service
                         FastAPI + Chroma + Groq
                              |
                              v
                         MS3 Python Generator
                         FastAPI + Nucleation
                              |
                              v
                    Express Multer → Cloudinary
```

### Service responsibilities

| Component | Technology | Responsibility | Status |
|---|---|---|---|
| Client | React, Vite, Tailwind CSS | User interface and client-side state | Implemented |
| Application server | Node.js, Express | Authentication, API orchestration, authorization, persistence | Implemented |
| Database | MongoDB, Mongoose | Users, projects, messages, specifications, generation jobs | Core models and persistence implemented |
| Chat service | Python, FastAPI, LangChain | Build conversation context, invoke the LLM, return structured output | Initial workflow implemented |
| LLM provider | Groq | Low-latency inference for the chat assistant | Integrated |
| Geometry service | Python, FastAPI, LangChain, Chroma | Assign Nucleation primitives and spatially place components | Implemented |
| Python Generator | Python, FastAPI, Nucleation | Generate and export `.schem` artifacts from the MS2 plan | Implemented |
| Artifact storage | Express, Multer, Cloudinary | Validate, upload, and persist schematic artifact references | Implemented |

### Message lifecycle

The current chat request follows this flow:

1. The client sends a message to the Express chat API.
2. Express authenticates the user, validates the project, and persists the user message.
3. Express calls the FastAPI Chat Service with the project ID and persisted message ID.
4. FastAPI fetches the conversation history from an internal Express endpoint.
5. FastAPI reconstructs request-scoped context using only messages preceding the current user message.
6. LangChain invokes the Groq model and parses its structured JSON response.
7. FastAPI sends the assistant content and structured LLM response to Express for persistence.
8. Express stores the assistant message in MongoDB and returns the persisted user and assistant messages to the client.

Express remains the source of truth for application data. The chat microservice does not connect directly to MongoDB.

## Architectural decisions

The evolving architectural rationale is documented in [docs/Decisions.md](docs/Decisions.md). The major decisions so far are:

1. **Hierarchical microservices:** downstream services are orchestrated through the application flow rather than exposed as unrelated client-facing services.
2. **Technology separation:** Express handles the main application API; FastAPI provides a Python environment suited to LangChain and AI workloads.
3. **Geometry planning:** MS2 retrieves Nucleation API documentation from Chroma and uses one LLM to produce a Pydantic-validated spatial plan.
4. **Persistence ownership:** Express owns database persistence and Cloudinary credentials. MS3 sends the generated schematic to Express through a Multer endpoint; Express returns the Cloudinary reference.
5. **Component-based generation:** a high-level blueprint is intended to be decomposed into components before geometry planning and block generation.
6. **Schema design:** MongoDB schemas are designed around project, conversation, specification, and generation-job relationships.
7. **Request-scoped memory:** conversation context is rebuilt per request from the selected project's persisted messages to avoid sharing mutable global memory between users or projects.
8. **Separate API surfaces:** client-facing endpoints and internal microservice endpoints have distinct routes and responsibilities.
9. **Explicit message lifecycle:** Express persists both user and assistant messages; the chat service retrieves context and delegates assistant-message persistence back to Express.
10. **Model-level cleanup:** Mongoose post middleware handles dependent message cleanup when a project is soft-deleted.

These decisions describe the intended architecture and current implementation boundaries. See the decision log for context and trade-offs.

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

**Backend**
- Node.js
- Express 5
- MongoDB
- Mongoose
- Passport Local
- Express Session
- Axios

**AI microservice**
- Python
- FastAPI
- LangChain
- LangChain Groq integration
- Groq API
- JsonOutputParser

## Repository structure

```text
.
├── client/                     # React + Vite frontend
├── server/                     # Express application server
│   └── src/
│       ├── config/             # Database configuration
│       ├── models/             # Mongoose models
│       └── routes/             # Public and internal API routes
├── microservices/
│   ├── chat-service/           # MS1: FastAPI + LangChain + Groq
│   ├── geometry-service/       # MS2: Chroma-grounded spatial planner
│   └── python-generator/       # MS3: Nucleation schematic generator
├── docs/
│   ├── Decisions.md            # Architecture decision log
│   ├── API_CONTRACTS.md        # API contract documentation
│   └── HLD/                    # High-level design material
├── architecture-2026-12-06.json
└── MIGRATION.md
```

## Getting started

### Prerequisites

- Node.js and npm
- Python 3.12+ for the current Nucleation wheel
- MongoDB, local or hosted
- A Groq API key

### 1. Clone the repository

```bash
git clone https://github.com/Mayhaul/Block-the-Builder-2.0.git
cd Block-the-Builder-2.0
```

### 2. Configure the Express server

Install dependencies:

```bash
cd server
npm install
```

Create a `.env` file in `server/` and configure the variables used by the server:

```env
MONGO_URI=your_mongodb_connection_string
SESSION_SECRET=replace_with_a_long_random_secret
CHAT_SERVICE_URL=http://localhost:8001
INTERNAL_SERVICE_KEY=the_same_long_random_secret_used_by_all_microservices
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

The database configuration reads the MongoDB connection string from the server environment. Keep real credentials out of version control.

Start the server using the repository's configured entry point:

```bash
node src/server.js
```

The Express server listens on port `8080`. The Cloudinary values and `INTERNAL_SERVICE_KEY` are server-only secrets.

### 3. Configure the chat microservice

In a separate terminal:

```bash
cd microservices/chat-service
python -m venv .venv
```

Activate the virtual environment:

```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file in `microservices/chat-service/`:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b

EXPRESS_MESSAGES_API_ENDPOINT=http://localhost:8080/internal/ms1/conversations
EXPRESS_SAVE_MESSAGE_ENDPOINT=http://localhost:8080/internal/ms1/messages
```

Run FastAPI:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8001
```

The chat service exposes a health endpoint at `GET http://localhost:8001/health`.

### 4. Configure and run the frontend

In another terminal:

```bash
cd client
npm install
```

Create `client/.env` using `client/.env.example` as a reference:

```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_USE_MOCK_DATA=false
VITE_JOB_POLL_INTERVAL_MS=3000
```

Start the Vite development server:

```bash
npm run dev
```

Open the local URL printed by Vite.

> Start MongoDB, Express, and the chat service before using AI chat. The frontend is configured to call Express, not the Python microservice directly.

## API overview

The main application API is mounted under `/api`.

| Area | Example route | Purpose |
|---|---|---|
| Authentication | `/api/auth` | Registration, login, logout, and session-related actions |
| Projects | `/api/projects` | Create, list, retrieve, and soft-delete projects |
| Conversations | `/api/chat/conversations` | Retrieve project conversations and messages |
| Chat | `POST /api/chat/messages` | Persist a user message and request an AI response |
| Specifications | `PUT /api/chat/conversations/:projectId/specification` | Save a project's editable specification |
| Generation jobs | `/api/generation/jobs` | Generation-job API surface |
| Gallery | `/api/gallery` | Gallery API surface |

Internal endpoints used by the Chat Service are mounted under `/internal/ms1`:

- `GET /internal/ms1/conversations/:projectId`
- `POST /internal/ms1/messages`

**Security note:** the internal microservice routes currently do not enforce service-to-service authentication. They are development-stage endpoints and must be protected before exposing the application to production traffic.

## LLM response shape

The chat prompt asks the model to return a JSON object with the following top-level fields:

```json
{
  "content": "User-facing assistant response",
  "responseType": "conversation",
  "intent": "Understand the user's design goal",
  "requiresClarification": false,
  "clarifyingQuestions": [],
  "designContext": {
    "designSummary": "Current understanding of the structure",
    "confirmedRequirements": [],
    "suggestedRequirements": [],
    "constraints": [],
    "missingInformation": []
  },
  "blueprint": null
}
```

The assistant's `content` is stored as the message body. The complete structured response is stored alongside it in the message document's `llmResponse` field.

## Development notes

- The project is under active development. API contracts and service boundaries may evolve.
- The chat and generation flows are separate: chat persists user/assistant messages and specifications; approving generation starts the MS1 → MS2 → MS3 pipeline.
- RAG-related dependencies are present, but retrieval is not yet wired into the chat workflow.
- Do not commit `.env` files, API keys, session secrets, or database credentials.
- The server package currently does not define an automated test suite. The full external-service pipeline still needs local end-to-end verification with credentials configured.

## Documentation

- [Architecture decisions](docs/Decisions.md)
- [API contracts](docs/API_CONTRACTS.md)
- [Migration notes](MIGRATION.md)
- [High-level design documents](docs/HLD/)

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
