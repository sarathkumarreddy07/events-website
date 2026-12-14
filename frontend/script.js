
/* ========================================
   NAVBAR EVENT SEARCH
======================================== */

document.addEventListener("DOMContentLoaded", () => {

    const searchInput = document.getElementById("searchInput");
    const searchResults = document.getElementById("searchResults");
    const clearBtn = document.getElementById("clearSearch");
    const category = document.getElementById("navCategory");
    const city = document.getElementById("navCity");

    let debounceTimer;
    let controller;

    function showMessage(message) {
        searchResults.replaceChildren();

        const element = document.createElement("div");

        element.className = "spot-search-message";
        element.textContent = message;

        searchResults.appendChild(element);
        searchResults.style.display = "block";
    }

    function closeResults() {
        clearTimeout(debounceTimer);
        controller?.abort();

        searchResults.replaceChildren();
        searchResults.style.display = "none";
    }

    function scheduleSearch() {

        clearTimeout(debounceTimer);
        controller?.abort();

        const keyword = searchInput.value.trim();
        const selectedCategory = category.value;
        const selectedCity = city.value.trim();

        if (
            keyword.length < 2 &&
            !selectedCategory &&
            selectedCity.length < 2
        ) {
            closeResults();
            return;
        }

        debounceTimer = setTimeout(searchEvents, 400);
    }

    async function searchEvents() {

        controller?.abort();

        const request = new AbortController();
        controller = request;

        const params = new URLSearchParams({
    size: "8"
});

        const keyword = searchInput.value.trim();
        const selectedCity = city.value.trim();

        if (keyword.length >= 2) {
            params.set("keyword", keyword);
        }

        if (category.value) {
            params.set("classificationName", category.value);
        }

        if (selectedCity.length >= 2) {
            params.set("city", selectedCity);
        }

        showMessage("Searching events...");

        try {

            const response = await fetch(
    `/api/ticketmaster/events?${params}`,
    {
        signal: request.signal,
        credentials: "same-origin"
    }
);

            if (!response.ok) {
                throw new Error(`Search failed: ${response.status}`);
            }

            const data = await response.json();

            if (request.signal.aborted) return;

            const events = data._embedded?.events || [];

            if (!events.length) {
                showMessage("No matching events found.");
                return;
            }

            searchResults.replaceChildren();

            events.forEach(event => {

                const link = document.createElement("a");

                try {
                    const url = new URL(event.url);

                    if (url.protocol !== "https:") return;

                    link.href = url.href;

                } catch {
                    return;
                }

                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.className = "spot-search-result";

                const imageURL = event.images?.[0]?.url;

                if (imageURL) {
                    const image = document.createElement("img");

                    image.src = imageURL;
                    image.alt = "";
                    image.loading = "lazy";

                    link.appendChild(image);
                }

                const details = document.createElement("div");

                const name = document.createElement("strong");
                name.textContent = event.name;

                const venue = event._embedded?.venues?.[0];

                const location = document.createElement("small");

                location.textContent = [
                    venue?.name,
                    venue?.city?.name
                ].filter(Boolean).join(", ") || "Location unavailable";

                const date = document.createElement("small");

                date.textContent =
                    event.dates?.start?.localDate || "Date unavailable";

                details.append(name, location, date);
                link.appendChild(details);

                searchResults.appendChild(link);
            });

            if (!searchResults.children.length) {
                showMessage("No available event links found.");
                return;
            }

            searchResults.style.display = "block";

        } catch (error) {

            if (error.name === "AbortError") return;

            console.error(error);

            showMessage("Unable to retrieve events. Please try again.");
        }
    }

    searchInput.addEventListener("input", scheduleSearch);

    category.addEventListener("change", scheduleSearch);

    city.addEventListener("input", scheduleSearch);

    clearBtn.addEventListener("click", () => {

        searchInput.value = "";
        category.value = "";
        city.value = "";

        closeResults();

        searchInput.focus();
    });

    document.addEventListener("click", event => {

        if (!event.target.closest(".spot-navbar")) {
            closeResults();
        }
    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closeResults();
        }
    });

});
/* ========================================
   PROFILE DROPDOWN
======================================== */

