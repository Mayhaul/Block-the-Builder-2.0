import mongoose from "mongoose";
import passportLocalMongoose from 'passport-local-mongoose'

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 30
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        profilePicture: {
            type: String,
            default: ""
        },

        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user"
        },

        isVerified: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true
        },

        lastLogin: {
            type: Date,
            default: null
        },

        preferences: {
            preferredMinecraftVersion: {
                type: String,
                default: "1.20.1"
            },

            preferredStyle: {
                type: String,
                default: ""
            },

            preferredMaterials: {
                type: [String],
                default: []
            }
        }
    },
    {
        timestamps: true
    }
);

userSchema.plugin(passportLocalMongoose.default, { usernameField: 'email' });

const User = mongoose.model("User", userSchema);

export default User;