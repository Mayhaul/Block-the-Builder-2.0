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

    we had 2 options:

    Option 1:- Express handles the upload.

        Python Generator
            |
            | .schem file
            v
        Express Server
            |
            | Upload
            v
        Cloud Storage
            |
            v
        MongoDB

    Option 2:- Python handles the upload.

        Python Generator
            |
            | Upload .schem
            v
        Cloud Storage
            |
            | File reference + metadata
            v
        Express Server
            |
            | Validate and persist reference
            v
        MongoDB

    if we pick the option 1 then we would be performing unnecassarry operations by sending the .schem file to a express POST API which also would take more time. but we dont want to give db access to any other service other than the express service so option 2 is great.
    Option 2 proposes that we let the python microservice access to the cloud storage and return its reference key back to the express app and express stores that in the database.

    Hence, we pick option 2.
    Express owns persistence metadata; Python owns artifact generation and upload.

    Descision 5:
        When a user tells us to generate some structure.. lets say a casle. now a castle has many attributes like different decoration blocks, diff walls, diff roofs, diff stairs etc. So instead of generating the structure right away we will try to break down a structure into smaller structural components. 

        How would we do that?

        1. LLM 1 (Chat microservice):
            it will chat with the user for a while until the user is convinced that it is now what they desire.
            it will also have in its system prompt to divide the problem into a set of components (the broad terms would be predefined so that we dont later have a problem when actually implementing those structures. we must have those tools).
            then we invoke the next microservice.
        2. LLM 2 (Geometry microservice):
            - it will look at the instructions that the prev ms sent it.
            - it will look at all the different components and decide which component goes where and assigns them a relative coordinate so it combines into one single structure.
            - it then thinks how every component should be made. what primitives/tools should be used to make that smaller component at its defined coordinate.
            Then it invokes the final microservice.
        3. Builder microservice:
            -it simply puts the given blocks inplace of the coords given, ofc according to the primitive thats being called.
            -after building it stored the schem to cloud storage and sends back a ref to its object in cloud to express so it can store it into the database, linked to the user who made it.
        4. Finally you can download it from the client side. (internally hits database and fetches from the ref id and then lets you download).    

    Descision 6:
        Schema designs. add it later.
        tho its inspired from: https://www.mongodb.com/company/blog/mongodb/6-rules-of-thumb-for-mongodb-schema-design

    Descision 7:
        How do we preserve in chat memory for every user and project?
        How do we maintain safe concurrency?    
        imagine 2 people using the app at the same time:
            -if we have declared a global memory list then each request would use that same list. irrespective of who the user is or which project it is.
            -therefore for each request we make a new memory list with the system prompt in it.
            -then from the projectId we fetch all the messages of that conversation.
            -add them in the memory list and then invoke the LLM with that memory list.
            -all the previously created lists for the same project will be deleted as their scope ends.. so this is optimal.

        Descision 8:    
        We make different API endpoints for:
            -Client -to- Server
            -Microservice -to- Server

            Why?
            - Because both of them serve different purposes.
            - One handles stuff with the user and the other handles stuff from the ms.
            - the logic and middlewares will differ because of this.

        Descision 9:
            The entire flow of how messages are managed:

                FRONTEND
                    |
                    | POST /api/chat/messages
                    | { projectId, content }
                    v
                 EXPRESS
                    |
                    | Save user message
                    |
                    | POST /ms1/chat/{projectId}
                    | { projectId, content }
                    v
                 FASTAPI
                    |
                    | 1. Fetch conversation messages
                    |    from Express internal endpoint
                    |
                    | 2. Construct LangChain context
                    |
                    | 3. Invoke LLM
                    |
                    | 4. Receive structured LLMResponse
                    |
                    | POST /internal/ms1/messages
                    | { projectId, llmResponse }
                    v
                 EXPRESS
                    |
                    | 5. Extract assistant message body
                    | 6. Save assistant Message in MongoDB
                    | 7. Return persisted message
                    v
                 FASTAPI
                    |
                    | Return LLMResponse + saved Message
                    v
                 EXPRESS
                    |
                    | Return combined response
                    v
                FRONTEND    

        Descision 10:
            - Use Post middlewares for models so there arent any orphan documents in the database/ cloud when the parent is deleted.

        Descision 11: 
            - Switched from gemini to groq to avoid latency.
            - gemini flash took 2.5 mins to respond while groq takes 5-6 seconds at max.    

        Descision 12:
            - When we say that we will ground the chatbots designs acc to the tools we have.. what i propose is that we store the tool name and information about that tool in a vector store so each time a user enters a prompt it can ask the retriever to get the relevent tools therefore the input tokens will be managed efficiently.    