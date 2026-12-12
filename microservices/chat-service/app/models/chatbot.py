import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_groq import ChatGroq

# Load the chat-service environment file regardless of the process working directory.
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

model = ChatGroq(
    model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
    temperature=0,
    max_tokens=2048,
    model_kwargs={"include_reasoning": False},
)
