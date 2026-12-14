import asyncio
import logging
import json
import os
import tempfile
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = FastAPI(title="BTB Python Generator", version="0.1.0")


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PlannedComponent(StrictModel):
    component_id: str
    component_name: str
    primitive_call: dict[str, Any]
    position: tuple[float, float, float]
    placement_relation: str
    material: str | None = None
    relative_to: str | None = None


class SpatialPlan(StrictModel):
    structure_name: str
    coordinate_system: str
    components: list[PlannedComponent] = Field(min_length=1)
    global_notes: list[str] = Field(default_factory=list)


class GenerationRequest(StrictModel):
    project_id: str
    job_id: str
    structure_name: str
    plan: SpatialPlan
    structure_description: str = ""
    generation_settings: dict[str, Any] = Field(default_factory=dict)
    materials: dict[str, str] = Field(default_factory=dict)
    default_material: str = "minecraft:stone"


class GenerationResponse(BaseModel):
    success: bool
    project_id: str
    job_id: str
    artifact: dict[str, Any]
    generation_status: str = "completed"


def _translated(point, offset):
    return [float(point[i]) + float(offset[i]) for i in range(3)]


def _make_shape(Shape, call: dict, offset):
    primitive = call.get("primitive")
    def p(name):
        return _translated(call[name], offset)
    def f(name):
        return float(call[name])

    if primitive == "sphere":
        return Shape.sphere(*(p("center") if "center" in call else list(offset)), f("radius"))
    if primitive == "cuboid":
        return Shape.cuboid(*[int(round(v)) for v in p("min")], *[int(round(v)) for v in p("max")])
    if primitive == "ellipsoid":
        return Shape.ellipsoid(*[int(round(v)) for v in (p("center") if "center" in call else list(offset))], *[float(v) for v in call["radii"]])
    if primitive == "cylinder":
        return Shape.cylinder(*(p("base_center") if "base_center" in call else list(offset)), *call.get("axis", [0, 1, 0]), f("radius"), f("height"))
    if primitive == "cylinder_between":
        return Shape.cylinder_between(*p("start"), *p("end"), f("radius"))
    if primitive == "cone":
        base = p("base_center") if "base_center" in call else list(offset)
        apex = call.get("apex")
        direction = [float(apex[i]) - float(call.get("base_center", [0, 0, 0])[i]) for i in range(3)] if apex else [0, 1, 0]
        return Shape.cone(*base, *direction, f("base_radius"), f("height"))
    if primitive == "pyramid":
        base = p("base_center") if "base_center" in call else list(offset)
        points = call["base_points"]
        xs, zs = [v[0] for v in points], [v[1] for v in points]
        return Shape.pyramid(*base, (max(xs)-min(xs))/2, (max(zs)-min(zs))/2, f("height"), 0, 1, 0)
    if primitive == "polygon_prism":
        import json
        points = [[float(v[0]) + float(offset[0]), float(v[1]) + float(offset[2])] for v in call["points"]]
        return Shape.polygon_prism(json.dumps(points), int(round(offset[1])), int(round(offset[1] + f("height"))))
    if primitive == "torus":
        return Shape.torus(*(p("center") if "center" in call else list(offset)), f("ring_radius"), f("tube_radius"), *call.get("axis", [0, 1, 0]))
    if primitive == "line":
        return Shape.line(*p("start"), *p("end"), f("thickness"))
    if primitive == "bezier":
        import json
        points = [_translated(v, offset) for v in call["points"]]
        flattened = [coordinate for point in points for coordinate in point]
        return Shape.bezier(flattened, f("thickness"), int(call.get("resolution", 32)))
    if primitive == "tube_along":
        from nucleation import Curve3D
        points = [_translated(v, offset) for v in call["points"]]
        flattened = [coordinate for point in points for coordinate in point]
        curve = Curve3D.from_points(flattened, False)
        return Shape.tube_along(curve, f("radius"))
    if primitive == "disk":
        return Shape.disk(*(p("center") if "center" in call else list(offset)), f("radius"), *call.get("normal", [0, 1, 0]), f("thickness"))
    if primitive == "plane":
        import numpy as np
        point, normal = p("point"), np.array(call["normal"], dtype=float)
        u = np.array([1, 0, 0] if abs(float(normal[0])) < 0.9 else [0, 0, 1], dtype=float)
        u = u - np.dot(u, normal) / max(np.dot(normal, normal), 1e-9) * normal
        u = u / max(np.linalg.norm(u), 1e-9)
        v = np.cross(normal, u); v = v / max(np.linalg.norm(v), 1e-9)
        return Shape.plane(*point, *u.tolist(), *v.tolist(), f("u_extent"), f("v_extent"), f("thickness"))
    if primitive == "triangle":
        pts = [_translated(v, offset) for v in call["points"]]
        return Shape.triangle(*pts[0], *pts[1], *pts[2], f("thickness"))
    raise ValueError(f"Unsupported Nucleation primitive: {primitive}")


