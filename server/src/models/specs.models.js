const mongoose = require("mongoose");

const buildSpecificationSchema = new mongoose.Schema(
    {
        conversationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true
        },

        structureType: {
            type: String,
            required: true,
            trim: true
        },

        style: {
            type: String,
            trim: true
        },

        dimensions: {
            width: {
                type: Number,
                min: 1
            },
            length: {
                type: Number,
                min: 1
            },
            height: {
                type: Number,
                min: 1
            }
        },

        materials: {
            type: [String],
            default: []
        },

        requirements: {
            type: [String],
            default: []
        },

        status: {
            type: String,
            enum: ["draft", "approved"],
            default: "draft"
        }
    },
    {
        timestamps: true
    }
);

const BuildSpecification = mongoose.model("BuildSpecification", buildSpecificationSchema);

module.exports = BuildSpecification;