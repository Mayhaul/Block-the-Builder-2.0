from pathlib import Path
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

model = ChatGoogleGenerativeAI(
    model="gemini-flash-latest"
)