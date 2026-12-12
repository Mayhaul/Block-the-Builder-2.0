import os
from pathlib import Path
from dotenv import load_dotenv
from langchain_groq import ChatGroq

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
MODEL_NAME = os.getenv("GEOMETRY_GROQ_MODEL", os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"))
if not os.getenv("GROQ_API_KEY"):
    raise RuntimeError("GROQ_API_KEY is required by geometry-service.")

planner_llm = ChatGroq(
    model=os.getenv("GEOMETRY_PLANNER_MODEL", MODEL_NAME),
    temperature=0,
    max_tokens=6000,
    model_kwargs={"include_reasoning": False},
)
evaluator_llm = ChatGroq(
    model=os.getenv("GEOMETRY_EVALUATOR_MODEL", MODEL_NAME),
    temperature=0,
    max_tokens=3000,
    model_kwargs={"include_reasoning": False},
)
