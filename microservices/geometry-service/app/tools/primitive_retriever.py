from app.tools.primitive_vector_store import retrieve_primitives as search_primitive_records

MAX_PRIMITIVE_CONTEXT_CHARS = 1400


def retrieve_primitives(component: dict, k: int = 2) -> list[dict]:
    """Retrieve compact, component-specific generator records for LLM grounding."""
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
    compact_matches = []

    for item in matches:
        metadata = item.get("metadata", {})
        # Guide records explain the KB but are not executable generator primitives.
        if metadata.get("record_type") != "generator":
            continue

        content = " ".join(str(item.get("document", "")).split())
        if len(content) > MAX_PRIMITIVE_CONTEXT_CHARS:
            content = content[:MAX_PRIMITIVE_CONTEXT_CHARS].rsplit(" ", 1)[0] + " ..."

        compact_matches.append({
            "id": item["id"],
            "title": metadata.get("title", ""),
            "record_type": metadata.get("record_type", ""),
            "category": metadata.get("category", ""),
            "content": content,
            "distance": item.get("distance"),
        })

    return compact_matches
