import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
    {
        // Project._id identifies the chat and its messages.
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        role: {
            type: String,
            enum: ["user", "assistant", "system", "tool"],
            required: true
        },

        content: {
            type: String,
            required: true
        },

        // Preserve the structured output returned by the LLM alongside display text.
        llmResponse: {
            type: mongoose.Schema.Types.Mixed,
            default: undefined
        },

        status: {
            type: String,
            enum: ["sent", "pending", "failed"],
            default: "sent"
        },

        attachments: [
            {
                fileUrl: String,
                fileType: String
            }
        ],

        metadata: {
            toolName: String,
            toolCallId: String
        }
    },
    {
        timestamps: true
    }
);

messageSchema.index({
    projectId: 1,
    createdAt: 1
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
