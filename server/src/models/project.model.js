import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        conversationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true
        },

        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        description: {
            type: String,
            default: ""
        },

        latestGenerationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "GenerationJob",
            default: null
        },

        visibility: {
            type: String,
            enum: ["private", "public"],
            default: "private"
        },

        thumbnailUrl: {
            type: String,
            default: ""
        },

        tags: {
            type: [String],
            default: []
        },

        isDeleted: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

projectSchema.index({
    userId: 1,
    updatedAt: -1
});

const Project = mongoose.model("Project", projectSchema);

export default Project;