document.addEventListener("DOMContentLoaded", async () => {

    const profileContainer = document.getElementById("profileContainer");
    const profileButton = document.getElementById("profileButton");
    const profileDropdown = document.getElementById("profileDropdown");
    const profileImage = document.getElementById("profileImage");
    const profileInitial = document.getElementById("profileInitial");
    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");
    const profileLogout = document.getElementById("profileLogout");

    if (!profileContainer) return;

    // Initialize icons
    if (window.lucide) {
        lucide.createIcons();
    }

    // Open and close dropdown
    function setDropdown(open) {
        profileDropdown.hidden = !open;
        profileButton.setAttribute("aria-expanded", String(open));
    }

    profileButton.addEventListener("click", () => {
        setDropdown(profileDropdown.hidden);
    });

    // Close when clicking outside
    document.addEventListener("click", (event) => {
        if (!profileContainer.contains(event.target)) {
            setDropdown(false);
        }
    });

    // Close when pressing Escape
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            setDropdown(false);
        }
    });

    // Load user profile
    async function loadProfile() {

        try {

            let response = await fetch("/api/auth/me", {
                credentials: "same-origin",
                cache: "no-store"
            });

            // Refresh expired access token
            if (response.status === 401) {

                const refreshResponse = await fetch("/api/auth/refresh", {
                    method: "POST",
                    credentials: "same-origin"
                });

                if (refreshResponse.ok) {

                    response = await fetch("/api/auth/me", {
                        credentials: "same-origin",
                        cache: "no-store"
                    });

                } else if (refreshResponse.status === 401) {

                    window.location.replace("/login.html");
                    return;

                } else {
                    throw new Error("Session refresh failed");
                }
            }

            if (response.status === 401) {
                window.location.replace("/login.html");
                return;
            }

            if (!response.ok) {
                throw new Error("Unable to load profile");
            }

            const user = await response.json();
            document.body.classList.remove("auth-loading");

            const displayName = user.name || "User";

            profileName.textContent = displayName;

            profileEmail.textContent =
                user.email || user.mobileNumber || "";

            profileInitial.textContent =
                displayName.charAt(0).toUpperCase();

            // Google profile picture
            if (user.profilePicture) {

                profileImage.onload = () => {
                    profileImage.hidden = false;
                    profileInitial.hidden = true;
                };

                profileImage.onerror = () => {
                    profileImage.hidden = true;
                    profileInitial.hidden = false;
                };

                profileImage.src = user.profilePicture;
            }

            profileContainer.hidden = false;

       } catch (error) {

    console.error("Profile loading failed:", error);

    const loader = document.getElementById("authLoader");

    if (loader) {
        loader.replaceChildren();

        const message = document.createElement("p");
        message.textContent =
            "Unable to verify your session. Please try again.";
        message.setAttribute("role", "alert");

        const retryButton = document.createElement("button");
        retryButton.textContent = "Retry";
        retryButton.className = "auth-retry-button";

        retryButton.addEventListener("click", () => {
            window.location.reload();
        });

        loader.append(message, retryButton);
    }
}
    }

    // Logout
    profileLogout.addEventListener("click", async () => {

        profileLogout.disabled = true;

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

            console.error("Logout failed:", error);

            profileLogout.textContent = "Logout failed. Retry";
            profileLogout.disabled = false;
        }
    });

    await loadProfile();

});
// ========================================
// COMMUNITY EVENTS
// ========================================

