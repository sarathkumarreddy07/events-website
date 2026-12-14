const { rateLimit } = require("express-rate-limit");

function createRateLimiter(windowMs, limit, message) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: { message }
    });
}

const apiLimiter = createRateLimiter(
    15 * 60 * 1000,
    300,
    "Too many requests. Please try again later."
);

const loginLimiter = createRateLimiter(
    15 * 60 * 1000,
    10,
    "Too many login attempts. Please try again later."
);

const registrationLimiter = createRateLimiter(
    60 * 60 * 1000,
    5,
    "Too many registration requests. Please try again later."
);

const otpResendLimiter = createRateLimiter(
    10 * 60 * 1000,
    5,
    "Too many OTP requests. Please try again later."
);

const otpVerificationLimiter = createRateLimiter(
    10 * 60 * 1000,
    15,
    "Too many verification attempts. Please try again later."
);

const passwordResetLimiter = createRateLimiter(
    60 * 60 * 1000,
    3,
    "Too many password reset requests. Please try again later."
);
const resetPasswordLimiter = createRateLimiter(
    15 * 60 * 1000,
    5,
    "Too many password reset attempts. Please try again later."
);

const changePasswordLimiter = createRateLimiter(
    15 * 60 * 1000,
    5,
    "Too many password change attempts. Please try again later."
);

const googleAuthLimiter = createRateLimiter(
    15 * 60 * 1000,
    10,
    "Too many Google sign-in attempts. Please try again later."
);

const refreshLimiter = createRateLimiter(
    15 * 60 * 1000,
    30,
    "Too many token refresh requests. Please try again later."
);

module.exports = {
    apiLimiter,
    loginLimiter,
    registrationLimiter,
    otpResendLimiter,
    otpVerificationLimiter,
    passwordResetLimiter,
    resetPasswordLimiter,
    changePasswordLimiter,
    googleAuthLimiter,
    refreshLimiter
};