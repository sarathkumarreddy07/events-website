document.addEventListener("DOMContentLoaded", () => {
    if (window.lucide) {
        lucide.createIcons();
    }
});
document.addEventListener("DOMContentLoaded", async () => {
    if (window.lucide) {
        lucide.createIcons();
    }

    const form = document.getElementById("createEventForm");
    const publishButton = document.getElementById("publishButton");
    const formMessage = document.getElementById("formMessage");

    const locationFields = document.getElementById("locationFields");
    const priceField = document.getElementById("priceField");
    const ticketPrice = document.getElementById("ticketPrice");

    const venue = document.getElementById("venue");
    const city = document.getElementById("city");
    const address = document.getElementById("address");

    const successOverlay = document.getElementById("successOverlay");
    const viewEventButton = document.getElementById("viewEventButton");

    const startDateTime = document.getElementById("startDateTime");
    const endDateTime = document.getElementById("endDateTime");

    let isSubmitting = false;

    // Display inline messages

    function showMessage(message, type = "error") {
        formMessage.textContent = message;
        formMessage.className = type;
    }

    function clearMessage() {
        formMessage.textContent = "";
        formMessage.className = "";
    }

    // Authenticated API requests

    async function authFetch(url, options = {}) {
        let response = await fetch(url, {
            ...options,
            credentials: "same-origin"
        });

        if (response.status === 401) {
            const refreshResponse = await fetch("/api/auth/refresh", {
                method: "POST",
                credentials: "same-origin"
            });

            if (refreshResponse.ok) {
                response = await fetch(url, {
                    ...options,
                    credentials: "same-origin"
                });
            } else if (refreshResponse.status === 401) {
                window.location.replace("/login.html");
                throw new Error("Please log in again.");
            } else {
                throw new Error("Unable to refresh your session.");
            }
        }

        if (response.status === 401) {
            window.location.replace("/login.html");
            throw new Error("Please log in again.");
        }

        return response;
    }

    // Load logged-in user information

    async function loadUser() {
        publishButton.disabled = true;

        try {
            const response = await authFetch("/api/auth/me", {
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error("Unable to load your account.");
            }

            const user = await response.json();

            document.getElementById("organizerName").value =
                user.name || "";

            document.getElementById("contactEmail").value =
                user.email || "";

            document.getElementById("contactNumber").value =
                user.mobileNumber || "";

            publishButton.disabled = false;

        } catch (error) {
            showMessage(error.message);
        }
    }

    // Online or in-person event

    function updateLocationFields() {
        const eventType = document.querySelector(
            'input[name="eventType"]:checked'
        ).value;

        const isInPerson = eventType === "in-person";

        locationFields.hidden = !isInPerson;

        [venue, city, address].forEach(field => {
            field.required = isInPerson;
            field.disabled = !isInPerson;
        });
    }

    document.querySelectorAll('input[name="eventType"]')
        .forEach(input => {
            input.addEventListener("change", updateLocationFields);
        });

    // Free or paid event

    function updateTicketFields() {
        const ticketType = document.querySelector(
            'input[name="ticketType"]:checked'
        ).value;

        const isPaid = ticketType === "paid";

        priceField.hidden = !isPaid;
        ticketPrice.required = isPaid;
        ticketPrice.disabled = !isPaid;
    }

    document.querySelectorAll('input[name="ticketType"]')
        .forEach(input => {
            input.addEventListener("change", updateTicketFields);
        });

    // Date validation

    function toLocalDateTime(date) {
        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        return localDate.toISOString().slice(0, 16);
    }

    startDateTime.min = toLocalDateTime(new Date());
    endDateTime.min = startDateTime.min;

    startDateTime.addEventListener("change", () => {
        endDateTime.min = startDateTime.value || startDateTime.min;
    });

    // Publish event

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (isSubmitting || publishButton.disabled) {
            return;
        }

        clearMessage();

        const start = new Date(startDateTime.value);
        const end = new Date(endDateTime.value);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime())
        ) {
            showMessage("Please enter valid event dates.");
            return;
        }

        if (start <= new Date()) {
            showMessage("The event must start in the future.");
            return;
        }

        if (end <= start) {
            showMessage("End time must be after the start time.");
            return;
        }

        const eventType = document.querySelector(
            'input[name="eventType"]:checked'
        ).value;

        const ticketType = document.querySelector(
            'input[name="ticketType"]:checked'
        ).value;

        const price = ticketType === "paid"
            ? Number(ticketPrice.value)
            : 0;

        const totalTickets = Number(
            document.getElementById("totalTickets").value
        );

        if (
            ticketType === "paid" &&
            (!Number.isFinite(price) || price <= 0)
        ) {
            showMessage("Please enter a valid ticket price.");
            return;
        }

        if (!Number.isInteger(totalTickets) || totalTickets < 1) {
            showMessage("Please enter a valid ticket quantity.");
            return;
        }

        const eventData = {
            title: document.getElementById("title").value.trim(),

            description: document.getElementById(
                "description"
            ).value.trim(),

            category: document.getElementById("category").value,

            startDateTime: start.toISOString(),

            endDateTime: end.toISOString(),

            eventType,

            ticketType,

            ticketPrice: price,

            totalTickets,

            organizerName: document.getElementById(
                "organizerName"
            ).value.trim(),

            contactEmail: document.getElementById(
                "contactEmail"
            ).value.trim(),

            contactNumber: document.getElementById(
                "contactNumber"
            ).value.trim()
        };

        if (eventType === "in-person") {
            eventData.location = {
                venue: venue.value.trim(),
                city: city.value.trim(),
                address: address.value.trim()
            };
        }

        isSubmitting = true;
        publishButton.disabled = true;
        publishButton.textContent = "Publishing your event...";

        let published = false;
        
        try {
    const posterFile = document.getElementById("eventPoster").files[0];

    if (posterFile) {
        publishButton.textContent = "Uploading poster...";

        const formData = new FormData();
        formData.append("poster", posterFile);

        const uploadResponse = await authFetch(
            "/api/uploads/event-poster",
            {
                method: "POST",
                body: formData
            }
        );

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
            throw new Error(
                uploadData.message || "Unable to upload poster."
            );
        }

        if (!uploadData.posterUrl || !uploadData.publicId) {
            throw new Error("Invalid poster upload response.");
        }

        eventData.posterUrl = uploadData.posterUrl;
        eventData.posterPublicId = uploadData.publicId;
    }

    publishButton.textContent = "Publishing your event...";

    const response = await authFetch("/api/events", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(eventData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to publish your event."
                );
            }

            published = true;

            viewEventButton.href =
                `/event-details.html?id=${encodeURIComponent(data.event._id)}`;

            successOverlay.hidden = false;

            document.body.style.overflow = "hidden";

            viewEventButton.focus();

        } catch (error) {
            showMessage(error.message || "Something went wrong.");

        } finally {
            isSubmitting = false;
            publishButton.disabled = published;

            publishButton.innerHTML = `
                <i data-lucide="rocket"></i>
                ${published ? "Event Published" : "Publish Event"}
            `;

            if (window.lucide) {
                lucide.createIcons();
            }
        }
    });

    // Initialize page

    updateLocationFields();
    updateTicketFields();

    await loadUser();
});
// ========================================
// EVENT POSTER SELECTION AND PREVIEW
// ========================================