def generate_schematic(request: GenerationRequest, output_path: Path):
    from nucleation import Brush, BuildingTool, Schematic, Shape
    schematic = Schematic.create(request.structure_name)
    for component in request.plan.components:
        call = component.primitive_call
        material = component.material or request.materials.get(component.component_id) or request.default_material
        material = str(material).strip().lower().replace(" ", "_")
        if ":" not in material:
            material = f"minecraft:{material}"
        shape = _make_shape(Shape, call, component.position)
        BuildingTool.fill(schematic, shape, Brush.solid(material))
    schematic.save_to_file(str(output_path))
    if schematic.block_count() <= 0:
        raise ValueError("Nucleation generated an empty schematic.")
    return schematic


@app.get("/health")
async def health():
    return {"success": True, "service": "python-generator", "status": "healthy"}


@app.post("/ms3/generate", response_model=GenerationResponse)
async def generate(request: GenerationRequest, x_internal_service_key: str | None = Header(default=None)):
    import hmac
    expected_key = os.getenv("INTERNAL_SERVICE_KEY", "")
    if not expected_key or not x_internal_service_key or not hmac.compare_digest(expected_key, x_internal_service_key):
        raise HTTPException(status_code=401, detail="Unauthorized internal service request.")
    upload_url = os.getenv("EXPRESS_UPLOAD_URL", "http://localhost:8080/internal/uploads/schematic")
    service_key = os.getenv("INTERNAL_SERVICE_KEY")
    if not service_key:
        raise HTTPException(status_code=503, detail="INTERNAL_SERVICE_KEY is not configured.")
    try:
        with tempfile.TemporaryDirectory(prefix="btb-ms3-") as directory:
            output_path = Path(directory) / f"{request.job_id}.schem"
            await asyncio.to_thread(generate_schematic, request, output_path)
            async with httpx.AsyncClient(timeout=120.0) as client:
                with output_path.open("rb") as file:
                    response = await client.post(
                        upload_url,
                        data={
                            "projectId": request.project_id,
                            "jobId": request.job_id,
                            "metadata": json.dumps({
                                "structureName": request.structure_name,
                                "structureDescription": request.structure_description,
                                "generationSettings": request.generation_settings,
                            }),
                        },
                        files={"file": (output_path.name, file, "application/octet-stream")},
                        headers={"x-internal-service-key": service_key},
                    )
                response.raise_for_status()
                payload = response.json()
            if not payload.get("success") or not isinstance(payload.get("artifact"), dict):
                raise ValueError("Express returned an invalid artifact upload response.")
            return GenerationResponse(success=True, project_id=request.project_id, job_id=request.job_id, artifact=payload["artifact"], generation_status="completed")
    except httpx.HTTPStatusError as error:
        logger.exception("Express upload failed for job %s", request.job_id)
        raise HTTPException(status_code=502, detail="Express could not store the generated schematic.") from error
    except httpx.RequestError as error:
        logger.exception("Could not reach Express upload endpoint for job %s", request.job_id)
        raise HTTPException(status_code=502, detail="Could not reach Express upload endpoint.") from error
    except Exception as error:
        logger.exception("Schematic generation failed for job %s", request.job_id)
        raise HTTPException(status_code=500, detail=str(error)) from error
