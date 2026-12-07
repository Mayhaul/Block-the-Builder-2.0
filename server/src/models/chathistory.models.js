const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
    {
        conversationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true
        },

        role: {
            type: String,
            enum: ["user", "assistant", "system"],
            required: true
        },

        content: {
            type: String,
            required: true,
            trim: true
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
        ]
    },
    {
        timestamps: true
    }
);

// Retrieve messages chronologically
messageSchema.index({ conversationId: 1, createdAt: 1 });

const Message = mongoose.model("Message", messageSchema);

module.exports = Message;