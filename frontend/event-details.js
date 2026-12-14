document.addEventListener("DOMContentLoaded", () => {

    const loadingState = document.getElementById("loadingState");
    const errorState = document.getElementById("errorState");
    const errorMessage = document.getElementById("errorMessage");
    const eventContent = document.getElementById("eventContent");

    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("id");

    let toastTimer;

    // Initialize icons

    function initializeIcons() {
        if (window.lucide) {
            lucide.createIcons();
        }
    }

    // Set element text safely

    function setText(id, value) {
        document.getElementById(id).textContent = value ?? "";
    }

    // Format date and time

    function formatDate(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Date unavailable";
        }

        return date.toLocaleString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        });
    }

    // Format ticket price

    function formatPrice(price) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(price);
    }

    // Category styles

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

    // Render event banner

    function renderBanner(event) {
        const banner = document.getElementById("eventBanner");
        const placeholder = document.getElementById("bannerPlaceholder");
        const poster = document.getElementById("eventPoster");

        const [categoryClass, categoryIcon] =
            getCategoryStyle(event.category);

        banner.className = `event-banner ${categoryClass}`;

        const icon = document.createElement("i");

        icon.setAttribute("data-lucide", categoryIcon);

        const brand = document.createElement("span");

        brand.textContent = "SPOT EVENTS";

        placeholder.replaceChildren(icon, brand);

        placeholder.hidden = false;
        poster.hidden = true;

        if (event.posterUrl) {
            try {
                const posterURL = new URL(
                    event.posterUrl,
                    window.location.origin
                );

                if (!["http:", "https:"].includes(posterURL.protocol)) {
                    return;
                }

                poster.onload = () => {
                    poster.hidden = false;
                    placeholder.hidden = true;
                };

                poster.onerror = () => {
                    poster.hidden = true;
                    placeholder.hidden = false;
                };

                poster.alt = `${event.title} poster`;
                poster.src = posterURL.href;

            } catch (error) {
                console.error("Invalid poster URL:", error);
            }
        }
    }

    // Render event location

    function renderLocation(event) {
        const physicalLocation =
            document.getElementById("physicalLocation");

        const onlineLocation =
            document.getElementById("onlineLocation");

        const isOnline = event.eventType === "online";

        physicalLocation.hidden = isOnline;
        onlineLocation.hidden = !isOnline;

        if (!isOnline) {
            setText(
                "eventVenue",
                event.location?.venue || "Venue unavailable"
            );

            setText(
                "eventCity",
                event.location?.city || ""
            );

            setText(
                "eventAddress",
                event.location?.address || ""
            );
        }
    }

    // Render ticket information

    function renderTickets(event) {
        const totalTickets = Number(event.totalTickets) || 0;
        const soldTickets = Number(event.ticketsSold) || 0;

        const availableTickets = Math.max(
            totalTickets - soldTickets,
            0
        );

        const progress = totalTickets > 0
            ? Math.min(
                100,
                Math.max(0, soldTickets / totalTickets * 100)
            )
            : 0;

        const priceElement = document.getElementById("ticketPrice");
        const bookButton = document.getElementById("bookButton");

        const isFree = event.ticketType === "free";

        priceElement.textContent = isFree
            ? "Free"
            : formatPrice(event.ticketPrice);

        priceElement.classList.toggle("free", isFree);

        setText(
            "ticketPriceNote",
            isFree ? "Free entry" : "Price per ticket"
        );

        setText("availableTickets", availableTickets);

        document.getElementById("ticketProgress").style.width =
            `${progress}%`;

        setText(
            "ticketAvailabilityMessage",
            `${soldTickets} of ${totalTickets} tickets booked`
        );

        const eventStarted =
            new Date(event.startDateTime) <= new Date();

        // Booking will be implemented separately

        bookButton.disabled = true;

        if (eventStarted) {

            bookButton.textContent = "Booking Closed";

            setText(
                "bookingNote",
                "This event has already started or ended."
            );

        } else if (availableTickets === 0) {

            bookButton.textContent = "Sold Out";

            setText(
                "bookingNote",
                "No tickets are currently available."
            );

        } else {

            bookButton.textContent = isFree
                ? "Register for Free"
                : "Book Now";

            setText(
                "bookingNote",
                "Online booking will be available soon."
            );
        }
    }

    // Render complete event details

    function renderEvent(event) {

        document.title = `${event.title} | Spot Events`;

        setText("eventTitle", event.title);
        setText("eventCategory", event.category);
        setText("eventDescription", event.description);

        setText("eventStatus", "Published");

        setText(
            "eventStartDate",
            formatDate(event.startDateTime)
        );

        setText(
            "eventEndDate",
            formatDate(event.endDateTime)
        );

        const timezone =
            Intl.DateTimeFormat().resolvedOptions().timeZone;

        setText(
            "eventTimezone",
            `All times displayed in ${timezone}`
        );

        const organizerName =
            event.organizerName || "Event Organizer";

        setText("organizerName", organizerName);
        setText("organizerFullName", organizerName);

        setText(
            "organizerInitial",
            organizerName.charAt(0).toUpperCase()
        );

        renderBanner(event);
        renderLocation(event);
        renderTickets(event);

        eventContent.hidden = false;

        initializeIcons();
    }

    // Fetch event details from backend

    async function loadEvent() {

        loadingState.hidden = false;
        errorState.hidden = true;
        eventContent.hidden = true;

        try {

            if (!eventId || !/^[a-fA-F0-9]{24}$/.test(eventId)) {
                throw new Error("Invalid or missing event ID.");
            }

            const response = await fetch(
                `/api/events/${encodeURIComponent(eventId)}`,
                {
                    cache: "no-store"
                }
            );

            if (response.status === 404) {
                throw new Error(
                    "This event does not exist or is no longer published."
                );
            }

            if (!response.ok) {
                throw new Error("Unable to load event details.");
            }

            const event = await response.json();

            renderEvent(event);

        } catch (error) {

            errorMessage.textContent = error.message;

            errorState.hidden = false;

            console.error("Event loading failed:", error);

        } finally {

            loadingState.hidden = true;

        }
    }

    // Toast notification

    function showToast(message, isError = false) {

        const toast = document.getElementById("toast");

        setText("toastMessage", message);

        toast.classList.toggle("error", isError);

        toast.hidden = false;

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.hidden = true;
        }, 3000);
    }

    // Share event

    document.getElementById("shareButton")
        .addEventListener("click", async () => {

            const eventURL = new URL(
                "/event-details.html",
                window.location.origin
            );

            eventURL.searchParams.set("id", eventId);

            try {

                await navigator.clipboard.writeText(eventURL.href);

                showToast("Event link copied to clipboard!");

            } catch (error) {

                showToast("Unable to copy event link.", true);

            }
        });

    // Initialize page

    initializeIcons();

    loadEvent();
});