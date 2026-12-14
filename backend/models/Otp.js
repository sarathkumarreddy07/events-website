const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
    {
        challengeId: {
            type: String,
            required: true,
            unique: true
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        },

        purpose: {
            type: String,
            enum: ["registration", "login"],
            required: true
        },

        otpHash: {
            type: String,
            required: true,
            select: false
        },

        attempts: {
            type: Number,
            default: 0
        },
        resendCount: {
            type: Number,
            default: 0
        },
        registrationData: {
            name: String,
            mobileNumber: String,
            passwordHash: {
                type: String,
                select: false
            }
        },

        passwordFingerprint: {
            type: String,
            select: false
        },

        expiresAt: {
            type: Date,
            required: true
        },

        lastSentAt: {
            type: Date,
            default: Date.now
        },

        consumedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

otpSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 600 }
);

otpSchema.index({
    email: 1,
    purpose: 1,
    createdAt: -1
});

module.exports = mongoose.models.Otp || mongoose.model("Otp", otpSchema);