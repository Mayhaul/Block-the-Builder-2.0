import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import MarkdownTextSplitter


SERVICE_ROOT = Path(__file__).resolve().parents[2]
MICROSERVICES_ROOT = SERVICE_ROOT.parent
KNOWLEDGE_FILE = MICROSERVICES_ROOT / "python-generator" / "nucleation.md"
CHROMA_PATH = SERVICE_ROOT / "chroma_db"

load_dotenv(SERVICE_ROOT / ".env")


def get_embeddings():
    return HuggingFaceEmbeddings(
        model_name=os.getenv(
            "EMBEDDING_MODEL",
            "sentence-transformers/all-MiniLM-L6-v2",
        ),
        model_kwargs={"device": "cpu"},
        encode_kwargs={"normalize_embeddings": True},
    )


def get_vector_store():
    return Chroma(
        collection_name=os.getenv("CHROMA_COLLECTION", "nucleation_tools"),
        embedding_function=get_embeddings(),
        persist_directory=str(CHROMA_PATH),
    )


def ingest_nucleation_tools(force_rebuild: bool = False) -> int:
    if not KNOWLEDGE_FILE.exists():
        raise FileNotFoundError(f"Nucleation knowledge file not found: {KNOWLEDGE_FILE}")

    vector_store = get_vector_store()
    collection = vector_store._collection

    if force_rebuild and collection.count():
        collection.delete(where={"source": str(KNOWLEDGE_FILE)})

    if collection.count():
        return collection.count()

    markdown = KNOWLEDGE_FILE.read_text(encoding="utf-8")
    splitter = MarkdownTextSplitter(chunk_size=1000, chunk_overlap=150)
    documents = splitter.create_documents(
        [markdown],
        metadatas=[{"source": str(KNOWLEDGE_FILE), "topic": "Nucleation generator tools"}],
    )

    vector_store.add_documents(documents)
    return collection.count()


def get_relevant_tools(query: str, k: int = 6) -> list[str]:
    vector_store = get_vector_store()
    documents = vector_store.similarity_search(query, k=k)
    return [document.page_content for document in documents]
