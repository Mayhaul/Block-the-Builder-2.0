import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_google_genai import ChatGoogleGenerativeAI

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

GROQ_MODEL_NAME = os.getenv(
    "GEOMETRY_GROQ_MODEL",
    os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
)
if not os.getenv("GROQ_API_KEY"):
    raise RuntimeError("GROQ_API_KEY is required by geometry-service for spatial planning.")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise RuntimeError(
        "GEMINI_API_KEY is required by geometry-service for the primitive-mapping stage."
    )

GROQ_TIMEOUT_SECONDS = float(os.getenv("GEOMETRY_GROQ_TIMEOUT_SECONDS", "45"))
GROQ_MAX_RETRIES = int(os.getenv("GEOMETRY_GROQ_MAX_RETRIES", "1"))
GEMINI_TIMEOUT_SECONDS = float(os.getenv("GEOMETRY_GEMINI_TIMEOUT_SECONDS", "60"))
GEMINI_MAX_RETRIES = int(os.getenv("GEOMETRY_GEMINI_MAX_RETRIES", "2"))
REASONING_EFFORT = os.getenv("GEOMETRY_REASONING_EFFORT", "low")


def _groq_model(model: str, max_tokens: int) -> ChatGroq:
    return ChatGroq(
        model=model,
        temperature=0,
        max_tokens=max_tokens,
        timeout=GROQ_TIMEOUT_SECONDS,
        max_retries=GROQ_MAX_RETRIES,
        reasoning_effort=REASONING_EFFORT,
    )


planner_llm = _groq_model(
    os.getenv("GEOMETRY_PLANNER_MODEL", GROQ_MODEL_NAME),
    int(os.getenv("GEOMETRY_PLANNER_MAX_TOKENS", "2048")),
)
evaluator_llm = _groq_model(
    os.getenv("GEOMETRY_EVALUATOR_MODEL", GROQ_MODEL_NAME),
    int(os.getenv("GEOMETRY_EVALUATOR_MAX_TOKENS", "1024")),
)

# Primitive mapping runs on Gemini so it uses a separate provider quota from Groq.
primitive_mapper_llm = ChatGoogleGenerativeAI(
    model=os.getenv("GEOMETRY_MAPPER_MODEL", "gemini-2.5-flash-lite"),
    google_api_key=GEMINI_API_KEY,
    temperature=0,
    max_output_tokens=int(os.getenv("GEOMETRY_MAPPER_MAX_TOKENS", "4096")),
    timeout=GEMINI_TIMEOUT_SECONDS,
    max_retries=GEMINI_MAX_RETRIES,
)
