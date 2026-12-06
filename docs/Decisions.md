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