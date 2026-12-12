import json
import logging
import os
from pathlib import Path
from threading import Lock

from langchain_chroma import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.documents import Document

logger = logging.getLogger(__name__)
KB_PATH = Path(__file__).resolve().with_name("nucleation_primitives_vector_kb.jsonl")
PERSIST_DIRECTORY = Path(os.getenv(
    "GEOMETRY_VECTORSTORE_DIR",
    str(Path(__file__).resolve().parents[2] / "data" / "chroma")
))
COLLECTION_NAME = os.getenv("GEOMETRY_VECTORSTORE_COLLECTION", "nucleation-primitives")
EMBEDDING_MODEL = os.getenv("GEOMETRY_EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")

_vector_store: Chroma | None = None
_lock = Lock()


def _load_documents() -> list[Document]:
    if not KB_PATH.exists():
        raise FileNotFoundError(f"Nucleation knowledge base not found: {KB_PATH}")

    documents: list[Document] = []
    with KB_PATH.open("r", encoding="utf-8") as file:
        for line_number, line in enumerate(file, start=1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"Invalid JSONL at line {line_number}: {error}") from error

            text = record.get("text") or record.get("content")
            if not isinstance(text, str) or not text.strip():
                continue

            metadata = {
                "record_id": str(record.get("id", f"record-{line_number}")),
                "record_type": str(record.get("record_type", "unknown")),
                "title": str(record.get("title", "")),
                "category": str(record.get("category") or ""),
                "api": str(record.get("api") or ""),
                "search_tags": ", ".join(record.get("search_tags", [])),
            }
            searchable_text = "\n".join([
                metadata["title"], metadata["category"], metadata["api"],
                metadata["search_tags"], text
            ])
            documents.append(Document(page_content=searchable_text, metadata=metadata))

    if not documents:
        raise ValueError("The Nucleation JSONL knowledge base contains no usable records.")
    return documents


def get_vector_store() -> Chroma:
    global _vector_store
    if _vector_store is not None:
        return _vector_store

    with _lock:
        if _vector_store is not None:
            return _vector_store

        embeddings = HuggingFaceEmbeddings(
            model_name=EMBEDDING_MODEL,
            model_kwargs={"device": os.getenv("EMBEDDING_DEVICE", "cpu")},
            encode_kwargs={"normalize_embeddings": True},
        )
        PERSIST_DIRECTORY.mkdir(parents=True, exist_ok=True)
        store = Chroma(
            collection_name=COLLECTION_NAME,
            persist_directory=str(PERSIST_DIRECTORY),
            embedding_function=embeddings,
        )

        # Rebuild only when the collection is empty. The persisted collection is
        # reused on subsequent starts, avoiding repeated embedding work.
        if store._collection.count() == 0:
            documents = _load_documents()
            store.add_documents(
                documents,
                ids=[doc.metadata["record_id"] for doc in documents],
            )
            logger.info("Indexed %s Nucleation KB records.", len(documents))
        _vector_store = store
    return _vector_store


def retrieve_primitives(component: dict, k: int = 5) -> list[dict]:
    """Retrieve grounded Nucleation records for a single planned component."""
    query = " ".join([
        str(component.get("component_name", "")),
        str(component.get("description", "")),
        str(component.get("geometry", "")),
        json.dumps(component.get("dimensions", {}), ensure_ascii=False),
        " ".join(component.get("constraints", []) or []),
        "Minecraft geometry component Nucleation primitive API parameters",
    ]).strip()

    docs = get_vector_store().similarity_search(query, k=max(1, min(k, 10)))
    return [
        {
            "id": doc.metadata.get("record_id"),
            "title": doc.metadata.get("title"),
            "record_type": doc.metadata.get("record_type"),
            "api": doc.metadata.get("api"),
            "category": doc.metadata.get("category"),
            "content": doc.page_content,
        }
        for doc in docs
    ]
