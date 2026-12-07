import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        title: {
            type: String,
            trim: true,
            default: "New Conversation",
            maxlength: 100
        },

        status: {
            type: String,
            enum: ["active", "archived"],
            default: "active"
        },

        lastMessageAt: {
            type: Date,
            default: Date.now
        },

        memorySummary: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

conversationSchema.index({
    userId: 1,
    lastMessageAt: -1
});

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;