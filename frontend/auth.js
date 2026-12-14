document.addEventListener("DOMContentLoaded", () => {
    if (window.lucide) {
        lucide.createIcons();
    }
});
document.addEventListener("DOMContentLoaded", () => {

    // Initialize icons
    if (window.lucide) {
        lucide.createIcons();
    }

    const loginForm = document.getElementById("loginForm");
    const passwordInput = document.getElementById("password");
    const togglePassword = document.getElementById("togglePassword");
    const loginButton = document.getElementById("loginButton");
    const authMessage = document.getElementById("authMessage");

    if (!loginForm) return;

    loginButton.disabled = false;
    const otpForm = document.getElementById("otpForm");
const otpInput = document.getElementById("otpInput");
const resendOtpButton = document.getElementById("resendOtpButton");

let resendInterval = null;
const verifyOtpButton = document.getElementById("verifyOtpButton");
const otpCountdown = document.getElementById("otpCountdown");
const backToLoginButton = document.getElementById("backToLoginButton");

const authHeader = document.querySelector(".auth-header");
const authDivider = document.querySelector(".auth-divider");
const googleSignIn = document.getElementById("googleSignIn");
const authFooter = document.querySelector(".auth-footer");

let challengeId = null;
let countdownInterval = null;
let expiresAt = 0;

    // Display authentication messages
    function showMessage(message, type) {
        authMessage.textContent = message;
        authMessage.className = `auth-message ${type}`;
        authMessage.hidden = false;
    }

    // Password visibility
    togglePassword.addEventListener("click", () => {

        const isHidden = passwordInput.type === "password";

        passwordInput.type = isHidden ? "text" : "password";

        togglePassword.innerHTML = isHidden
            ? '<i data-lucide="eye-off"></i>'
            : '<i data-lucide="eye"></i>';

        togglePassword.setAttribute(
            "aria-label",
            isHidden ? "Hide password" : "Show password"
        );

        togglePassword.setAttribute("aria-pressed", String(isHidden));

        if (window.lucide) {
            lucide.createIcons();
        }
    });

    // Button loading state
    function setLoading(isLoading) {

        loginButton.disabled = isLoading;

        loginButton.querySelector(".button-text").textContent =
            isLoading ? "Signing In..." : "Sign In";

        loginButton.querySelector(".button-loader").hidden =
            !isLoading;
    }
function startResendCountdown(seconds = 30) {

    clearInterval(resendInterval);

    const resendAt = Date.now() + seconds * 1000;

    resendOtpButton.disabled = true;

    function updateResendCountdown() {

        const remaining = Math.max(
            0,
            Math.ceil((resendAt - Date.now()) / 1000)
        );

        if (remaining > 0) {

            resendOtpButton.textContent =
                `Resend Code (${remaining}s)`;

        } else {

            clearInterval(resendInterval);

            resendOtpButton.textContent = "Resend Code";
            resendOtpButton.disabled = false;
        }
    }

    resendInterval = setInterval(
        updateResendCountdown,
        1000
    );

    updateResendCountdown();
}
// OTP expiry countdown
function startOtpCountdown(seconds) {
    clearInterval(countdownInterval);

    expiresAt = Date.now() + seconds * 1000;

    const timerContainer = otpCountdown.closest(".otp-timer");

    timerContainer.classList.remove("expired");
    verifyOtpButton.disabled = false;

    function updateCountdown() {
        const remaining = Math.max(
            0,
            Math.ceil((expiresAt - Date.now()) / 1000)
        );

        const minutes = Math.floor(remaining / 60);
        const secs = remaining % 60;

        otpCountdown.textContent =
            `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

        if (remaining === 0) {
            clearInterval(countdownInterval);

            timerContainer.classList.add("expired");
            verifyOtpButton.disabled = true;

            showMessage(
                "Your verification code has expired. Please sign in again.",
                "error"
            );
        }
    }

    countdownInterval = setInterval(updateCountdown, 1000);
    updateCountdown();
}


// Allow only numeric OTP input
otpInput.addEventListener("input", () => {
    otpInput.value = otpInput.value
        .replace(/\D/g, "")
        .slice(0, 6);
});


// OTP verification
otpForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    authMessage.hidden = true;

    const otp = otpInput.value.trim();

    if (!challengeId || !/^\d{6}$/.test(otp)) {
        showMessage(
            "Please enter a valid six-digit verification code.",
            "error"
        );
        return;
    }

    if (Date.now() >= expiresAt) {
        showMessage("Your verification code has expired.", "error");
        return;
    }

    verifyOtpButton.disabled = true;
    backToLoginButton.disabled = true;

    const buttonText =
        verifyOtpButton.querySelector(".button-text");

    const buttonLoader =
        verifyOtpButton.querySelector(".button-loader");

    buttonText.textContent = "Verifying...";
    buttonLoader.hidden = false;

    let verified = false;

    try {
        const response = await fetch(
            "/api/auth/login/verify-otp",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    challengeId,
                    otp
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            showMessage(
                data.message || "Verification failed.",
                "error"
            );
            return;
        }

        verified = true;

        clearInterval(countdownInterval);

        challengeId = null;
        passwordInput.value = "";
        otpInput.value = "";

        showMessage(
            "Login successful! Redirecting...",
            "success"
        );

        setTimeout(() => {
            window.location.replace("/");
        }, 800);

    } catch (error) {
        showMessage(
            "Unable to connect to the server. Please try again.",
            "error"
        );
    } finally {
        if (!verified) {
            verifyOtpButton.disabled = Date.now() >= expiresAt;
            backToLoginButton.disabled = false;
            buttonText.textContent = "Verify & Continue";
            buttonLoader.hidden = true;
        }
    }
});

// Resend login OTP
resendOtpButton.addEventListener("click", async () => {

    if (!challengeId || resendOtpButton.disabled) return;

    resendOtpButton.disabled = true;
    verifyOtpButton.disabled = true;
    backToLoginButton.disabled = true;

    resendOtpButton.textContent = "Sending...";
    authMessage.hidden = true;

    try {

        const response = await fetch("/api/auth/resend-otp", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            credentials: "same-origin",

            body: JSON.stringify({
                challengeId,
                purpose: "login"
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(
                data.message || "Unable to resend OTP.",
                "error"
            );

            return;
        }

        challengeId = data.challengeId;

        otpInput.value = "";

        startOtpCountdown(data.expiresIn);
        startResendCountdown(data.resendAfter || 30);

        showMessage(
            "A new verification code has been sent to your email.",
            "success"
        );

        otpInput.focus();

    } catch (error) {

        showMessage(
            "Unable to connect to the server. Please try again.",
            "error"
        );

    } finally {

        backToLoginButton.disabled = false;

        verifyOtpButton.disabled = Date.now() >= expiresAt;

        if (resendOtpButton.textContent === "Sending...") {
            resendOtpButton.textContent = "Resend Code";
            resendOtpButton.disabled = false;
        }
    }
});
// Return to login form
backToLoginButton.addEventListener("click", () => {
    clearInterval(countdownInterval);
    clearInterval(resendInterval);

    resendOtpButton.disabled = true;
    resendOtpButton.textContent = "Resend Code";
    challengeId = null;
    expiresAt = 0;

    otpInput.value = "";
    passwordInput.value = "";

    otpForm.hidden = true;
    authMessage.hidden = true;

    loginForm.hidden = false;
    authHeader.hidden = false;
    authDivider.hidden = false;
    googleSignIn.hidden = false;
    authFooter.hidden = false;

    setLoading(false);

    passwordInput.focus();
});
    // Login form submission
    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        authMessage.hidden = true;

        const identifier = document
            .getElementById("identifier")
            .value.trim();

        const password = passwordInput.value;

        if (!identifier || !password) {
            showMessage(
                "Please enter your email or mobile number and password.",
                "error"
            );
            return;
        }

        setLoading(true);

        try {

            const response = await fetch("/api/auth/login", {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    identifier,
                    password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                showMessage(
                    data.message || "Unable to sign in.",
                    "error"
                );

                setLoading(false);
                return;
            }

            if (data.otpRequired && data.challengeId) {
    challengeId = data.challengeId;

    loginForm.hidden = true;
    authHeader.hidden = true;
    authDivider.hidden = true;
    googleSignIn.hidden = true;
    authFooter.hidden = true;

    authMessage.hidden = true;
    otpForm.hidden = false;

    otpInput.value = "";
    otpInput.focus();

    startOtpCountdown(data.expiresIn);
    startResendCountdown(30);
    setLoading(false);
} else {
    showMessage(
        "Unable to initiate verification. Please try again.",
        "error"
    );

    setLoading(false);
}

        } catch (error) {

            showMessage(
                "Unable to connect to the server. Please try again.",
                "error"
            );

            setLoading(false);
        }
    });
});
/* ========================================
   GOOGLE AUTHENTICATION
======================================== */

document.addEventListener("DOMContentLoaded", async () => {

    const googleContainer =
        document.getElementById("googleSignIn");

    const authMessage =
        document.getElementById("authMessage");

    if (!googleContainer) return;

    function showGoogleMessage(message, type) {

        authMessage.textContent = message;
        authMessage.className = `auth-message ${type}`;
        authMessage.hidden = false;
    }

    try {

        const response = await fetch("/api/config");

        if (!response.ok) {
            throw new Error("Configuration unavailable");
        }

        const config = await response.json();

        if (!config.googleClientId) {
            throw new Error("Google Client ID is missing");
        }

        if (!window.google?.accounts?.id) {
            throw new Error("Google Identity Services unavailable");
        }

        google.accounts.id.initialize({

            client_id: config.googleClientId,

            callback: handleGoogleLogin

        });

        google.accounts.id.renderButton(
            googleContainer,
            {
                theme: "outline",
                size: "large",
                shape: "rectangular",
                text: "continue_with",
                logo_alignment: "left",
                width: Math.min(
                    googleContainer.clientWidth,
                    400
                )
            }
        );

    } catch (error) {

        console.error(
            "Google initialization failed:",
            error.message
        );

        googleContainer.textContent =
            "Google Sign-In is currently unavailable.";
    }

    async function handleGoogleLogin(googleResponse) {

        authMessage.hidden = true;

        try {

            const response = await fetch("/api/auth/google", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    credential: googleResponse.credential
                })

            });

            const data = await response.json();

            if (!response.ok) {

                showGoogleMessage(
                    data.message || "Google Sign-In failed.",
                    "error"
                );

                return;
            }

            showGoogleMessage(
                "Login successful! Redirecting...",
                "success"
            );

            setTimeout(() => {
                window.location.replace("/");
            }, 800);

        } catch (error) {

            showGoogleMessage(
                "Unable to connect to the server. Please try again.",
                "error"
            );
        }
    }
});
/* ========================================
   REGISTRATION
======================================== */

document.addEventListener("DOMContentLoaded", () => {

    const registerForm = document.getElementById("registerForm");

    if (!registerForm) return;

    const registerButton = document.getElementById("registerButton");
    const passwordInput = document.getElementById("password");
    const confirmPasswordInput = document.getElementById("confirmPassword");
    const authMessage = document.getElementById("authMessage");

    registerButton.disabled = false;
const otpForm = document.getElementById("otpForm");
const otpInput = document.getElementById("otpInput");
const resendOtpButton = document.getElementById("resendOtpButton");
let resendInterval = null;
const verifyOtpButton = document.getElementById("verifyOtpButton");
const otpCountdown = document.getElementById("otpCountdown");
const backToLoginButton = document.getElementById("backToLoginButton");

const authHeader = document.querySelector(".auth-header");
const authDivider = document.querySelector(".auth-divider");
const googleSignIn = document.getElementById("googleSignIn");
const authFooter = document.querySelector(".auth-footer");

let challengeId = null;
let countdownInterval = null;
let expiresAt = 0;
    // Display messages
    function showMessage(message, type) {
        authMessage.textContent = message;
        authMessage.className = `auth-message ${type}`;
        authMessage.hidden = false;
    }

    // Password visibility
    function setupPasswordToggle(inputId, buttonId) {

        const input = document.getElementById(inputId);
        const button = document.getElementById(buttonId);

        button.addEventListener("click", () => {

            const isHidden = input.type === "password";

            input.type = isHidden ? "text" : "password";

            button.innerHTML = isHidden
                ? '<i data-lucide="eye-off"></i>'
                : '<i data-lucide="eye"></i>';

            button.setAttribute(
                "aria-label",
                isHidden ? "Hide password" : "Show password"
            );

            button.setAttribute(
                "aria-pressed",
                String(isHidden)
            );

            if (window.lucide) {
                lucide.createIcons();
            }
        });
    }

    setupPasswordToggle("password", "togglePassword");

    setupPasswordToggle(
        "confirmPassword",
        "toggleConfirmPassword"
    );

    // Button loading state
    function setLoading(isLoading) {

        registerButton.disabled = isLoading;

        registerButton.querySelector(".button-text").textContent =
            isLoading ? "Creating Account..." : "Create Account";

        registerButton.querySelector(".button-loader").hidden =
            !isLoading;
    }
function startResendCountdown(seconds = 30) {

    clearInterval(resendInterval);

    const resendAt = Date.now() + seconds * 1000;

    resendOtpButton.disabled = true;

    function updateResendCountdown() {

        const remaining = Math.max(
            0,
            Math.ceil((resendAt - Date.now()) / 1000)
        );

        if (remaining > 0) {
            resendOtpButton.textContent =
                `Resend Code (${remaining}s)`;
        } else {
            clearInterval(resendInterval);
            resendOtpButton.textContent = "Resend Code";
            resendOtpButton.disabled = false;
        }
    }

    resendInterval = setInterval(updateResendCountdown, 1000);

    updateResendCountdown();
}    
// OTP expiry countdown
function startOtpCountdown(seconds) {

    clearInterval(countdownInterval);

    expiresAt = Date.now() + seconds * 1000;

    verifyOtpButton.disabled = false;

    otpCountdown.closest(".otp-timer")
        .classList.remove("expired");

    function updateCountdown() {

        const remaining = Math.max(
            0,
            Math.ceil((expiresAt - Date.now()) / 1000)
        );

        const minutes = Math.floor(remaining / 60);
        const secs = remaining % 60;

        otpCountdown.textContent =
            `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

        if (remaining === 0) {

            clearInterval(countdownInterval);

            verifyOtpButton.disabled = true;

            otpCountdown.closest(".otp-timer")
                .classList.add("expired");

            showMessage(
                "Your verification code has expired. Please try again.",
                "error"
            );
        }
    }

    countdownInterval = setInterval(updateCountdown, 1000);

    updateCountdown();
}


// Accept only six numeric digits
otpInput.addEventListener("input", () => {

    otpInput.value = otpInput.value
        .replace(/\D/g, "")
        .slice(0, 6);

});


// Verify registration OTP
otpForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    authMessage.hidden = true;

    const otp = otpInput.value.trim();

    if (!challengeId || !/^\d{6}$/.test(otp)) {

        showMessage(
            "Please enter a valid six-digit verification code.",
            "error"
        );

        return;
    }

    if (Date.now() >= expiresAt) {

        showMessage("Your verification code has expired.", "error");

        return;
    }

    verifyOtpButton.disabled = true;
    backToLoginButton.disabled = true;

    const buttonText =
        verifyOtpButton.querySelector(".button-text");

    const buttonLoader =
        verifyOtpButton.querySelector(".button-loader");

    buttonText.textContent = "Verifying...";
    buttonLoader.hidden = false;

    let verified = false;

    try {

        const response = await fetch(
            "/api/auth/register/verify-otp",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    challengeId,
                    otp
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            showMessage(
                data.message || "Verification failed.",
                "error"
            );

            return;
        }

        verified = true;

        clearInterval(countdownInterval);

        challengeId = null;

        registerForm.reset();
        otpInput.value = "";

        showMessage(
    "Account created successfully! Please sign in to continue.",
    "success"
);

setTimeout(() => {
    window.location.replace("/login.html");
}, 2000);

    } catch (error) {

        showMessage(
            "Unable to connect to the server. Please try again.",
            "error"
        );

    } finally {

        if (!verified) {

            verifyOtpButton.disabled = Date.now() >= expiresAt;
            backToLoginButton.disabled = false;

            buttonText.textContent = "Verify & Continue";
            buttonLoader.hidden = true;
        }
    }
});

