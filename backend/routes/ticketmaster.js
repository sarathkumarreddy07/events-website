const express = require("express");
const authenticate = require("../middleware/authenticate");

const router = express.Router();

router.get("/events", authenticate, async (req, res) => {
    try {
        const apiKey = process.env.TICKETMASTER_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                message: "Ticketmaster API is not configured."
            });
        }

        const params = new URLSearchParams({
            apikey: apiKey
        });

        const allowedParams = [
            "keyword",
            "city",
            "countryCode",
            "classificationName",
            "sort",
            "locale",
            "startDateTime"
        ];

        for (const key of allowedParams) {
            if (typeof req.query[key] === "string") {
                params.set(key, req.query[key]);
            }
        }

        const requestedSize = Number(req.query.size) || 12;

        params.set(
            "size",
            String(Math.min(Math.max(Math.floor(requestedSize), 1), 20))
        );

        const response = await fetch(
            `https://app.ticketmaster.com/discovery/v2/events.json?${params}`,
            {
                signal: AbortSignal.timeout(10000)
            }
        );

        if (!response.ok) {
            return res.status(response.status === 429 ? 429 : 502).json({
                message: "Unable to retrieve Ticketmaster events."
            });
        }

        const data = await response.json();

        return res.json(data);

    } catch (error) {
        console.error("Ticketmaster request failed:", error.message);

        return res.status(502).json({
            message: "Unable to connect to Ticketmaster."
        });
    }
});

module.exports = router;