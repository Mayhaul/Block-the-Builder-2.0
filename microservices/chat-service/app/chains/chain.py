# Import the required components from other files. define the needed output parsers.
# structure chains with proper logic of conditionals, parallel chains, runnables, custom runnables etc.
# custom runnables can be used to request express endpoints etc.
from prompts.prompt import prompt
from models.chatbot import model

chain = prompt | model