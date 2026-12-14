const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            trim: true
        },
        email: {
            type: String,
            unique: true,
            sparse: true,
            lowercase: true,
            trim: true
        },
        mobileNumber: {
            type: String,
            unique: true,
            sparse: true,
            trim: true
        },
        passwordHash: {
            type: String,
            select: false
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true
        },
        profilePicture: {
            type: String
        },
        emailVerified: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);