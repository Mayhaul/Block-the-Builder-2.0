from langchain_core.output_parsers import JsonOutputParser
from app.prompts.prompt import prompt
from app.models.chatbot import model

# The model returns the structured JSON requested by the prompt.
# JsonOutputParser converts the model's JSON text into a Python dictionary.
output_parser = JsonOutputParser()

chain = prompt | model | output_parser
