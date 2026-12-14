# Generation Pipeline

## Request flow

The browser calls the existing authenticated Express endpoint: POST /api/generation/jobs with a projectId.

Express loads the saved specification and latest assistant blueprint, creates a generation job, and calls the services in order:

    React
      -> Express: POST /api/generation/jobs
        -> MS1 Chat Service: POST /ms1/generate
          -> MS2 Geometry Service: POST /ms2/plan
          <- validated spatial plan
          -> MS3 Python Generator: POST /ms3/generate
            -> Express: POST /internal/uploads/schematic (multipart)
              -> Multer memory storage
              -> Cloudinary signed raw upload
              -> GenerationJob.artifact persistence
            <- Cloudinary artifact reference
          <- artifact reference
        <- plan + artifact reference
      <- completed generation job

The normal chat endpoint and its conversation/specification persistence remain unchanged apart from the internal authentication header. The generation endpoint waits for the full hierarchy to finish and returns the completed job.

## Responsibilities

- Express: authentication, authorization, MongoDB, generation jobs, Multer, Cloudinary credentials, artifact persistence.
- MS1: receives the approved generation request, converts the existing blueprint/specification into component inputs, calls MS2, forwards the plan to MS3, and returns the artifact reference.
- MS2: retrieves the Nucleation API reference from Chroma, uses one Groq model, and validates the spatial plan with Pydantic/LangChain. There is no evaluator or retry loop.
- MS3: validates the incoming plan, translates local component coordinates by each component's global position exactly once, calls Nucleation Shape constructors, fills and saves a .schem, then uploads it to Express.

## Internal endpoints

| Service | Endpoint | Authentication |
|---|---|---|
| Express | POST /api/generation/jobs | Existing user session |
| Express | POST /internal/uploads/schematic | x-internal-service-key |
| Express | GET /internal/ms1/conversations/:projectId | x-internal-service-key |
| Express | POST /internal/ms1/messages | x-internal-service-key |
| Express | POST /internal/ms1/specifications | x-internal-service-key |
| MS1 | POST /ms1/generate | x-internal-service-key |
| MS2 | POST /ms2/plan | x-internal-service-key |
| MS3 | POST /ms3/generate | x-internal-service-key |

Health endpoints are intentionally unauthenticated.

## Environment configuration

Configure the following files. Never commit the actual .env files.

### server/.env

- MONGO_URI
- SESSION_SECRET
- CHAT_SERVICE_URL=http://localhost:8001
- INTERNAL_SERVICE_KEY
- CLOUDINARY_CLOUD_NAME
- CLOUDINARY_API_KEY
- CLOUDINARY_API_SECRET

### microservices/chat-service/.env

- GROQ_API_KEY
- GROQ_MODEL
- EXPRESS_MESSAGES_API_ENDPOINT=http://localhost:8080/internal/ms1/conversations
- EXPRESS_SAVE_MESSAGE_ENDPOINT=http://localhost:8080/internal/ms1/messages
- EXPRESS_SAVE_SPECIFICATION_ENDPOINT=http://localhost:8080/internal/ms1/specifications
- GEOMETRY_SERVICE_URL=http://localhost:8002
- PYTHON_GENERATOR_URL=http://localhost:8003
- INTERNAL_SERVICE_KEY

### microservices/geometry-service/.env

- GROQ_API_KEY
- GROQ_MODEL
- EMBEDDING_MODEL
- CHROMA_COLLECTION
- INTERNAL_SERVICE_KEY

### microservices/python-generator/.env

- EXPRESS_UPLOAD_URL=http://localhost:8080/internal/uploads/schematic
- INTERNAL_SERVICE_KEY

Use the exact same internal key value in Express and all three Python services. Cloudinary credentials belong only in Express.

## Local setup

Use Python 3.12+ for the current published Nucleation wheel.

1. Install Express dependencies from server/ with npm install, configure server/.env, then run node src/server.js.
2. In microservices/chat-service/, create and activate a virtual environment, install requirements.txt, configure .env, then run uvicorn main:app --reload --port 8001.
3. In microservices/geometry-service/, create and activate a virtual environment, install requirements.txt, configure .env, then run uvicorn main:app --reload --port 8002.
4. In microservices/python-generator/, create and activate a virtual environment, install requirements.txt, configure .env, then run uvicorn main:app --reload --port 8003.
5. Run the React client using its existing Vite scripts.

MS2 ingests microservices/python-generator/nucleation.md into its local Chroma collection on startup. The first run downloads the configured local embedding model.

## Artifact contract

MS3 returns an artifact object containing publicId, secureUrl, filename, fileType, fileSize, and format. Express persists this object under GenerationJob.artifact. The existing client download UI consumes artifact.secureUrl through the normalized fileUrl property.

## Runtime verification still required

This repository update was made through GitHub file operations. It has not been executed in a local environment. Before treating the pipeline as operational, run each service, verify the health endpoints, test each primitive against the installed Nucleation wheel, and execute one authenticated end-to-end generation with valid Groq, MongoDB, and Cloudinary credentials. In particular, test the Cloudinary signed raw-upload request and the generated .schem download.
