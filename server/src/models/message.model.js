import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
    {
        // Project._id is also the conversation ID.
        conversationId: {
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
    conversationId: 1,
    createdAt: 1
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
