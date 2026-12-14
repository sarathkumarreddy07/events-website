const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");

function generateAccessToken(userId) {
    return jwt.sign(
        { sub: userId.toString() },
        process.env.JWT_ACCESS_SECRET,
        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_ACCESS_EXPIRY
        }
    );
}

function verifyAccessToken(token) {
    return jwt.verify(
        token,
        process.env.JWT_ACCESS_SECRET,
        {
            algorithms: ["HS256"]
        }
    );
}

function generateRefreshToken() {
    return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
}

module.exports = {
    generateAccessToken,
    verifyAccessToken,
    generateRefreshToken,
    hashToken
};