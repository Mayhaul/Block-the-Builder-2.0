Maintain a consistent format for every architectural decision:
- Decision
- Context / Problem
- Chosen Approach
- Reasoning
- Trade-offs

Decision 1:
{add an image of the HLD here showing the distinction}

We used Hierarchical Microservices Architecture and below is the reason:
let a main server X and 3 microservices a,b,c, b and c cannot be called independently. if a is called then b and c has to be called else none of them will be called. A->B->C.

Descision 2:
We use express for the main server because of its simplicity and vastness while we use fastAPI for microservices because langchain and it would fit in the same environment. express and fastapi can talk with each other through JSON.

Descision 3:
To improve the creativity of the strcutures we have converged to 4 actions till now:
1. chat with the user first so the prompt gets more personalized.
2. add self evaluation loop to keep the edges tight.
3. add vast kinds of generator tools that can help it build more precisely.
4. inspire from already existing designs online using retrieval from web search rather than relying on the LLM only.

Descision 4:
we have only given the DB control to the express app. when the structure is generated we must send it back to the express app rather than directly saving to the cloud/database to avoid accidently making wrong changes in the DB. 
LOOK AT THE LATEST MESSAGES IN GPT THEN REWRITE THIS SHIT AGAIN.