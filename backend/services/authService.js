const Session = require("../models/Session");

const {
    generateAccessToken,
    generateRefreshToken,
    hashToken
} = require("../utils/tokens");

async function createAuthSession(user, res) {
    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken();

    const refreshTokenHash = hashToken(refreshToken);

    const refreshDuration =
        Number(process.env.REFRESH_TOKEN_EXPIRY_DAYS)
        * 24 * 60 * 60 * 1000;

    await Session.create({
        userId: user._id,
        tokenHash: refreshTokenHash,
        expiresAt: new Date(Date.now() + refreshDuration)
    });

    const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    };

    res.cookie("accessToken", accessToken, {
        ...cookieOptions,
        maxAge: 15 * 60 * 1000
    });

    res.cookie("refreshToken", refreshToken, {
        ...cookieOptions,
        maxAge: refreshDuration
    });
}

module.exports = {
    createAuthSession
};