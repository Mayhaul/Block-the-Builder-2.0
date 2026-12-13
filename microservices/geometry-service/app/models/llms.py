import os
from pathlib import Path
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_mistralai import ChatMistralAI

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

GROQ_MODEL_NAME = os.getenv(
    "GEOMETRY_GROQ_MODEL",
    os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
)
if not os.getenv("GROQ_API_KEY"):
    raise RuntimeError("GROQ_API_KEY is required by geometry-service for spatial planning.")

GROQ_TIMEOUT_SECONDS = float(os.getenv("GEOMETRY_GROQ_TIMEOUT_SECONDS", "45"))
GROQ_MAX_RETRIES = int(os.getenv("GEOMETRY_GROQ_MAX_RETRIES", "1"))
MISTRAL_TIMEOUT_SECONDS = float(os.getenv("GEOMETRY_MISTRAL_TIMEOUT_SECONDS", "60"))
MISTRAL_MAX_RETRIES = int(os.getenv("GEOMETRY_MISTRAL_MAX_RETRIES", "2"))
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

# Primitive mapping is isolated on Mistral so its requests do not consume Groq TPM.
MISTRAL_API_KEY = os.getenv("MISTRAL_API_KEY")
if not MISTRAL_API_KEY:
    raise RuntimeError(
        "MISTRAL_API_KEY is required because GEOMETRY_MAPPER_PROVIDER defaults to mistral."
    )

primitive_mapper_llm = ChatMistralAI(
    model=os.getenv("GEOMETRY_MAPPER_MODEL", "mistral-small-latest"),
    api_key=MISTRAL_API_KEY,
    temperature=0,
    max_tokens=int(os.getenv("GEOMETRY_MAPPER_MAX_TOKENS", "4096")),
    timeout=MISTRAL_TIMEOUT_SECONDS,
    max_retries=MISTRAL_MAX_RETRIES,
)
