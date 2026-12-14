document.addEventListener("DOMContentLoaded", () => {

    const resetPasswordForm =
        document.getElementById("resetPasswordForm");

    const newPasswordInput =
        document.getElementById("newPassword");

    const confirmPasswordInput =
        document.getElementById("confirmPassword");

    const resetPasswordButton =
        document.getElementById("resetPasswordButton");

    const authMessage =
        document.getElementById("authMessage");

    const invalidLinkSection =
        document.getElementById("invalidLinkSection");

    const successSection =
        document.getElementById("successSection");


    // Extract the secure token from the email link

    const params = new URLSearchParams(
        window.location.hash.substring(1)
    );

    let token = params.get("token");

    // Remove the sensitive token from the address bar
    window.history.replaceState(
        null,
        "",
        window.location.pathname
    );


    // Display messages

    function showMessage(message, type) {

        authMessage.textContent = message;
        authMessage.className = `auth-message ${type}`;
        authMessage.hidden = false;
    }


    // Check whether a reset token is present

    if (!token || !/^[a-f0-9]{64}$/.test(token)) {

        resetPasswordForm.hidden = true;
        invalidLinkSection.hidden = false;

        return;
    }


    // Display the password reset form

    resetPasswordForm.hidden = false;
    resetPasswordButton.disabled = false;


    // Password visibility

    function setupPasswordToggle(inputId, buttonId) {

        const input = document.getElementById(inputId);
        const button = document.getElementById(buttonId);

        button.addEventListener("click", () => {

            const isHidden = input.type === "password";

            input.type = isHidden ? "text" : "password";

            button.textContent = isHidden ? "Hide" : "Show";

            button.setAttribute(
                "aria-label",
                isHidden ? "Hide password" : "Show password"
            );

            button.setAttribute(
                "aria-pressed",
                String(isHidden)
            );
        });
    }

    setupPasswordToggle("newPassword", "togglePassword");

    setupPasswordToggle(
        "confirmPassword",
        "toggleConfirmPassword"
    );


    // Button loading state

    function setLoading(isLoading) {

        resetPasswordButton.disabled = isLoading;

        resetPasswordButton.querySelector(".button-text")
            .textContent = isLoading
                ? "Resetting Password..."
                : "Reset Password";

        resetPasswordButton.querySelector(".button-loader")
            .hidden = !isLoading;
    }


    // Reset password submission

    resetPasswordForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (resetPasswordButton.disabled || !token) return;

        authMessage.hidden = true;

        const newPassword = newPasswordInput.value;

        const confirmPassword = confirmPasswordInput.value;


        // Validate password

        if (newPassword.length < 8 || newPassword.length > 128) {

            showMessage(
                "Password must contain between 8 and 128 characters.",
                "error"
            );

            return;
        }


        // Validate password confirmation

        if (newPassword !== confirmPassword) {

            showMessage(
                "Passwords do not match.",
                "error"
            );

            return;
        }


        setLoading(true);

        try {

            const response = await fetch("/api/auth/reset-password", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    token,
                    newPassword,
                    confirmPassword
                })
            });


            const data = await response.json();


            if (!response.ok) {

                showMessage(
                    data.message || "Unable to reset password.",
                    "error"
                );

                return;
            }


            // Password reset successful

            token = null;

            resetPasswordForm.reset();

            resetPasswordForm.hidden = true;

            authMessage.hidden = true;

            successSection.hidden = false;


            // Redirect to Sign In

            setTimeout(() => {

                window.location.replace("/login.html");

            }, 2500);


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