// Resend registration OTP
resendOtpButton.addEventListener("click", async () => {

    if (!challengeId || resendOtpButton.disabled) return;

    resendOtpButton.disabled = true;
    verifyOtpButton.disabled = true;
    backToLoginButton.disabled = true;

    resendOtpButton.textContent = "Sending...";
    authMessage.hidden = true;

    try {

        const response = await fetch("/api/auth/resend-otp", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            credentials: "same-origin",

            body: JSON.stringify({
                challengeId,
                purpose: "registration"
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(
                data.message || "Unable to resend OTP.",
                "error"
            );

            return;
        }

        challengeId = data.challengeId;

        otpInput.value = "";

        startOtpCountdown(data.expiresIn);
        startResendCountdown(data.resendAfter || 30);

        showMessage(
            "A new verification code has been sent to your email.",
            "success"
        );

        otpInput.focus();

    } catch (error) {

        showMessage(
            "Unable to connect to the server. Please try again.",
            "error"
        );

    } finally {

        backToLoginButton.disabled = false;

        verifyOtpButton.disabled = Date.now() >= expiresAt;

        if (resendOtpButton.textContent === "Sending...") {
            resendOtpButton.textContent = "Resend Code";
            resendOtpButton.disabled = false;
        }
    }
});
// Return to registration form
backToLoginButton.addEventListener("click", () => {

    clearInterval(countdownInterval);
    clearInterval(resendInterval);

    resendOtpButton.disabled = true;
    resendOtpButton.textContent = "Resend Code";

    challengeId = null;
    expiresAt = 0;

    otpInput.value = "";

    passwordInput.value = "";
    confirmPasswordInput.value = "";

    otpForm.hidden = true;
    authMessage.hidden = true;

    registerForm.hidden = false;
    authHeader.hidden = false;
    authDivider.hidden = false;
    googleSignIn.hidden = false;
    authFooter.hidden = false;

    setLoading(false);

});
    // Registration form submission
    registerForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        authMessage.hidden = true;

        const name = document.getElementById("fullName").value.trim();

        const email = document.getElementById("email").value.trim();

        const mobileNumber = document
            .getElementById("mobileNumber").value.trim();

        const password = passwordInput.value;

        const confirmPassword = confirmPasswordInput.value;

        if (password.length < 8) {
            showMessage(
                "Password must contain at least 8 characters.",
                "error"
            );
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Passwords do not match.", "error");
            return;
        }

        if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
            showMessage(
                "Please enter a valid 10-digit mobile number.",
                "error"
            );
            return;
        }

        setLoading(true);

        try {

            const response = await fetch("/api/auth/register", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    name,
                    email,
                    mobileNumber,
                    password,
                    confirmPassword
                })
            });

            const data = await response.json();

            if (!response.ok) {
                showMessage(
                    data.message || "Registration failed.",
                    "error"
                );
                return;
            }
if (data.otpRequired && data.challengeId) {

    challengeId = data.challengeId;

    registerForm.hidden = true;
    authHeader.hidden = true;
    authDivider.hidden = true;
    googleSignIn.hidden = true;
    authFooter.hidden = true;

    authMessage.hidden = true;
    otpForm.hidden = false;

    otpInput.value = "";
    otpInput.focus();

    startOtpCountdown(data.expiresIn);
    startResendCountdown(30);

}
            else {

                showMessage(
                    "Unable to initiate email verification.",
                    "error"
                );
            }

        } catch (error) {

            showMessage(
                "Unable to connect to the server. Please try again.",
                "error"
            );

        } finally {

            setLoading(false);
        }
    });
});