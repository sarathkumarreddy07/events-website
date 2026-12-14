const express = require("express");
const multer = require("multer");

const authenticate = require("../middleware/authenticate");
const upload = require("../middleware/upload");
const { uploadEventPoster } = require("../services/uploadService");

const router = express.Router();

router.post("/event-poster", authenticate, (req, res) => {

    upload.single("poster")(req, res, async (error) => {
        console.log("Content-Type:", req.headers["content-type"]);
console.log("Body fields:", Object.keys(req.body || {}));
console.log("File received:", req.file ? req.file.originalname : "No file");
console.log("Upload error:", error?.message);

        if (error instanceof multer.MulterError) {
            return res.status(400).json({
                message: error.code === "LIMIT_FILE_SIZE"
                    ? "Image size must not exceed 5 MB."
                    : error.message
            });
        }

        if (error) {
            return res.status(400).json({
                message: error.message
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Please select an image."
            });
        }

        try {

            const result = await uploadEventPoster(
                req.file.buffer
            );

            return res.status(201).json({
                message: "Poster uploaded successfully",
                posterUrl: result.posterUrl,
                publicId: result.publicId
            });

        } catch (error) {

            console.error(
                "Poster upload failed:",
                error.message || error.error?.message || "Unknown error"
            );

            return res.status(500).json({
                message: "Unable to upload poster."
            });
        }
    });
});

module.exports = router;