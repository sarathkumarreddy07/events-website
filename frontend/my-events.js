document.addEventListener("DOMContentLoaded", () => {

    const loadingState = document.getElementById("loadingState");
    const errorState = document.getElementById("errorState");
    const errorMessage = document.getElementById("errorMessage");
    const dashboardContent = document.getElementById("dashboardContent");
    const eventsGrid = document.getElementById("eventsGrid");
    const emptyState = document.getElementById("emptyState");
    const noResultsState = document.getElementById("noResultsState");
    const eventSearch = document.getElementById("eventSearch");
    const statusFilter = document.getElementById("statusFilter");

    let allEvents = [];
    let toastTimer;

    function initializeIcons() {
        if (window.lucide) {
            lucide.createIcons();
        }
    }

    // Authenticated API requests

   async function authFetch(url, options = {}) {
    let response = await fetch(url, {
        ...options,
        credentials: "same-origin",
        cache: "no-store"
    });

    if (response.status === 401) {
        const refreshResponse = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "same-origin"
        });

        if (refreshResponse.ok) {
            response = await fetch(url, {
                ...options,
                credentials: "same-origin",
                cache: "no-store"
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

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    // Format event date

    function formatDate(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Date unavailable";
        }

        return date.toLocaleString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        });
    }

    // Format ticket price

    function formatPrice(event) {
        if (event.ticketType === "free") {
            return "Free";
        }

        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(event.ticketPrice);
    }

    // Category icons and banner styles

    function getCategoryStyle(category) {
        const categories = {
            "Music": ["music", "music"],
            "Comedy": ["comedy", "laugh"],
            "Sports": ["sports", "trophy"],
            "Workshop": ["workshop", "book-open"],
            "Influencer Meetup": ["community", "users"],
            "Art": ["art", "palette"],
            "Gaming": ["gaming", "gamepad-2"],
            "Community": ["community", "users"],
            "Business": ["business", "briefcase"],
            "Other": ["other", "calendar-days"]
        };

        return categories[category] || ["other", "calendar-days"];
    }

    // Dashboard statistics

    function updateStatistics() {
        document.getElementById("totalEvents").textContent =
            allEvents.length;

        document.getElementById("publishedEvents").textContent =
            allEvents.filter(event => event.status === "published").length;

        document.getElementById("ticketsSold").textContent =
            allEvents.reduce((total, event) => {
                return total + (Number(event.ticketsSold) || 0);
            }, 0);

        document.getElementById("totalRevenue").textContent = "—";
    }

    // Generate individual event card

    function createEventCard(event) {
        const [categoryClass, categoryIcon] =
            getCategoryStyle(event.category);

        const totalTickets = Number(event.totalTickets) || 0;
        const soldTickets = Number(event.ticketsSold) || 0;

        const availableTickets = Math.max(
            totalTickets - soldTickets,
            0
        );

        const progress = totalTickets > 0
            ? Math.min(100, Math.max(0, soldTickets / totalTickets * 100))
            : 0;

        const location = event.eventType === "online"
            ? "Online Event"
            : [
                event.location?.venue,
                event.location?.city
            ].filter(Boolean).join(", ") || "Location unavailable";

        const allowedStatuses = [
            "published",
            "draft",
            "cancelled",
            "completed"
        ];

        const status = allowedStatuses.includes(event.status)
            ? event.status
            : "draft";

        const eventId = encodeURIComponent(event._id);

        const eventURL = `/event-details.html?id=${eventId}`;

        const actions = status === "published"
            ? `
                <a href="${eventURL}"
                   class="event-action view-button">

                    <i data-lucide="eye"></i>
                    View Event
                </a>

                <button type="button"
                        class="event-action share-button"
                        data-event-id="${eventId}">

                    <i data-lucide="share-2"></i>
                    Share
                </button>
            `
            : `
                <button class="event-action view-button" disabled>
                    Not Published
                </button>
            `;
        const posterHTML = event.posterUrl &&
    event.posterUrl.startsWith("https://res.cloudinary.com/guegtchj/image/upload/")
    ? `
        <img
            src="${escapeHTML(event.posterUrl)}"
            alt="${escapeHTML(event.title)} poster"
            loading="lazy"
            onerror="this.hidden = true; this.nextElementSibling.hidden = false;"
        >

        <i data-lucide="${categoryIcon}" hidden></i>
    `
    : `<i data-lucide="${categoryIcon}"></i>`;
        return `
            <article class="event-card">

                <div class="event-banner ${categoryClass}">

                    ${posterHTML}

                    <span class="status-badge ${status}">
                        ${status}
                    </span>

                </div>

                <div class="event-content">

                    <p class="event-category">
                        ${escapeHTML(event.category)}
                    </p>

                    <h3 class="event-title">
                        ${escapeHTML(event.title)}
                    </h3>

                    <div class="event-info">
                        <i data-lucide="calendar-days"></i>
                        <span>
                            ${escapeHTML(formatDate(event.startDateTime))}
                        </span>
                    </div>

                    <div class="event-info">
                        <i data-lucide="map-pin"></i>
                        <span>${escapeHTML(location)}</span>
                    </div>

                    <div class="ticket-summary">

                        <div>
                            <span>Ticket Price</span>

                            <strong class="ticket-price
                                ${event.ticketType === "free" ? "free" : ""}">

                                ${escapeHTML(formatPrice(event))}
                            </strong>
                        </div>

                        <div>
                            <span>Available Tickets</span>
                            <strong>${availableTickets}</strong>
                        </div>

                    </div>

                    <div class="ticket-progress">

                        <div class="progress-label">
                            <span>Tickets Sold</span>
                            <span>${soldTickets} / ${totalTickets}</span>
                        </div>

                        <div class="progress-track">
                            <div class="progress-fill"
                                 style="width: ${progress}%">
                            </div>
                        </div>

                    </div>

                    <div class="event-actions">
                    <button
    type="button"
    class="event-action delete-button"
    data-event-id="${event._id}"
    ${event.ticketsSold > 0 ? "disabled" : ""}
>
    <i data-lucide="trash-2"></i>
    Delete
</button>
                        ${actions}
                    </div>

                </div>

            </article>
        `;
    }
    eventsGrid.addEventListener("click", async (e) => {
    const deleteButton = e.target.closest(".delete-button");

    if (!deleteButton || deleteButton.disabled) return;

    const eventId = deleteButton.dataset.eventId;

    const confirmed = window.confirm(
        "Are you sure you want to permanently delete this event? This action cannot be undone."
    );

    if (!confirmed) return;

    deleteButton.disabled = true;
    deleteButton.textContent = "Deleting...";

    try {
        const response = await authFetch(
            `/api/events/my-events/${encodeURIComponent(eventId)}`,
            {
                method: "DELETE"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete event.");
        }

        await loadEvents();

        showToast("Event deleted successfully");

    } catch (error) {
        showToast(error.message, true);

        deleteButton.disabled = false;
        deleteButton.innerHTML = `
            <i data-lucide="trash-2"></i>
            Delete
        `;

        lucide.createIcons();
    }
});

    // Search and filter events

    function renderEvents() {
        const search = eventSearch.value.trim().toLowerCase();
        const selectedStatus = statusFilter.value;

        const filteredEvents = allEvents.filter(event => {

            const searchableText = [
                event.title,
                event.category,
                event.location?.city,
                event.location?.venue
            ].filter(Boolean).join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(search);

            const matchesStatus =
                selectedStatus === "all" ||
                event.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        emptyState.hidden = allEvents.length !== 0;

        noResultsState.hidden =
            allEvents.length === 0 ||
            filteredEvents.length !== 0;

        eventsGrid.hidden = filteredEvents.length === 0;

        eventsGrid.innerHTML = filteredEvents
            .map(createEventCard)
            .join("");

        initializeIcons();
    }

    // Load events from MongoDB through the API

    async function loadEvents() {
        loadingState.hidden = false;
        errorState.hidden = true;
        dashboardContent.hidden = true;

        try {
            const response = await authFetch("/api/events/my-events");

            if (!response.ok) {
                throw new Error("Unable to retrieve your events.");
            }

            const data = await response.json();

            if (!Array.isArray(data.events)) {
                throw new Error("Invalid response from the server.");
            }

            allEvents = data.events;

            updateStatistics();
            renderEvents();

            dashboardContent.hidden = false;

        } catch (error) {
            errorMessage.textContent = error.message;
            errorState.hidden = false;

        } finally {
            loadingState.hidden = true;
        }
    }

    // Toast notifications

    function showToast(message, isError = false) {
        const toast = document.getElementById("toast");
        const toastMessage = document.getElementById("toastMessage");

        toastMessage.textContent = message;

        toast.classList.toggle("error", isError);
        toast.hidden = false;

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.hidden = true;
        }, 3000);
    }

    // Share event link

    eventsGrid.addEventListener("click", async event => {
        const button = event.target.closest(".share-button");

        if (!button) {
            return;
        }

        const eventURL =
            `${window.location.origin}/event-details.html?id=${button.dataset.eventId}`;

        try {
            await navigator.clipboard.writeText(eventURL);

            showToast("Event link copied to clipboard!");

        } catch (error) {
            showToast("Unable to copy the event link.", true);
        }
    });

    // Event listeners

    eventSearch.addEventListener("input", renderEvents);

    statusFilter.addEventListener("change", renderEvents);

    document.getElementById("retryButton")
        .addEventListener("click", loadEvents);

    document.getElementById("clearFiltersButton")
        .addEventListener("click", () => {
            eventSearch.value = "";
            statusFilter.value = "all";
            renderEvents();
        });

    // Initialize dashboard

    initializeIcons();
    loadEvents();
});