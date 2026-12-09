# define a prompt template with custom output schemas and input variables.
# Later export it and integrate in a chain.
from langchain_core.prompts import PromptTemplate

prompt = PromptTemplate(
    template='''
        use the context and answer the user's query : {context}, {query}
''',
    input_variables=['context', 'query']
)
