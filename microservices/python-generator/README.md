# BTB Python Generator (MS3)

MS3 receives the validated spatial plan from MS1, maps each supported primitive to the current Nucleation Python `Shape` API, fills one `Schematic`, and sends the resulting `.schem` file to Express.

## Requirements

Use Python 3.12 or newer and install:

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `EXPRESS_UPLOAD_URL` and the same `INTERNAL_SERVICE_KEY` configured in Express and MS1.

## Run

```powershell
uvicorn main:app --reload --port 8003
```

## API

- `GET /health`
- `POST /ms3/generate` (internal, requires `x-internal-service-key`)

The request includes `project_id`, `job_id`, `structure_name`, the MS2 `plan`, and material settings. MS3 applies each component's global translation once, creates the schematic, and uploads it to Express as multipart form data. Express validates the `.schem` file, uploads it to Cloudinary, persists the artifact metadata on the generation job, and returns the reference.

Cloudinary credentials remain exclusively in Express. MS3 only receives the resulting artifact reference.

## Primitive mapping

See `nucleation.md` for the verified signatures. This service deliberately uses `Shape`, `Brush`, `BuildingTool`, `Curve3D`, and `Schematic` rather than generated Python source or `exec()`.
