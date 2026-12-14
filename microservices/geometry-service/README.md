# BTB Geometry Service

A single-model spatial planner. It retrieves relevant Nucleation primitive
documentation from a local Chroma vector store, then asks one Groq chat model
to assign primitives and place the supplied components.

There is no evaluation model, approval loop, scoring step, or retry loop.

## Flow

1. Read `microservices/python-generator/nucleation.md`.
2. Split the Markdown documentation and embed the chunks locally using
   `sentence-transformers/all-MiniLM-L6-v2`.
3. Store the embeddings in the persistent Chroma collection `nucleation_tools`.
4. For each planning request, retrieve the most relevant primitive docs.
5. Send the request and retrieved docs to one Groq model.
6. Parse and validate the response with `PydanticOutputParser` and the
   `SpatialPlan` Pydantic schema.

The vector database is created in `geometry-service/chroma_db` and is ignored
by Git. The source knowledge file is shared with the Python Generator service,
so there is only one copy to maintain.

## Setup

Run these commands from this directory:

```powershell
python -m venv venv
.env\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `GROQ_API_KEY` in `.env`. The default chat model is
`openai/gpt-oss-20b`, matching the Chat Service default. The embedding model
runs locally and does not require an embedding API key.

## Run

```powershell
uvicorn main:app --reload --port 8002
```

On first startup, the service downloads the local embedding model and ingests
the Nucleation Markdown file. Later startups reuse the persisted collection.

To rebuild the vector store after changing `nucleation.md`, run:

```powershell
python -c "from app.vectorstore.store import ingest_nucleation_tools; print(ingest_nucleation_tools(force_rebuild=True))"
```

## Endpoint

`POST /ms2/plan`

The request contract matches the payload sent by MS1. The shared primitive knowledge source now documents the verified Nucleation Python binding constructors used by MS3.
to the Geometry Service. The response contains `success`, `project_id`,
and a validated `plan` object.

Interactive API documentation is available at `/docs`.
