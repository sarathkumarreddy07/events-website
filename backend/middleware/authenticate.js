const User = require("../models/User");
const { verifyAccessToken } = require("../utils/tokens");

async function authenticate(req, res, next) {
    try {
        const token = req.cookies.accessToken;

        if (!token) {
            return res.status(401).json({
                message: "Please log in first"
            });
        }

        let decoded;

        try {
            decoded = verifyAccessToken(token);
        } catch (error) {
            return res.status(401).json({
                message: "Invalid or expired access token"
            });
        }

        const user = await User.findById(decoded.sub);

        if (!user) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        req.user = user;

        next();

    } catch (error) {
        console.error("Authentication failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
}

module.exports = authenticate;