document.addEventListener("DOMContentLoaded", () => {

    const eventsGrid = document.getElementById("communityEventsGrid");
    const loadingState = document.getElementById("communityLoading");
    const emptyState = document.getElementById("communityEmpty");
    const errorState = document.getElementById("communityError");
    const retryButton = document.getElementById("communityRetryButton");

    if (!eventsGrid) {
        return;
    }

    // Safely render text

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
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

    // Generate event card

    function createCommunityEventCard(event) {

        const [categoryClass, categoryIcon] =
            getCategoryStyle(event.category);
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
        const location = event.eventType === "online"
            ? "Online Event"
            : [
                event.location?.venue,
                event.location?.city
            ].filter(Boolean).join(", ") || "Location unavailable";

        const availableTickets = Math.max(
            (Number(event.totalTickets) || 0) -
            (Number(event.ticketsSold) || 0),
            0
        );

        const eventURL =
            `/event-details.html?id=${encodeURIComponent(event._id)}`;

        return `
            <article class="community-event-card">

                <div class="community-event-banner ${categoryClass}">

    ${posterHTML}

    <span class="community-creator-badge">
        Community Event
    </span>

</div>

                <div class="community-event-content">

                    <p class="community-event-category">
                        ${escapeHTML(event.category)}
                    </p>

                    <h3 class="community-event-title">
                        ${escapeHTML(event.title)}
                    </h3>

                    <div class="community-event-info">

                        <i data-lucide="calendar-days"></i>

                        <span>
                            ${escapeHTML(formatDate(event.startDateTime))}
                        </span>

                    </div>

                    <div class="community-event-info">

                        <i data-lucide="map-pin"></i>

                        <span>
                            ${escapeHTML(location)}
                        </span>

                    </div>

                    <div class="community-event-info">

                        <i data-lucide="user-round"></i>

                        <span>
                            ${escapeHTML(event.organizerName)}
                        </span>

                    </div>

                    <div class="community-event-price-row">

                        <strong class="community-event-price
                            ${event.ticketType === "free" ? "free" : ""}">

                            ${escapeHTML(formatPrice(event))}

                        </strong>

                        <span class="community-ticket-count">

                            ${availableTickets > 0
                                ? `${availableTickets} tickets available`
                                : "Sold Out"}

                        </span>

                    </div>

                    <a href="${eventURL}"
                       class="community-view-button">

                        View Event

                        <i data-lucide="arrow-right"></i>

                    </a>

                </div>

            </article>
        `;
    }

    // Retrieve published events

    async function loadCommunityEvents() {

        loadingState.hidden = false;
        eventsGrid.hidden = true;
        emptyState.hidden = true;
        errorState.hidden = true;

        try {

            const response = await fetch("/api/events", {
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error("Unable to retrieve community events.");
            }

            const data = await response.json();

            if (!Array.isArray(data.events)) {
                throw new Error("Invalid server response.");
            }

            const events = data.events;

            if (events.length === 0) {

                eventsGrid.innerHTML = "";
                emptyState.hidden = false;

                return;
            }

            eventsGrid.innerHTML = events
                .map(createCommunityEventCard)
                .join("");

            eventsGrid.hidden = false;

        } catch (error) {

            console.error("Community events loading failed:", error);

            errorState.hidden = false;

        } finally {

            loadingState.hidden = true;

            if (window.lucide) {
                lucide.createIcons();
            }
        }
    }

    // Retry loading

    retryButton.addEventListener("click", loadCommunityEvents);

    // Initialize community events

    loadCommunityEvents();
});
/* ========================================
   DYNAMIC FEATURED EVENT CAROUSEL
======================================== */

document.addEventListener("DOMContentLoaded", () => {

    const hero = document.getElementById("featuredHero");

    if (!hero) return;

    const background = document.getElementById("featuredBackground");
    const label = document.getElementById("featuredLabel");
    const title = document.getElementById("featuredTitle");
    const description = document.getElementById("featuredDescription");
    const date = document.getElementById("featuredDate");
    const location = document.getElementById("featuredLocation");
    const bookingLink = document.getElementById("featuredBookingLink");

    const controls = document.getElementById("featuredControls");
    const dotsContainer = document.getElementById("featuredDots");
    const previousButton = document.getElementById("previousSlide");
    const nextButton = document.getElementById("nextSlide");
    const pauseButton = document.getElementById("pauseSlide");

    let slides = [];
    let currentIndex = 0;
    let slideTimer;

    let paused = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    let hovering = false;


    // Validate external URLs

    function safeURL(value) {
        try {
            const url = new URL(value);

            return url.protocol === "https:" ? url.href : "";
        } catch {
            return "";
        }
    }


    // Format event date

    function formatDate(value) {

        if (!value) return "Date to be announced";

        const eventDate = new Date(value);

        if (Number.isNaN(eventDate.getTime())) {
            return "Date to be announced";
        }

        return eventDate.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }


    // Fetch Ticketmaster events

    async function fetchTicketmasterEvents() {

        const params = new URLSearchParams({
            
            size: "12",
            sort: "date,asc",
            startDateTime: new Date()
                .toISOString()
                .replace(/\.\d{3}Z$/, "Z")
        });

     const url = `/api/ticketmaster/events?${params}`;

const response = await fetch(url, {
    credentials: "same-origin"
});

        if (!response.ok) {
            throw new Error("Ticketmaster events unavailable.");
        }

        const data = await response.json();

        return (data._embedded?.events || [])
            .map(event => {

                const images = [...(event.images || [])]
                    .sort((a, b) => b.width - a.width);

                const image =
                    images.find(image => image.ratio === "16_9")
                    || images[0];

                const venue = event._embedded?.venues?.[0];

                const category =
                    event.classifications?.[0]?.segment?.name
                    || "Live Entertainment";

                return {
                    source: "ticketmaster",

                    title: event.name,

                    description:
                        `Discover an exciting ${category.toLowerCase()} experience. Find your tickets and be part of the action.`,

                    image: safeURL(image?.url),

                    date: formatDate(event.dates?.start?.localDate),

                    location: [
                        venue?.name,
                        venue?.city?.name
                    ].filter(Boolean).join(", ") || "Location unavailable",

                    url: safeURL(event.url),

                    label: `FEATURED EVENT • ${category.toUpperCase()}`,

                    button: "Book Tickets"
                };

            })
            .filter(event => event.image && event.url)
            .slice(0, 5);
    }


    // Fetch Spot Events community events

    async function fetchCommunityEvents() {

        const response = await fetch("/api/events", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Community events unavailable.");
        }

        const data = await response.json();

        return (data.events || [])
            .filter(event =>
                event.posterUrl &&
                event.status === "published" &&
                new Date(event.startDateTime) > new Date()
            )
            .map(event => ({
                source: "community",

                title: event.title,

                description:
                    event.description?.length > 180
                        ? event.description.slice(0, 177) + "..."
                        : event.description || "Discover this community event.",

                image: safeURL(event.posterUrl),

                date: formatDate(event.startDateTime),

                location: event.eventType === "online"
                    ? "Online Event"
                    : [
                        event.location?.venue,
                        event.location?.city
                    ].filter(Boolean).join(", ") || "Location unavailable",

                url: `/event-details.html?id=${encodeURIComponent(event._id)}`,

                label: "FEATURED COMMUNITY EVENT",

                button: "View Event"
            }))
            .filter(event => event.image)
            .slice(0, 3);
    }


    // Display current slide

    function renderSlide(index) {

        if (!slides.length) return;

        currentIndex =
            (index + slides.length) % slides.length;

        const event = slides[currentIndex];

        background.style.backgroundImage =
            `url(${JSON.stringify(event.image)})`;

        label.textContent = event.label;
        title.textContent = event.title;
        description.textContent = event.description;
        date.textContent = event.date;
        location.textContent = event.location;

        bookingLink.href = event.url;
        bookingLink.textContent = event.button;

        if (event.source === "ticketmaster") {
            bookingLink.target = "_blank";
            bookingLink.rel = "noopener noreferrer";
        } else {
            bookingLink.removeAttribute("target");
            bookingLink.removeAttribute("rel");
        }

        dotsContainer.querySelectorAll(".featured-dot")
            .forEach((dot, dotIndex) => {

                const active = dotIndex === currentIndex;

                dot.classList.toggle("active", active);

                dot.setAttribute(
                    "aria-current",
                    active ? "true" : "false"
                );
            });
    }


    // Generate slide indicators

    function renderDots() {

        dotsContainer.innerHTML = "";

        slides.forEach((event, index) => {

            const dot = document.createElement("button");

            dot.type = "button";
            dot.className = "featured-dot";

            dot.setAttribute(
                "aria-label",
                `Show featured event ${index + 1}`
            );

            dot.addEventListener("click", () => {
                renderSlide(index);
                startSlideshow();
            });

            dotsContainer.appendChild(dot);
        });
    }


    // Automatic slideshow

    function stopSlideshow() {
        clearInterval(slideTimer);
    }

    function startSlideshow() {

        stopSlideshow();

        if (
            paused ||
            hovering ||
            document.hidden ||
            slides.length <= 1
        ) return;

        slideTimer = setInterval(() => {
            renderSlide(currentIndex + 1);
        }, 5000);
    }


    // Manual navigation

    nextButton.addEventListener("click", () => {
        renderSlide(currentIndex + 1);
        startSlideshow();
    });

    previousButton.addEventListener("click", () => {
        renderSlide(currentIndex - 1);
        startSlideshow();
    });


    // Pause on hover

    hero.addEventListener("mouseenter", () => {
        hovering = true;
        stopSlideshow();
    });

    hero.addEventListener("mouseleave", () => {
        hovering = false;
        startSlideshow();
    });


    // Pause or resume button

    function updatePauseButton() {

        pauseButton.innerHTML = paused
            ? '<i data-lucide="play"></i>'
            : '<i data-lucide="pause"></i>';

        pauseButton.setAttribute(
            "aria-label",
            paused ? "Resume slideshow" : "Pause slideshow"
        );

        if (window.lucide) {
            lucide.createIcons();
        }
    }

    pauseButton.addEventListener("click", () => {

        paused = !paused;

        updatePauseButton();
        startSlideshow();
    });

    document.addEventListener("visibilitychange", () => {
        startSlideshow();
    });


    // Initialize carousel

    async function loadFeaturedEvents() {

        const results = await Promise.allSettled([
            fetchTicketmasterEvents(),
            fetchCommunityEvents()
        ]);

        const ticketmasterEvents =
            results[0].status === "fulfilled"
                ? results[0].value
                : [];

        const communityEvents =
            results[1].status === "fulfilled"
                ? results[1].value
                : [];

        results.forEach(result => {
            if (result.status === "rejected") {
                console.warn(
                    "Featured events:",
                    result.reason
                );
            }
        });

        // Alternate community and Ticketmaster events

        const total = Math.max(
            ticketmasterEvents.length,
            communityEvents.length
        );

        for (let i = 0; i < total; i++) {

            if (communityEvents[i]) {
                slides.push(communityEvents[i]);
            }

            if (ticketmasterEvents[i]) {
                slides.push(ticketmasterEvents[i]);
            }
        }

        slides = slides.slice(0, 8);

        // Keep default hero if no events are available

        if (!slides.length) return;

        renderDots();
        renderSlide(0);

        controls.hidden = slides.length <= 1;

        updatePauseButton();
        startSlideshow();
    }

    loadFeaturedEvents();

});
/* ========================================
   GLOBAL DESTINATION EVENT DISCOVERY
======================================== */

document.addEventListener("DOMContentLoaded", () => {

    const destinationsContainer =
        document.getElementById("worldDestinations");

    if (!destinationsContainer) return;

    const resultsSection =
        document.getElementById("worldResults");

    const resultsTitle =
        document.getElementById("worldResultsTitle");

    const message =
        document.getElementById("worldMessage");

    const eventsGrid =
        document.getElementById("worldEventsGrid");

    const previousButton =
        document.getElementById("worldPrevious");

    const nextButton =
        document.getElementById("worldNext");

    const closeButton =
        document.getElementById("worldClose");

    let controller;


    /* ========================================
       DESTINATION DATA
    ======================================== */

    const destinations = [

        {
            name: "New York",
            country: "United States",
            countryCode: "US",
            city: "New York",
            image: "https://cdn.britannica.com/61/93061-050-99147DCE/Statue-of-Liberty-Island-New-York-Bay.jpg"
        },

        {
            name: "Los Angeles",
            country: "United States",
            countryCode: "US",
            city: "Los Angeles",
            image: "https://static.independent.co.uk/2024/09/26/15/iStock-1463288473-1.jpg"
        },

        {
            name: "Russia",
            country: "Europe & Asia",
            countryCode: "RU",
            image: "https://vj-prod-website-cms.s3.ap-southeast-1.amazonaws.com/depositphotos31569593xl-1767327460010.jpg"
        },

        {
            name: "Abu Dhabi",
            country: "United Arab Emirates",
            countryCode: "AE",
            city: "Abu Dhabi",
            image: "https://thumbs.dreamstime.com/b/abu-dhabi-uae-march-view-corniche-road-abu-dha-abu-dhabi-uae-march-view-corniche-road-abu-dhabi-188459444.jpg"
        },

        {
            name: "Australia",
            country: "Oceania",
            countryCode: "AU",
            image: "https://i.pinimg.com/originals/0b/54/57/0b5457a50f154d3490e7338ea4c0dcac.jpg"
        },

        {
            name: "Tamil Nadu",
            country: "India",
            countryCode: "IN",
            city: "Chennai,Coimbatore,Madurai,Tiruchirappalli,Salem,Tirunelveli",
            image: "https://deih43ym53wif.cloudfront.net/meenakshi-temple-madurai-tamil-nadu-india-shutterstock_190831037_3e7b04fcc5.jpeg"
        },

        {
            name: "Singapore",
            country: "Southeast Asia",
            countryCode: "SG",
            image: "https://www.nothingfamiliar.com/wp-content/uploads/2023/02/Merlion-Park.jpg"
        },

        {
            name: "Kerala",
            country: "India",
            countryCode: "IN",
            city: "Kochi,Thiruvananthapuram,Kozhikode,Thrissur",
            image: "https://www.tripsavvy.com/thmb/f0XYN51sbvIwgD01Upm0orKyTCI=/2121x1414/filters:no_upscale():max_bytes(150000):strip_icc()/GettyImages-110051777-58e0ec7a3df78c51624ed00c.jpg"
        },

        {
            name: "Japan",
            country: "East Asia",
            countryCode: "JP",
            image: "https://blog.japanwondertravel.com/wp-content/uploads/2020/12/manuel-cosentino-n-CMLApjfI-unsplash-scaled.jpg"
        },

        {
            name: "India",
            country: "South Asia",
            countryCode: "IN",
            image: "https://deih43ym53wif.cloudfront.net/taj-mahal-agra-india-shutterstock_88978975_77c3ca4697.jpeg"
        },

        {
            name: "China",
            country: "East Asia",
            countryCode: "CN",
            image: "https://img.magnific.com/free-photo/china-arch_1127-3673.jpg?semt=ais_hybrid&w=740&q=80"
        },

        {
            name: "South Korea",
            country: "East Asia",
            countryCode: "KR",
            image: "https://www.tripsavvy.com/thmb/UPIbBw9j7Us9pvnpkuaGGK0cbh0=/2120x1414/filters:no_upscale():max_bytes(150000):strip_icc()/GettyImages-1140551641-15a351728abc4577bcd95764c95d242c.jpg"
        }

    ];


    /* ========================================
       HELPER FUNCTIONS
    ======================================== */

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[character]
        );

    }


    function safeURL(value) {

        try {

            const url = new URL(value);

            return url.protocol === "https:"
                ? url.href
                : "";

        } catch {

            return "";

        }

    }


    function formatDate(value) {

        if (!value) return "Date to be announced";

        const date = new Date(`${value}T00:00:00`);

        if (Number.isNaN(date.getTime())) {
            return "Date to be announced";
        }

        return date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    }


    function formatPrice(event) {

        const price = event.priceRanges?.[0];

        if (!price || !Number.isFinite(price.min)) {
            return "Check ticket prices";
        }

        try {

            const amount = new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: price.currency
            }).format(price.min);

            return `From ${amount}`;

        } catch {

            return "Check ticket prices";

        }

    }


    /* ========================================
       GENERATE DESTINATION CARDS
    ======================================== */

    function renderDestinations() {

        destinationsContainer.innerHTML = destinations
            .map((destination, index) => `

                <button
                    type="button"
                    class="world-destination-card"
                    data-index="${index}"
                    aria-pressed="false"
                >

                    <img
                        src="${escapeHTML(destination.image)}"
                        alt="${escapeHTML(destination.name)}"
                        loading="lazy"
                    >

                    <div class="world-destination-content">

                        <span class="world-destination-country">
                            ${escapeHTML(destination.country)}
                        </span>

                        <strong class="world-destination-name">
                            ${escapeHTML(destination.name)}
                        </strong>

                        <span class="world-destination-action">
                            Explore Events
                            <i data-lucide="arrow-right"></i>
                        </span>

                    </div>

                </button>

            `).join("");

        destinationsContainer.querySelectorAll("img")
            .forEach(image => {
                image.addEventListener("error", () => {
                    image.style.display = "none";
                });
            });

        if (window.lucide) {
            lucide.createIcons();
        }

    }


    /* ========================================
       CREATE EVENT RESULT CARD
    ======================================== */

    function createEventCard(event) {

        const images = [...(event.images || [])]
            .sort((a, b) => b.width - a.width);

        const image =
            images.find(item => item.ratio === "16_9")
            || images[0];

        const imageURL = safeURL(image?.url);

        const eventURL = safeURL(event.url);

        const venue = event._embedded?.venues?.[0];

        const category =
            event.classifications?.[0]?.genre?.name
            || event.classifications?.[0]?.segment?.name
            || "Live Event";

        const eventLocation = [
            venue?.name,
            venue?.city?.name
        ].filter(Boolean).join(", ")
            || "Location unavailable";

        if (!eventURL) return "";

        return `

            <article class="spot-event-card">

                <div class="spot-card-image">

                    ${imageURL ? `
                        <img
                            src="${escapeHTML(imageURL)}"
                            alt="${escapeHTML(event.name)}"
                            loading="lazy"
                        >
                    ` : ""}

                    <span class="spot-card-category">
                        ${escapeHTML(category)}
                    </span>

                </div>

                <div class="spot-card-body">

                    <span class="spot-card-status">
                        TICKETMASTER
                    </span>

                    <h3 class="spot-card-title">
                        ${escapeHTML(event.name)}
                    </h3>

                    <div class="spot-card-info">

                        <i data-lucide="calendar-days"></i>

                        <span>
                            ${escapeHTML(formatDate(
                                event.dates?.start?.localDate
                            ))}
                        </span>

                    </div>

                    <div class="spot-card-info">

                        <i data-lucide="map-pin"></i>

                        <span>
                            ${escapeHTML(eventLocation)}
                        </span>

                    </div>

                    <p class="world-event-price">
                        ${escapeHTML(formatPrice(event))}
                    </p>

                    <a
                        href="${escapeHTML(eventURL)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="spot-card-button"
                    >

                        View Tickets

                        <i data-lucide="arrow-up-right"></i>

                    </a>

                </div>

            </article>

        `;

    }


    /* ========================================
       FETCH EVENTS BY DESTINATION
    ======================================== */

    async function loadDestinationEvents(destination) {

        controller?.abort();

        const request = new AbortController();

        controller = request;

        resultsSection.hidden = false;

        resultsTitle.textContent =
            `Upcoming Events in ${destination.name}`;

        eventsGrid.innerHTML = "";

        message.textContent =
            `Discovering events in ${destination.name}...`;

        const params = new URLSearchParams({

            

            countryCode: destination.countryCode,

            size: "12",

            sort: "date,asc",

            locale: "*",

            startDateTime: new Date()
                .toISOString()
                .replace(/\.\d{3}Z$/, "Z")

        });


        // Apply city-level filtering when required

        if (destination.city) {

            params.set("city", destination.city);

        }


        try {

            const response = await fetch(
    `/api/ticketmaster/events?${params}`,
    {
        signal: request.signal,
        credentials: "same-origin"
    }
);

            if (!response.ok) {

                if (response.status === 429) {
                    throw new Error(
                        "Search limit reached. Please try again later."
                    );
                }

                throw new Error(
                    "Unable to retrieve events."
                );

            }

            const data = await response.json();

            if (request.signal.aborted) return;

            const events = (data._embedded?.events || [])
                .filter(event =>
                    !["cancelled", "canceled", "postponed"]
                        .includes(event.dates?.status?.code)
                );

            if (!events.length) {

                message.textContent =
                    `No upcoming events are currently listed for ${destination.name} on Ticketmaster. Try another destination.`;

                return;

            }

            eventsGrid.innerHTML = events
                .map(createEventCard)
                .join("");

            const displayedCount =
                eventsGrid.children.length;

            if (!displayedCount) {

                message.textContent =
                    "No events with valid ticket links are currently available.";

                return;

            }

            message.textContent =
                `Showing ${displayedCount} upcoming events in ${destination.name}.`;


            eventsGrid.querySelectorAll("img")
                .forEach(image => {

                    image.addEventListener("error", () => {
                        image.style.display = "none";
                    });

                });

        } catch (error) {

            if (error.name === "AbortError") return;

            console.error(
                "Destination events error:",
                error
            );

            message.textContent =
                `${error.message} Select the destination again to retry.`;

        } finally {

            if (window.lucide) {
                lucide.createIcons();
            }

        }

    }


    /* ========================================
       DESTINATION CLICK HANDLING
    ======================================== */

    destinationsContainer.addEventListener(
        "click",
        event => {

            const card = event.target.closest(
                ".world-destination-card"
            );

            if (!card) return;

            const destination =
                destinations[Number(card.dataset.index)];

            if (!destination) return;

            destinationsContainer
                .querySelectorAll(".world-destination-card")
                .forEach(item => {

                    item.classList.remove("active");

                    item.setAttribute(
                        "aria-pressed",
                        "false"
                    );

                });

            card.classList.add("active");

            card.setAttribute("aria-pressed", "true");

            loadDestinationEvents(destination);

            resultsSection.scrollIntoView({
                behavior: window.matchMedia(
                    "(prefers-reduced-motion: reduce)"
                ).matches ? "instant" : "smooth",
                block: "start"
            });

        }
    );


    /* ========================================
       HORIZONTAL SCROLL CONTROLS
    ======================================== */

    previousButton.addEventListener("click", () => {

        destinationsContainer.scrollBy({
            left: -destinationsContainer.clientWidth * 0.8
        });

    });


    nextButton.addEventListener("click", () => {

        destinationsContainer.scrollBy({
            left: destinationsContainer.clientWidth * 0.8
        });

    });


    /* Close selected destination results */

    closeButton.addEventListener("click", () => {

        controller?.abort();

        resultsSection.hidden = true;

        eventsGrid.innerHTML = "";

        message.textContent = "";

        destinationsContainer
            .querySelectorAll(".world-destination-card")
            .forEach(card => {

                card.classList.remove("active");

                card.setAttribute(
                    "aria-pressed",
                    "false"
                );

            });

    });


    /* Initialize */

    renderDestinations();

});