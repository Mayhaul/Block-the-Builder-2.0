import mongoose from "mongoose";

const componentSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },

        type: {
            type: String,
            required: true
        },

        description: {
            type: String,
            default: ""
        },

        quantity: {
            type: Number,
            default: 1,
            min: 1
        }
    },
    {
        _id: false
    }
);

const buildSpecificationSchema = new mongoose.Schema(
    {
        conversationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true
        },

        version: {
            type: Number,
            required: true,
            min: 1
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

        components: {
            type: [componentSchema],
            default: []
        },

        status: {
            type: String,
            enum: ["draft", "approved", "superseded"],
            default: "draft"
        }
    },
    {
        timestamps: true
    }
);

buildSpecificationSchema.index(
    {
        conversationId: 1,
        version: 1
    },
    {
        unique: true
    }
);

const BuildSpecification = mongoose.model(
    "BuildSpecification",
    buildSpecificationSchema
);

export default BuildSpecification;