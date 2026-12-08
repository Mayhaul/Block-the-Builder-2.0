import mongoose from "mongoose";

const stageSchema = new mongoose.Schema(
    {
        status: {
            type: String,
            enum: ["pending", "processing", "completed", "failed"],
            default: "pending"
        },

        startedAt: {
            type: Date,
            default: null
        },

        completedAt: {
            type: Date,
            default: null
        },

        attempts: {
            type: Number,
            default: 0
        }
    },
    {
        _id: false
    }
);

const generationJobSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        conversationId: {
            // Project._id is the conversation ID.
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        specificationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "BuildSpecification",
            required: true
        },

        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            default: null
        },

        workflowId: {
            type: String,
            required: true,
            unique: true
        },

        status: {
            type: String,
            enum: [
                "queued",
                "processing",
                "completed",
                "failed",
                "cancelled"
            ],
            default: "queued"
        },

        currentStage: {
            type: String,
            enum: [
                "chat",
                "geometry",
                "evaluation",
                "generation",
                "upload",
                "completed"
            ],
            default: "chat"
        },

        stages: {
            geometry: {
                type: stageSchema,
                default: () => ({})
            },

            evaluation: {
                type: stageSchema,
                default: () => ({})
            },

            generation: {
                type: stageSchema,
                default: () => ({})
            },

            upload: {
                type: stageSchema,
                default: () => ({})
            }
        },

        artifact: {
            storageKey: String,

            fileType: {
                type: String,
                default: "schem"
            },

            fileSize: Number,

            minecraftVersion: String,

            dimensions: {
                width: Number,
                length: Number,
                height: Number
            }
        },

        error: {
            message: String,
            stage: String
        },

        startedAt: {
            type: Date,
            default: null
        },

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

generationJobSchema.index({
    userId: 1,
    createdAt: -1
});

generationJobSchema.index({
    projectId: 1,
    createdAt: -1
});

const GenerationJob = mongoose.model(
    "GenerationJob",
    generationJobSchema
);

export default GenerationJob;