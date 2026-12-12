from app.tools.primitive_vector_store import retrieve_primitives as search_primitive_records


def retrieve_primitives(component: dict, k: int = 5) -> list[dict]:
    """Query the persistent Chroma collection populated from the repository JSONL KB."""
    normalized_component = {
        "name": component.get("component_name") or component.get("name", ""),
        "aliases": component.get("aliases", []),
        "description": " ".join([
            str(component.get("description", "")),
            str(component.get("geometry", "")),
        ]),
        "dimensions": component.get("dimensions", {}),
        "anchors": component.get("anchors", {}),
        "constraints": component.get("constraints", []),
    }
    matches = search_primitive_records(normalized_component, k=k)
    return [
        {
            "id": item["id"],
            "title": item["metadata"].get("title", ""),
            "record_type": item["metadata"].get("record_type", ""),
            "category": item["metadata"].get("category", ""),
            "content": item["document"],
            "distance": item.get("distance"),
        }
        for item in matches
    ]
