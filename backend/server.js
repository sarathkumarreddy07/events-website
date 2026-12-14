require("dotenv").config();
const { apiLimiter } = require("./middleware/rateLimiter");
const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const path = require("node:path");

// Import routes
const authRoutes = require("./routes/auth");
const eventRoutes = require("./routes/events");
const uploadRoutes = require("./routes/uploads");
const ticketmasterRoutes = require("./routes/ticketmaster");

// Initialize Express
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use("/api", apiLimiter);
app.use(express.json());
app.use(cookieParser());
app.use((req, res, next) => {
    console.log("Incoming request:", req.method, req.originalUrl);
    next();
});

console.log("Events router loaded from:", require.resolve("./routes/events"));

console.log(
    "Registered event routes:",
    eventRoutes.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: layer.route.methods
        }))
);
// API routes
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.patch("/api/test-patch", (req, res) => {
    res.json({
        message: "PATCH is working"
    });
});
app.use("/api/uploads", uploadRoutes);
app.use("/api/ticketmaster", ticketmasterRoutes);

// Google configuration
app.get("/api/config", (req, res) => {
    res.json({
        googleClientId: process.env.GOOGLE_CLIENT_ID
    });
});

// Serve frontend
app.use(express.static(
    path.join(__dirname, "..", "frontend")
));

// Start server
async function startServer() {

    try {
await mongoose.connect(process.env.MONGO_URI);

await require("./models/User").init();
await require("./models/Session").init();
await require("./models/Otp").init();
await require("./models/PasswordResetToken").init();

console.log("MongoDB connected successfully");

        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });

    } catch (error) {

        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();