import os
from pathlib import Path
from dotenv import load_dotenv
from langchain_groq import ChatGroq

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
MODEL_NAME = os.getenv("GEOMETRY_GROQ_MODEL", os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"))
if not os.getenv("GROQ_API_KEY"):
    raise RuntimeError("GROQ_API_KEY is required by geometry-service.")

GROQ_TIMEOUT_SECONDS = float(os.getenv("GEOMETRY_GROQ_TIMEOUT_SECONDS", "45"))
GROQ_MAX_RETRIES = int(os.getenv("GEOMETRY_GROQ_MAX_RETRIES", "1"))
REASONING_EFFORT = os.getenv("GEOMETRY_REASONING_EFFORT", "low")


def _chat_model(model: str, max_tokens: int) -> ChatGroq:
    return ChatGroq(
        model=model,
        temperature=0,
        max_tokens=max_tokens,
        timeout=GROQ_TIMEOUT_SECONDS,
        max_retries=GROQ_MAX_RETRIES,
        reasoning_effort=REASONING_EFFORT,
    )


planner_llm = _chat_model(
    os.getenv("GEOMETRY_PLANNER_MODEL", MODEL_NAME),
    int(os.getenv("GEOMETRY_PLANNER_MAX_TOKENS", "2048")),
)
evaluator_llm = _chat_model(
    os.getenv("GEOMETRY_EVALUATOR_MODEL", MODEL_NAME),
    int(os.getenv("GEOMETRY_EVALUATOR_MAX_TOKENS", "1024")),
)
primitive_mapper_llm = _chat_model(
    os.getenv("GEOMETRY_MAPPER_MODEL", MODEL_NAME),
    int(os.getenv("GEOMETRY_MAPPER_MAX_TOKENS", "4096")),
)
