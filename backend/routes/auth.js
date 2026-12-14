const {
    loginLimiter,
    registrationLimiter,
    otpResendLimiter,
    otpVerificationLimiter,
    passwordResetLimiter,
    resetPasswordLimiter,
    changePasswordLimiter,
    googleAuthLimiter,
    refreshLimiter
} = require("../middleware/rateLimiter");
const crypto = require("node:crypto");
const PasswordResetToken = require("../models/PasswordResetToken");
const {
    createOtp,
    verifyOtp,
    resendOtp,
    fingerprintPassword
} = require("../services/otpService");

const { sendEmail } = require("../services/emailService");

const { welcomeTemplate,passwordResetTemplate } = require("../services/emailTemplates");
const {
    generateAccessToken,
    generateRefreshToken,
    hashToken
} = require("../utils/tokens");
const { OAuth2Client } = require("google-auth-library");
const { createAuthSession } = require("../services/authService");
const googleClient = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID
);
const authenticate = require("../middleware/authenticate");
const Session = require("../models/Session");
const express = require("express");
const argon2 = require("argon2");
const User = require("../models/User");

const router = express.Router();

	router.post("/register", registrationLimiter, async (req, res) => {
    try {
        const {
            name,
            email,
            mobileNumber,
            password,
            confirmPassword
        } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof mobileNumber !== "string" ||
            typeof password !== "string" ||
            typeof confirmPassword !== "string"
        ) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedMobile = mobileNumber.trim();

        if (
            normalizedName.length < 2 ||
            normalizedName.length > 100
        ) {
            return res.status(400).json({
                message: "Enter a valid full name"
            });
        }

        if (
            normalizedEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                message: "Enter a valid email address"
            });
        }

        if (!/^[6-9]\d{9}$/.test(normalizedMobile)) {
            return res.status(400).json({
                message: "Enter a valid mobile number"
            });
        }

        if (password.length < 8 || password.length > 128) {
            return res.status(400).json({
                message: "Password must contain 8 to 128 characters"
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match"
            });
        }

        const existingUser = await User.findOne({
            $or: [
                { email: normalizedEmail },
                { mobileNumber: normalizedMobile }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email or mobile number already registered"
            });
        }

        const passwordHash = await argon2.hash(password, {
            type: argon2.argon2id
        });

            const challenge = await createOtp({
            email: normalizedEmail,
            purpose: "registration",
            registrationData: {
                name: normalizedName,
                mobileNumber: normalizedMobile,
                passwordHash
            }
        });

        return res.status(200).json({
            message: "Verification code sent to your email",
            otpRequired: true,
            challengeId: challenge.challengeId,
            expiresIn: challenge.expiresIn
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email or mobile number already registered"
            });
        }

        console.error("Registration failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.post("/register/verify-otp",otpVerificationLimiter, async (req, res) => {
    try {
        const { challengeId, otp } = req.body || {};

        const challenge = await verifyOtp(
            challengeId,
            otp,
            "registration"
        );

        const { name, mobileNumber, passwordHash } =
            challenge.registrationData;

        const user = await User.create({
            name,
            email: challenge.email,
            mobileNumber,
            passwordHash,
            emailVerified: true
        });

        

        try {
            await sendEmail({
                to: user.email,
                ...welcomeTemplate(user.name)
            });
        } catch (emailError) {
            console.error("Welcome email delivery failed");
        }

        return res.status(201).json({
            message: "Account created successfully",
            userId: user._id
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email or mobile number already registered"
            });
        }

        console.error("Registration verification failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.post("/login",loginLimiter, async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (
            typeof identifier !== "string" ||
            !identifier.trim() ||
            identifier.length > 254 ||
            typeof password !== "string" ||
            password.length === 0 ||
            password.length > 128
        ) {
            return res.status(400).json({
                message: "Email or mobile number and password are required"
            });
        }

        const normalizedIdentifier = identifier.trim().toLowerCase();

        const user = await User.findOne({
            $or: [
                { email: normalizedIdentifier },
                { mobileNumber: normalizedIdentifier }
            ]
        }).select("+passwordHash");

        if (!user || !user.passwordHash) {
            return res.status(401).json({
                message: "Invalid email, mobile number or password"
            });
        }

        const isPasswordValid = await argon2.verify(
            user.passwordHash,
            password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid email, mobile number or password"
            });
        }

        if (!user.email) {
    return res.status(400).json({
        message: "No email address associated with this account"
    });
}

