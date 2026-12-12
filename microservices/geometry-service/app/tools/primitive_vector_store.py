import json
import os
from pathlib import Path
from functools import lru_cache
import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

BASE_DIR = Path(__file__).resolve().parents[2]
KB_PATH = BASE_DIR / "app" / "tools" / "nucleation_primitives_vector_kb.jsonl"
DB_PATH = Path(os.getenv("GEOMETRY_VECTOR_DB_PATH", str(BASE_DIR / "vector_db")))
COLLECTION_NAME = "nucleation_primitives_v1"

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
    return records

@lru_cache(maxsize=1)
def get_collection():
    records = _load_records()
    client = chromadb.PersistentClient(path=str(DB_PATH))
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=DefaultEmbeddingFunction(),
        metadata={"hnsw:space": "cosine"},
    )
    collection.upsert(
        ids=[r["id"] for r in records],
        documents=[
            f"{r.get('title', '')}\\nType: {r.get('record_type', '')}\\n"
            f"Category: {r.get('category') or ''}\\n"
            f"Tags: {', '.join(r.get('search_tags') or [])}\\n{r['text']}"
            for r in records
        ],
        metadatas=[{
            "record_type": str(r.get("record_type") or ""),
            "title": str(r.get("title") or ""),
            "category": str(r.get("category") or ""),
        } for r in records],
    )
    return collection

def retrieve_primitives(component: dict, k: int = 5):
    query = (
        f"Component: {component.get('name', '')}. "
        f"Description: {component.get('description', '')}. "
        f"Dimensions: {json.dumps(component.get('dimensions', {}))}. "
        f"Anchors: {json.dumps(component.get('anchors', {}))}. "
        f"Constraints: {json.dumps(component.get('constraints', []))}. "
        "Find Nucleation primitives, signatures, required parameters, composition "
        "operations and placement guidance."
    )
    collection = get_collection()
    result = collection.query(
        query_texts=[query], n_results=min(k, collection.count()),
        include=["documents", "metadatas", "distances"],
    )
    return [{
        "id": record_id,
        "document": result["documents"][0][i],
        "metadata": result["metadatas"][0][i],
        "distance": result["distances"][0][i],
    } for i, record_id in enumerate(result["ids"][0])]
