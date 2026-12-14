const cloudinary = require("../config/cloudinary");

function uploadEventPoster(buffer) {

    return new Promise((resolve, reject) => {

        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "spot-events/event-posters",
                resource_type: "image",
                allowed_formats: ["jpg", "jpeg", "png", "webp"],

                transformation: [
                    {
                        width: 1600,
                        height: 900,
                        crop: "limit"
                    },
                    {
                        quality: "auto"
                    }
                ]
            },

            (error, result) => {

                if (error) {
                    return reject(error);
                }

                resolve({
                    posterUrl: result.secure_url,
                    publicId: result.public_id
                });
            }
        );

        uploadStream.end(buffer);
    });
}

module.exports = {
    uploadEventPoster
};