const challenge = await createOtp({
    email: user.email,
    purpose: "login",
    userId: user._id,
    passwordFingerprint: fingerprintPassword(user.passwordHash)
});

return res.status(200).json({
    message: "Verification code sent to your registered email",
    otpRequired: true,
    challengeId: challenge.challengeId,
    expiresIn: challenge.expiresIn
});

    }  catch (error) {
    if (error.statusCode) {
        return res.status(error.statusCode).json({
            message: error.message
        });
    }

    console.error("Login failed:", error.message);

    return res.status(500).json({
        message: "Internal server error"
    });
}
});
router.post("/login/verify-otp",otpVerificationLimiter, async (req, res) => {
    try {
        const { challengeId, otp } = req.body || {};

        const challenge = await verifyOtp(
            challengeId,
            otp,
            "login"
        );

        const user = await User.findById(
            challenge.userId
        ).select("+passwordHash");

        if (
            !user ||
            !user.passwordHash ||
            user.email !== challenge.email ||
            fingerprintPassword(user.passwordHash) !==
                challenge.passwordFingerprint
        ) {
            return res.status(401).json({
                message: "Account details have changed. Please log in again."
            });
        }

        if (!user.emailVerified) {
            user.emailVerified = true;
            await user.save();
        }

        await createAuthSession(user, res);

        return res.status(200).json({
            message: "Login successful",
            userId: user._id
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        console.error("Login verification failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.post("/forgot-password",passwordResetLimiter, async (req, res) => {

    try {

        const { email } = req.body || {};

        if (
            typeof email !== "string" ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const genericMessage =
            "If an eligible account exists, a password reset link will be sent to your email.";

        const user = await User.findOne({
            email: normalizedEmail
        }).select("+passwordHash");

        if (!user || !user.passwordHash || !user.emailVerified) {

            return res.status(200).json({
                message: genericMessage
            });
        }

        const expiryMinutes = Number(
            process.env.PASSWORD_RESET_EXPIRY_MINUTES || 15
        );

        // Generate a secure reset token
        const token = crypto.randomBytes(32).toString("hex");

        // Hash the token before storing it
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const resetUrl = new URL(
            "/reset-password.html",
            process.env.APP_BASE_URL
        );

        resetUrl.hash = `token=${token}`;

        // Replace any previous password reset token
        await PasswordResetToken.findOneAndUpdate(
            {
                userId: user._id
            },
            {
                $set: {
                    tokenHash,

                    passwordFingerprint:
                        fingerprintPassword(user.passwordHash),

                    expiresAt: new Date(
                        Date.now() + expiryMinutes * 60 * 1000
                    ),

                    usedAt: null
                }
            },
            {
                upsert: true,
                new: true
            }
        );

        // Send password reset email
        try {

            await sendEmail({
                to: user.email,
                ...passwordResetTemplate(
                    resetUrl.toString(),
                    expiryMinutes
                )
            });

        } catch (emailError) {

            await PasswordResetToken.deleteOne({
                userId: user._id,
                tokenHash
            });

            console.error("Password reset email delivery failed");
        }

        return res.status(200).json({
            message: genericMessage
        });

    } catch (error) {

        console.error("Password reset request failed:", error.message);

        return res.status(500).json({
            message: "Unable to process password reset request."
        });
    }
});
router.post("/reset-password", resetPasswordLimiter,async (req, res) => {

    try {

        const {
            token,
            newPassword,
            confirmPassword
        } = req.body || {};

        // Validate reset token
        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/.test(token)
        ) {
            return res.status(400).json({
                message: "Invalid password reset link."
            });
        }

        // Validate new password
        if (
            typeof newPassword !== "string" ||
            newPassword.length < 8 ||
            newPassword.length > 128
        ) {
            return res.status(400).json({
                message: "Password must contain between 8 and 128 characters."
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match."
            });
        }

        // Hash the received token
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // Find a valid reset token
        const resetRequest = await PasswordResetToken.findOne({
            tokenHash,
            usedAt: null,
            expiresAt: { $gt: new Date() }
        }).select("+passwordFingerprint");

        if (!resetRequest) {
            return res.status(400).json({
                message: "This password reset link is invalid, expired or already used."
            });
        }

        // Find the associated user
        const user = await User.findById(
            resetRequest.userId
        ).select("+passwordHash");

        if (
            !user ||
            !user.passwordHash ||
            !user.emailVerified ||
            fingerprintPassword(user.passwordHash) !==
                resetRequest.passwordFingerprint
        ) {
            return res.status(400).json({
                message: "Invalid password reset request. Please request a new link."
            });
        }

        // Prevent reuse of the current password
        const isSamePassword = await argon2.verify(
            user.passwordHash,
            newPassword
        );

        if (isSamePassword) {
            return res.status(400).json({
                message: "Please choose a password different from your current password."
            });
        }

        // Hash the new password
        const newPasswordHash = await argon2.hash(
            newPassword,
            {
                type: argon2.argon2id
            }
        );

        // Atomically consume the reset token
        const consumedToken =
            await PasswordResetToken.findOneAndUpdate(
                {
                    _id: resetRequest._id,
                    tokenHash,
                    usedAt: null,
                    expiresAt: { $gt: new Date() }
                },
                {
                    $set: {
                        usedAt: new Date()
                    }
                },
                { new: true }
            );

        if (!consumedToken) {
            return res.status(400).json({
                message: "This password reset link is no longer valid."
            });
        }

        // Update password
        const result = await User.updateOne(
            {
                _id: user._id,
                passwordHash: user.passwordHash,
                email: user.email,
                emailVerified: true
            },
            {
                $set: {
                    passwordHash: newPasswordHash
                }
            }
        );

        if (result.modifiedCount !== 1) {
            return res.status(409).json({
                message: "Account details have changed. Please request a new reset link."
            });
        }

        // Revoke existing refresh sessions
        await Session.deleteMany({
            userId: user._id
        });

        // Clear authentication cookies
        const cookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        };

        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);

        return res.status(200).json({
            message: "Password reset successfully. Please sign in with your new password."
        });

    } catch (error) {

        console.error("Password reset failed:", error.message);

        return res.status(500).json({
            message: "Unable to reset password. Please try again."
        });
    }
});

router.post("/resend-otp",otpResendLimiter, async (req, res) => {

    try {

        const { challengeId, purpose } = req.body || {};

        if (!["registration", "login"].includes(purpose)) {
            return res.status(400).json({
                message: "Invalid verification purpose."
            });
        }

        const challenge = await resendOtp(
            challengeId,
            purpose
        );

        return res.status(200).json({
            message: "A new verification code has been sent.",
            otpRequired: true,
            challengeId: challenge.challengeId,
            expiresIn: challenge.expiresIn,
            resendAfter: challenge.resendAfter
        });

    } catch (error) {

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        console.error("OTP resend failed:", error.message);

        return res.status(500).json({
            message: "Unable to resend verification code."
        });
    }
});
router.get("/me", authenticate, async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .select("+passwordHash");

        if (!user) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            userId: user._id,
            name: user.name || null,
            email: user.email || null,
            mobileNumber: user.mobileNumber || null,
            profilePicture: user.profilePicture || null,
            emailVerified: user.emailVerified,
            hasPassword: Boolean(user.passwordHash),
            googleConnected: Boolean(user.googleId),
            createdAt: user.createdAt
        });

    } catch (error) {
        console.error("Profile retrieval failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.post("/logout", async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken;

        if (typeof refreshToken === "string" && refreshToken) {
            await Session.deleteOne({
                tokenHash: hashToken(refreshToken)
            });
        }

        const cookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        };

        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);
        res.clearCookie("sessionToken", cookieOptions);

        return res.status(200).json({
            message: "Logout successful"
        });

    } catch (error) {
        console.error("Logout failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.post("/google", googleAuthLimiter,async (req, res) => {
    try {
        const { credential } = req.body;

        if (typeof credential !== "string" || !credential) {
            return res.status(400).json({
                message: "Google credential is required"
            });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();

        const {
            sub: googleId,
            email,
            name,
            picture,
            email_verified
        } = payload;

        if (!googleId || !email || !email_verified) {
            return res.status(401).json({
                message: "Google account verification failed"
            });
        }

        let user = await User.findOne({ googleId });

        if (!user) {
            const existingUser = await User.findOne({ email });

            if (existingUser) {
                return res.status(409).json({
                    message: "An account with this email already exists"
                });
            }

            user = await User.create({
    googleId,
    name,
    email,
    profilePicture: picture,
    emailVerified: true
});

try {
    await sendEmail({
        to: user.email,
        ...welcomeTemplate(user.name)
    });
} catch (emailError) {
    console.error("Welcome email delivery failed");
}
        }

        await createAuthSession(user, res);

      return res.status(200).json({ 
    message: "Google authentication successful",
    userId: user._id
});

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Account already exists"
            });
        }

        console.error("Google authentication failed:", error.message);

        return res.status(401).json({
            message: "Google authentication failed"
        });
    }
});
router.post("/refresh", refreshLimiter,async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken;

        if (typeof refreshToken !== "string" || !refreshToken) {
            return res.status(401).json({
                message: "Refresh token is required"
            });
        }

        const tokenHash = hashToken(refreshToken);

        const newRefreshToken = generateRefreshToken();

        const refreshDuration =
            Number(process.env.REFRESH_TOKEN_EXPIRY_DAYS)
            * 24 * 60 * 60 * 1000;

        const session = await Session.findOneAndUpdate(
            {
                tokenHash,
                expiresAt: { $gt: new Date() }
            },
            {
                $set: {
                    tokenHash: hashToken(newRefreshToken),
                    expiresAt: new Date(
                        Date.now() + refreshDuration
                    )
                }
            },
            { new: true }
        );

        if (!session) {
            return res.status(401).json({
                message: "Invalid or expired refresh token"
            });
        }

        const user = await User.findById(session.userId);

        if (!user) {
            await Session.deleteOne({ _id: session._id });

            return res.status(401).json({
                message: "User not found"
            });
        }

        const accessToken = generateAccessToken(user._id);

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

        res.cookie("refreshToken", newRefreshToken, {
            ...cookieOptions,
            maxAge: refreshDuration
        });

        return res.status(200).json({
            message: "Tokens refreshed successfully"
        });

    } catch (error) {
        console.error("Token refresh failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.patch("/profile", authenticate, async (req, res) => {
    try {
        const { name } = req.body || {};

        if (
            typeof name !== "string" ||
            name.trim().length < 2 ||
            name.trim().length > 100
        ) {
            return res.status(400).json({
                message: "Name must contain 2 to 100 characters"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            {
                $set: {
                    name: name.trim()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "Profile updated successfully",
            name: user.name
        });

    } catch (error) {
        console.error("Profile update failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.post("/change-password", authenticate, changePasswordLimiter,async (req, res) => {
    try {
        const {
            currentPassword,
            newPassword,
            confirmPassword
        } = req.body || {};

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string" ||
            !currentPassword ||
            currentPassword.length > 128
        ) {
            return res.status(400).json({
                message: "All password fields are required and must be valid"
            });
        }

        if (newPassword.length < 8 || newPassword.length > 128) {
            return res.status(400).json({
                message: "Password must contain 8 to 128 characters"
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                message: "New passwords do not match"
            });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                message: "New password must differ from current password"
            });
        }

        const user = await User.findById(req.user._id)
            .select("+passwordHash");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (!user.passwordHash) {
            return res.status(400).json({
                message: "Your account does not have a password yet"
            });
        }

        const isPasswordValid = await argon2.verify(
            user.passwordHash,
            currentPassword
        );

        if (!isPasswordValid) {
            return res.status(403).json({
                message: "Current password is incorrect"
            });
        }

        const newPasswordHash = await argon2.hash(newPassword, {
            type: argon2.argon2id
        });

        const result = await User.updateOne(
            {
                _id: user._id,
                passwordHash: user.passwordHash
            },
            {
                $set: {
                    passwordHash: newPasswordHash
                }
            }
        );

        if (result.modifiedCount !== 1) {
            return res.status(409).json({
                message: "Password has changed. Please try again"
            });
        }

        // Revoke existing refresh sessions
        await Session.deleteMany({
            userId: user._id
        });

        const cookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        };

        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);

        return res.status(200).json({
            message: "Password changed successfully. Please log in again."
        });

    } catch (error) {
        console.error("Password change failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
module.exports = router;