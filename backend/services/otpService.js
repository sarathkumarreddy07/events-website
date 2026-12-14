const crypto = require("node:crypto");
const Otp = require("../models/Otp");
const { sendEmail } = require("./emailService");
const { otpTemplate } = require("./emailTemplates");

const OTP_EXPIRY = Number(process.env.OTP_EXPIRY_MINUTES || 5);
const MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);
const RESEND_SECONDS = Number(process.env.OTP_RESEND_SECONDS || 60);
const MAX_RESENDS = Number(process.env.OTP_MAX_RESENDS || 3);
function generateOtp() {
    return crypto.randomInt(100000, 1000000).toString();
}

function hashOtp(challengeId, otp) {
    return crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(`${challengeId}:${otp}`)
        .digest("hex");
}

function fingerprintPassword(passwordHash) {
    return crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(`password:${passwordHash}`)
        .digest("hex");
}

async function createOtp({
    email,
    purpose,
    userId,
    registrationData,
    passwordFingerprint
}) {
    const latestOtp = await Otp.findOne({
        email,
        purpose
    }).sort({ createdAt: -1 });

    if (
        latestOtp &&
        Date.now() - latestOtp.lastSentAt.getTime()
            < RESEND_SECONDS * 1000
    ) {
        throw Object.assign(
            new Error("Please wait before requesting another OTP"),
            { statusCode: 429 }
        );
    }

    const otp = generateOtp();
    const challengeId = crypto.randomBytes(32).toString("hex");

    const challenge = await Otp.create({
        challengeId,
        email,
        purpose,
        userId,
        registrationData,
        passwordFingerprint,
        otpHash: hashOtp(challengeId, otp),
        expiresAt: new Date(
            Date.now() + OTP_EXPIRY * 60 * 1000
        ),
        lastSentAt: new Date()
    });

    try {
       await sendEmail({
    to: email,
    ...otpTemplate(otp, purpose, OTP_EXPIRY)
});
    } catch (error) {
        await Otp.deleteOne({ _id: challenge._id });
        throw error;
    }

    return {
        challengeId,
        expiresIn: OTP_EXPIRY * 60
    };
}

async function verifyOtp(challengeId, otp, purpose) {
    if (
        typeof challengeId !== "string" ||
        !/^[a-f0-9]{64}$/.test(challengeId) ||
        typeof otp !== "string" ||
        !/^\d{6}$/.test(otp)
    ) {
        throw Object.assign(
            new Error("Invalid verification details"),
            { statusCode: 400 }
        );
    }

    const filter = {
        challengeId,
        purpose,
        consumedAt: null,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: MAX_ATTEMPTS }
    };

    const challenge = await Otp.findOneAndUpdate(
        {
            ...filter,
            otpHash: hashOtp(challengeId, otp)
        },
        {
            $set: { consumedAt: new Date() }
        },
        { new: true }
    ).select(
        "+registrationData.passwordHash +passwordFingerprint"
    );

    if (challenge) {
        return challenge;
    }

    await Otp.updateOne(
        {
            ...filter,
            otpHash: { $ne: hashOtp(challengeId, otp) }
        },
        {
            $inc: { attempts: 1 }
        }
    );

    throw Object.assign(
        new Error("Invalid or expired OTP, or attempt limit reached"),
        { statusCode: 400 }
    );
}
async function resendOtp(challengeId, purpose) {

    if (
        typeof challengeId !== "string" ||
        !/^[a-f0-9]{64}$/.test(challengeId)
    ) {
        throw Object.assign(
            new Error("Invalid verification request"),
            { statusCode: 400 }
        );
    }

    const otp = generateOtp();

    const now = new Date();

    const challenge = await Otp.findOneAndUpdate(
        {
            challengeId,
            purpose,
            consumedAt: null,
            $or: [
    { resendCount: { $lt: MAX_RESENDS } },
    { resendCount: { $exists: false } }
],
            lastSentAt: {
                $lte: new Date(
                    now.getTime() - RESEND_SECONDS * 1000
                )
            }
        },
       {
    $set: {
        otpHash: hashOtp(challengeId, otp),
        attempts: 0,
        expiresAt: new Date(
            now.getTime() + OTP_EXPIRY * 60 * 1000
        ),
        lastSentAt: now
    },
    $inc: {
        resendCount: 1
    }
},
{ new: true }
);
    if (!challenge) {
    throw Object.assign(
        new Error(
            "Resend limit reached, cooldown active, or verification request unavailable. Please try again later."
        ),
        { statusCode: 400 }
    );
}

    await sendEmail({
        to: challenge.email,
        ...otpTemplate(otp, purpose, OTP_EXPIRY)
    });

    return {
        challengeId,
        expiresIn: OTP_EXPIRY * 60,
        resendAfter: RESEND_SECONDS
    };
}
module.exports = {
    createOtp,
    verifyOtp,
    resendOtp,
    fingerprintPassword
};