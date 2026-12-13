import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_groq import ChatGroq


SERVICE_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(SERVICE_ROOT / ".env")

model = ChatGroq(
    model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
    temperature=0,
    max_tokens=8192,
    model_kwargs={"include_reasoning": False},
)
