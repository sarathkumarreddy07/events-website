document.addEventListener("DOMContentLoaded", () => {

    const get = (id) => document.getElementById(id);

    if (window.lucide) {
        lucide.createIcons();
    }

    /* ========================================
       AUTHENTICATED API REQUESTS
    ======================================== */

    async function authFetch(url, options = {}) {

        const requestOptions = {
            ...options,
            credentials: "same-origin",
            cache: "no-store"
        };

        let response = await fetch(url, requestOptions);

        if (response.status === 401) {

            const refreshResponse = await fetch("/api/auth/refresh", {
                method: "POST",
                credentials: "same-origin"
            });

            if (refreshResponse.ok) {
                response = await fetch(url, requestOptions);
            } else if (refreshResponse.status === 401) {
                window.location.replace("/login.html");
                throw new Error("Session expired");
            } else {
                throw new Error("Unable to refresh session");
            }
        }

        if (response.status === 401) {
            window.location.replace("/login.html");
            throw new Error("Session expired");
        }

        return response;
    }

    /* ========================================
       DISPLAY MESSAGES
    ======================================== */

    function showMessage(id, message, type) {

        const element = get(id);

        element.textContent = message;
        element.className = `form-message ${type}`;
        element.hidden = false;
    }

    function hideMessage(id) {
        get(id).hidden = true;
    }

    /* ========================================
       LOAD USER PROFILE
    ======================================== */

    async function loadProfile() {

        get("loadingState").hidden = false;
        get("pageError").hidden = true;
        get("profileLayout").hidden = true;

        try {

            const response = await authFetch("/api/auth/me");

            if (!response.ok) {
                throw new Error("Unable to retrieve profile");
            }

            const user = await response.json();

            const name = user.name || "User";

            // Personal information
            get("fullName").value = user.name || "";
            get("email").value = user.email || "Not provided";
            get("mobileNumber").value =
                user.mobileNumber || "Not provided";

            // Sidebar
            get("sidebarName").textContent = name;
            get("sidebarEmail").textContent =
                user.email || user.mobileNumber || "";

            get("avatarInitial").textContent =
                name.charAt(0).toUpperCase();

            // Profile picture
            const avatarImage = get("avatarImage");
            const avatarInitial = get("avatarInitial");

            avatarImage.hidden = true;
            avatarInitial.hidden = false;

            if (user.profilePicture) {

                avatarImage.onload = () => {
                    avatarImage.hidden = false;
                    avatarInitial.hidden = true;
                };

                avatarImage.onerror = () => {
                    avatarImage.hidden = true;
                    avatarInitial.hidden = false;
                };

                avatarImage.src = user.profilePicture;
            }

            // Member since
            if (user.createdAt) {

                const date = new Date(user.createdAt);

                get("memberSince").textContent =
                    "Member since " + date.toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric"
                    });
            }

            // Email verification
            const emailBadge = get("emailBadge");

            emailBadge.textContent =
                user.emailVerified ? "Verified" : "Not Verified";

            emailBadge.className =
                "verification-badge " +
                (user.emailVerified ? "verified" : "unverified");

            // Password availability
            get("passwordSection").hidden = !user.hasPassword;

            get("googlePasswordNotice").hidden =
                Boolean(user.hasPassword);

            // Google account status
            const googleStatus = get("googleConnectionStatus");

            googleStatus.textContent =
                user.googleConnected ? "Connected" : "Not Connected";

            googleStatus.className =
                "connection-badge " +
                (user.googleConnected ? "connected" : "disconnected");

            get("googleAccountEmail").textContent =
                user.googleConnected
                    ? user.email || "Google account"
                    : "No Google account connected";

            get("profileLayout").hidden = false;

        } catch (error) {

            console.error("Profile loading failed:", error);

            get("pageError").hidden = false;

        } finally {

            get("loadingState").hidden = true;
        }
    }

    /* ========================================
       UPDATE PERSONAL INFORMATION
    ======================================== */

    get("profileForm").addEventListener("submit", async (event) => {

        event.preventDefault();

        hideMessage("profileMessage");

        const name = get("fullName").value.trim();
        const button = get("saveProfileButton");

        if (name.length < 2 || name.length > 100) {

            showMessage(
                "profileMessage",
                "Name must contain 2 to 100 characters.",
                "error"
            );

            return;
        }

        button.disabled = true;
        button.textContent = "Saving...";

        try {

            const response = await authFetch("/api/auth/profile", {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ name })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Profile update failed");
            }

            get("fullName").value = data.name;
            get("sidebarName").textContent = data.name;

            get("avatarInitial").textContent =
                data.name.charAt(0).toUpperCase();

            showMessage(
                "profileMessage",
                "Profile updated successfully.",
                "success"
            );

        } catch (error) {

            showMessage(
                "profileMessage",
                error.message,
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = "Save Changes";
        }
    });

    /* ========================================
       CHANGE PASSWORD
    ======================================== */

    get("passwordForm").addEventListener("submit", async (event) => {

        event.preventDefault();

        hideMessage("passwordMessage");

        const currentPassword = get("currentPassword").value;
        const newPassword = get("newPassword").value;
        const confirmPassword = get("confirmPassword").value;

        const button = get("changePasswordButton");

        if (newPassword.length < 8 || newPassword.length > 128) {

            showMessage(
                "passwordMessage",
                "Password must contain 8 to 128 characters.",
                "error"
            );

            return;
        }

        if (newPassword !== confirmPassword) {

            showMessage(
                "passwordMessage",
                "New passwords do not match.",
                "error"
            );

            return;
        }

        if (currentPassword === newPassword) {

            showMessage(
                "passwordMessage",
                "New password must differ from your current password.",
                "error"
            );

            return;
        }

        button.disabled = true;
        button.textContent = "Updating...";

        let passwordChanged = false;

        try {

            const response = await authFetch(
                "/api/auth/change-password",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        currentPassword,
                        newPassword,
                        confirmPassword
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Password change failed");
            }

            passwordChanged = true;

            get("passwordForm").reset();

            showMessage(
                "passwordMessage",
                "Password changed successfully. Redirecting to login...",
                "success"
            );

            setTimeout(() => {
                window.location.replace("/login.html");
            }, 2000);

        } catch (error) {

            showMessage(
                "passwordMessage",
                error.message,
                "error"
            );

        } finally {

            if (!passwordChanged) {
                button.disabled = false;
                button.textContent = "Update Password";
            }
        }
    });

    /* ========================================
       PASSWORD VISIBILITY
    ======================================== */

    document.querySelectorAll(".password-toggle").forEach((button) => {

        button.addEventListener("click", () => {

            const input = get(button.dataset.target);

            const isHidden = input.type === "password";

            input.type = isHidden ? "text" : "password";

            button.innerHTML = isHidden
                ? '<i data-lucide="eye-off"></i>'
                : '<i data-lucide="eye"></i>';

            button.setAttribute(
                "aria-label",
                isHidden ? "Hide password" : "Show password"
            );

            if (window.lucide) {
                lucide.createIcons();
            }
        });
    });

    /* ========================================
       SIDEBAR NAVIGATION
    ======================================== */

    const navItems = document.querySelectorAll(
        ".sidebar-navigation a"
    );

    navItems.forEach((item) => {

        item.addEventListener("click", () => {

            navItems.forEach((link) => {
                link.classList.remove("active");
            });

            item.classList.add("active");
        });
    });

    if (navItems.length > 0) {
        navItems[0].classList.add("active");
    }

    /* ========================================
       LOGOUT
    ======================================== */

    get("logoutButton").addEventListener("click", async () => {

        const button = get("logoutButton");

        button.disabled = true;

        try {

            const response = await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "same-origin"
            });

            if (!response.ok) {
                throw new Error("Logout failed");
            }

            window.location.replace("/login.html");

        } catch (error) {

            button.textContent = "Logout failed. Retry";
            button.disabled = false;
        }
    });

    /* ========================================
       INITIALIZATION
    ======================================== */

    get("retryButton").addEventListener("click", loadProfile);

    loadProfile();

});
document.addEventListener("DOMContentLoaded", () => {

    const myProfileButton =
        document.getElementById("myProfileButton");

    if (myProfileButton) {

        myProfileButton.addEventListener("click", () => {

            window.location.href = "/profile.html";

        });
    }
});