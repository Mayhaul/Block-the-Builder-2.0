import json
import os
from pathlib import Path
from functools import lru_cache

import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

BASE_DIR = Path(__file__).resolve().parents[2]
KB_PATH = BASE_DIR / "app" / "tools" / "nucleation_primitives_vector_kb.jsonl"
DB_PATH = Path(os.getenv(
    "GEOMETRY_VECTOR_DB_PATH",
    os.getenv("GEOMETRY_VECTORSTORE_DIR", str(BASE_DIR / "data" / "chroma")),
))
COLLECTION_NAME = os.getenv("GEOMETRY_VECTORSTORE_COLLECTION", "nucleation-primitives")


def _load_records():
    if not KB_PATH.exists():
        raise FileNotFoundError(f"Primitive KB missing: {KB_PATH}")
    records = []
    with KB_PATH.open(encoding="utf-8") as source:
        for line_number, line in enumerate(source, 1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"Invalid JSONL at line {line_number}") from error
            if not record.get("id") or not record.get("text"):
                raise ValueError(f"Record at line {line_number} requires id and text")
            records.append(record)
    if not records:
        raise ValueError("Nucleation primitive JSONL contains no records.")
    return records


@lru_cache(maxsize=1)
def get_collection():
    records = _load_records()
    DB_PATH.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(DB_PATH))
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=DefaultEmbeddingFunction(),
        metadata={"hnsw:space": "cosine"},
    )
    # Upsert makes startup repeatable and refreshes changed source records.
    collection.upsert(
        ids=[record["id"] for record in records],
        documents=[
            f"{record.get('title', '')}\n"
            f"Type: {record.get('record_type', '')}\n"
            f"Category: {record.get('category') or ''}\n"
            f"Tags: {', '.join(record.get('search_tags') or [])}\n"
            f"{record['text']}"
            for record in records
        ],
        metadatas=[{
            "record_type": str(record.get("record_type") or ""),
            "title": str(record.get("title") or ""),
            "category": str(record.get("category") or ""),
        } for record in records],
    )
    return collection


def retrieve_primitives(component: dict, k: int = 5):
    query = (
        f"Component: {component.get('component_name', component.get('name', ''))}. "
        f"Aliases: {', '.join(component.get('aliases', []))}. "
        f"Geometry: {component.get('geometry', '')}. "
        f"Description: {component.get('description', '')}. "
        f"Dimensions: {json.dumps(component.get('dimensions', {}))}. "
        f"Anchors: {json.dumps(component.get('anchors', {}))}. "
        f"Constraints: {json.dumps(component.get('constraints', []))}. "
        "Find Nucleation primitives, exact API signatures, required parameters, "
        "composition operations and placement guidance for this component."
    )
    collection = get_collection()
    result = collection.query(
        query_texts=[query],
        n_results=min(max(1, k), collection.count()),
        include=["documents", "metadatas", "distances"],
    )
    return [{
        "id": record_id,
        "document": result["documents"][0][index],
        "metadata": result["metadatas"][0][index],
        "distance": result["distances"][0][index],
    } for index, record_id in enumerate(result["ids"][0])]
