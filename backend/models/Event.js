const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
    {
        organizer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 150
        },

        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 5000
        },

        category: {
            type: String,
            required: true,
            enum: [
                "Music",
                "Comedy",
                "Sports",
                "Workshop",
                "Influencer Meetup",
                "Art",
                "Gaming",
                "Community",
                "Business",
                "Other"
            ]
        },

        posterUrl: {
            type: String,
            default: null
        },
        posterPublicId: {
    type: String,
    default: null
},
        startDateTime: {
            type: Date,
            required: true
        },

        endDateTime: {
            type: Date,
            required: true
        },

        eventType: {
            type: String,
            enum: ["online", "in-person"],
            required: true
        },

        location: {
            venue: {
                type: String,
                trim: true
            },

            city: {
                type: String,
                trim: true
            },

            address: {
                type: String,
                trim: true
            }
        },

        ticketType: {
            type: String,
            enum: ["free", "paid"],
            required: true
        },

        ticketPrice: {
            type: Number,
            required: true,
            min: 0
        },

        currency: {
            type: String,
            default: "INR"
        },

        totalTickets: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isInteger
        },

        ticketsSold: {
            type: Number,
            default: 0,
            min: 0,
            validate: Number.isInteger
        },

        organizerName: {
            type: String,
            required: true,
            trim: true
        },

        contactEmail: {
            type: String,
            required: true,
            trim: true,
            lowercase: true
        },

        contactNumber: {
            type: String,
            trim: true
        },

        status: {
            type: String,
            enum: [
                "draft",
                "published",
                "cancelled",
                "completed"
            ],
            default: "draft"
        }
    },
    {
        timestamps: true
    }
);

eventSchema.index({ organizer: 1, createdAt: -1 });

eventSchema.index({ status: 1, startDateTime: 1 });

module.exports = mongoose.model("Event", eventSchema);