const express = require("express");
const mongoose = require("mongoose");

const Event = require("../models/Event");
const authenticate = require("../middleware/authenticate");

const router = express.Router();

/* ========================================
   CREATE AND PUBLISH EVENT
======================================== */

router.post("/", authenticate, async (req, res) => {
    try {
        const {
            title,
            description,
            category,
            startDateTime,
            endDateTime,
            eventType,
            location,
            ticketType,
            ticketPrice,
            totalTickets,
            organizerName,
            contactEmail,
            posterUrl,
posterPublicId,
            contactNumber
        } = req.body || {};

        // Required text fields
        const requiredFields = {
            title,
            description,
            category,
            eventType,
            ticketType,
            organizerName,
            contactEmail
        };

        for (const [field, value] of Object.entries(requiredFields)) {
            if (typeof value !== "string" || !value.trim()) {
                return res.status(400).json({
                    message: `${field} is required`
                });
            }
        }

        // Validate event dates
        if (
            typeof startDateTime !== "string" ||
            typeof endDateTime !== "string"
        ) {
            return res.status(400).json({
                message: "Start and end dates are required"
            });
        }

        const start = new Date(startDateTime);
        const end = new Date(endDateTime);

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return res.status(400).json({
                message: "Invalid event date or time"
            });
        }

        if (start <= new Date()) {
            return res.status(400).json({
                message: "Event must start in the future"
            });
        }

        if (end <= start) {
            return res.status(400).json({
                message: "End time must be after start time"
            });
        }

        // Validate event type
        if (!["online", "in-person"].includes(eventType)) {
            return res.status(400).json({
                message: "Invalid event type"
            });
        }

        // Validate physical location
        if (eventType === "in-person") {
            if (
                typeof location?.venue !== "string" ||
                !location.venue.trim() ||
                typeof location?.city !== "string" ||
                !location.city.trim() ||
                typeof location?.address !== "string" ||
                !location.address.trim()
            ) {
                return res.status(400).json({
                    message: "Venue, city and address are required"
                });
            }
        }

        // Validate ticket type
        if (!["free", "paid"].includes(ticketType)) {
            return res.status(400).json({
                message: "Invalid ticket type"
            });
        }

        // Validate ticket price
        if (
            ticketType === "paid" &&
            (
                typeof ticketPrice !== "number" ||
                !Number.isFinite(ticketPrice) ||
                ticketPrice <= 0
            )
        ) {
            return res.status(400).json({
                message: "Paid events must have a valid ticket price"
            });
        }

        // Validate ticket quantity
        if (
            !Number.isInteger(totalTickets) ||
            totalTickets < 1
        ) {
            return res.status(400).json({
                message: "Total tickets must be a positive integer"
            });
        }

        // Validate contact email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(contactEmail.trim())) {
            return res.status(400).json({
                message: "Invalid contact email address"
            });
        }
if (posterUrl || posterPublicId) {

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

    const expectedPrefix =
        `https://res.cloudinary.com/${cloudName}/image/upload/`;

    if (
        typeof posterUrl !== "string" ||
        !posterUrl.startsWith(expectedPrefix) ||
        typeof posterPublicId !== "string" ||
        !posterPublicId.startsWith("spot-events/event-posters/")
    ) {
        return res.status(400).json({
            message: "Invalid event poster."
        });
    }
}
        // Create event
        const event = await Event.create({
    
            organizer: req.user._id,

            title,
            description,
            category,
            posterUrl: posterUrl || null,
            posterPublicId: posterPublicId || null,
            startDateTime: start,
            endDateTime: end,

            eventType,

            location: eventType === "in-person"
                ? {
                    venue: location.venue,
                    city: location.city,
                    address: location.address
                }
                : undefined,

            ticketType,

            ticketPrice: ticketType === "free"
                ? 0
                : ticketPrice,

            currency: "INR",

            totalTickets,
            ticketsSold: 0,

            organizerName,
            contactEmail,
            contactNumber,

            status: "published"
        });

        return res.status(201).json({
            message: "Event published successfully",
            event
        });

    } catch (error) {

        if (
            error.name === "ValidationError" ||
            error.name === "CastError"
        ) {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error("Event creation failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});

/* ========================================
   GET MY EVENTS
======================================== */

router.get("/my-events", authenticate, async (req, res) => {
    try {

        const events = await Event.find({
            organizer: req.user._id
        }).sort({
            createdAt: -1
        });

        return res.status(200).json({
            totalEvents: events.length,
            events
        });

    } catch (error) {

        console.error("My Events retrieval failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});

/* ========================================
   GET ALL PUBLIC EVENTS
======================================== */

router.get("/", async (req, res) => {
    try {

        const events = await Event.find({
            status: "published",
            startDateTime: {
                $gte: new Date()
            }
        })
        .select("-contactEmail -contactNumber -organizer -__v")
        .sort({
            startDateTime: 1
        });

        return res.status(200).json({
            totalEvents: events.length,
            events
        });

    } catch (error) {

        console.error("Event retrieval failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});

/* ========================================
   GET INDIVIDUAL PUBLIC EVENT
======================================== */

router.get("/:id", async (req, res) => {
    try {

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        const event = await Event.findOne({
            _id: req.params.id,
            status: "published"
        }).select(
            "-contactEmail -contactNumber -organizer -__v"
        );

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        return res.status(200).json(event);

    } catch (error) {

        console.error("Event retrieval failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.get("/my-events/:id", authenticate, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        const event = await Event.findOne({
            _id: id,
            organizer: req.user._id
        });

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        return res.status(200).json(event);

    } catch (error) {
        console.error("Event retrieval failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.patch("/my-events/:id", authenticate, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        const event = await Event.findOne({
            _id: id,
            organizer: req.user._id
        });

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        if (event.status !== "published") {
            return res.status(400).json({
                message: "Only published events can be edited"
            });
        }

        if (event.startDateTime <= new Date()) {
            return res.status(400).json({
                message: "Events that have already started cannot be edited"
            });
        }

        const allowedFields = [
            "title",
            "description",
            "category",
            "startDateTime",
            "endDateTime",
            "eventType",
            "location",
            "ticketType",
            "ticketPrice",
            "totalTickets",
            "organizerName",
            "contactEmail",
            "contactNumber"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                event[field] = req.body[field];
            }
        }

        if (event.startDateTime <= new Date()) {
            return res.status(400).json({
                message: "Event must start in the future"
            });
        }

        if (event.endDateTime <= event.startDateTime) {
            return res.status(400).json({
                message: "End time must be after start time"
            });
        }

        if (event.eventType === "in-person") {
            if (
                !event.location?.venue?.trim() ||
                !event.location?.city?.trim() ||
                !event.location?.address?.trim()
            ) {
                return res.status(400).json({
                    message: "Venue, city and address are required"
                });
            }
        } else {
            event.location = undefined;
        }

        if (event.ticketType === "free") {
            event.ticketPrice = 0;
        }

        if (event.ticketType === "paid" && event.ticketPrice <= 0) {
            return res.status(400).json({
                message: "Paid events must have a valid ticket price"
            });
        }

        if (event.totalTickets < event.ticketsSold) {
            return res.status(400).json({
                message: "Total tickets cannot be less than tickets sold"
            });
        }

        await event.save();

        return res.status(200).json({
            message: "Event updated successfully",
            event
        });

    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.name === "CastError"
        ) {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error("Event update failed:", error.message);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});
router.delete("/my-events/:id", authenticate, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        const event = await Event.findOneAndDelete({
            _id: id,
            organizer: req.user._id,
            ticketsSold: 0
        });

        if (!event) {
            return res.status(404).json({
                message: "Event not found or cannot be deleted"
            });
        }

        return res.status(200).json({
            message: "Event deleted successfully"
        });

    } catch (error) {
        console.error("Event deletion failed:", error.message);

        return res.status(500).json({
            message: "Unable to delete event"
        });
    }
});
module.exports = router;