document.addEventListener("DOMContentLoaded", () => {

    const posterInput = document.getElementById("eventPoster");
    const posterPlaceholder = document.getElementById("posterPlaceholder");
    const posterPreviewContainer = document.getElementById("posterPreviewContainer");
    const posterPreview = document.getElementById("posterPreview");
    const posterError = document.getElementById("posterError");

    const selectPosterButton = document.getElementById("selectPosterButton");
    const replacePosterButton = document.getElementById("replacePosterButton");
    const removePosterButton = document.getElementById("removePosterButton");

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    const maxFileSize = 5 * 1024 * 1024;

    let previewURL = null;

    // Open file selection

    selectPosterButton.addEventListener("click", () => {
        posterInput.click();
    });

    replacePosterButton.addEventListener("click", () => {
        posterInput.click();
    });

    // Clear selected poster

    function clearPoster() {

        if (previewURL) {
            URL.revokeObjectURL(previewURL);
            previewURL = null;
        }

        posterInput.value = "";
        posterPreview.removeAttribute("src");

        posterPreviewContainer.hidden = true;
        posterPlaceholder.hidden = false;
    }

    // Validate and preview selected image

    posterInput.addEventListener("change", () => {

        posterError.textContent = "";

        const file = posterInput.files[0];

        if (!file) {
            clearPoster();
            return;
        }

        if (!allowedTypes.includes(file.type)) {

            clearPoster();

            posterError.textContent =
                "Only JPG, PNG and WebP images are allowed.";

            return;
        }

        if (file.size > maxFileSize) {

            clearPoster();

            posterError.textContent =
                "Image size must not exceed 5 MB.";

            return;
        }

        if (previewURL) {
            URL.revokeObjectURL(previewURL);
        }

        previewURL = URL.createObjectURL(file);

        posterPreview.onload = () => {
            posterPlaceholder.hidden = true;
            posterPreviewContainer.hidden = false;
        };

        posterPreview.onerror = () => {

            clearPoster();

            posterError.textContent =
                "Unable to preview this image. Please select another image.";
        };

        posterPreview.src = previewURL;
    });

    // Remove selected image

    removePosterButton.addEventListener("click", () => {

        clearPoster();

        posterError.textContent = "";
    });

});