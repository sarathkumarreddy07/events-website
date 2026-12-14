document.addEventListener("DOMContentLoaded", () => {

    if (window.lucide) {
        lucide.createIcons();
    }

    const forgotPasswordForm =
        document.getElementById("forgotPasswordForm");

    const emailInput =
        document.getElementById("email");

    const sendResetLinkButton =
        document.getElementById("sendResetLinkButton");

    const authMessage =
        document.getElementById("authMessage");

    const emailSentSection =
        document.getElementById("emailSentSection");

    const submittedEmail =
        document.getElementById("submittedEmail");

    const tryAgainButton =
        document.getElementById("tryAgainButton");

    sendResetLinkButton.disabled = false;


    // Display messages
    function showMessage(message, type) {

        authMessage.textContent = message;

        authMessage.className = `auth-message ${type}`;

        authMessage.hidden = false;
    }


    // Button loading state
    function setLoading(isLoading) {

        sendResetLinkButton.disabled = isLoading;

        sendResetLinkButton.querySelector(".button-text").textContent =
            isLoading ? "Sending Reset Link..." : "Send Reset Link";

        sendResetLinkButton.querySelector(".button-loader").hidden =
            !isLoading;
    }


    // Request password reset link
    forgotPasswordForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (sendResetLinkButton.disabled) return;

        authMessage.hidden = true;

        const email = emailInput.value.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            showMessage(
                "Please enter a valid email address.",
                "error"
            );

            return;
        }

        setLoading(true);

        try {

            const response = await fetch("/api/auth/forgot-password", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({ email })
            });

            const data = await response.json();

            if (!response.ok) {

                showMessage(
                    data.message || "Unable to send reset link.",
                    "error"
                );

                return;
            }

            // Display email confirmation screen
            submittedEmail.textContent = email;

            forgotPasswordForm.hidden = true;

            emailSentSection.hidden = false;

        } catch (error) {

            showMessage(
                "Unable to connect to the server. Please try again.",
                "error"
            );

        } finally {

            setLoading(false);
        }
    });


    // Return to email entry
    tryAgainButton.addEventListener("click", () => {

        emailSentSection.hidden = true;

        forgotPasswordForm.hidden = false;

        authMessage.hidden = true;

        emailInput.focus();
    });

});