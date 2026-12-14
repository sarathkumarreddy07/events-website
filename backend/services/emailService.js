async function sendEmail({ to, subject, text, html }) {
    if (!process.env.BREVO_API_KEY) {
        throw new Error("Brevo API key is missing");
    }

    const response = await fetch(
        "https://api.brevo.com/v3/smtp/email",
        {
            method: "POST",

            headers: {
                "accept": "application/json",
                "content-type": "application/json",
                "api-key": process.env.BREVO_API_KEY
            },

            body: JSON.stringify({
                sender: {
                    name: process.env.EMAIL_FROM_NAME || "Spot Events",
                    email: process.env.EMAIL_USER
                },

                to: [
                    {
                        email: to
                    }
                ],

                subject,
                textContent: text,
                htmlContent: html
            }),

            signal: AbortSignal.timeout(15000)
        }
    );

    if (!response.ok) {
    const errorDetails = await response.text();

    console.error("Brevo API error:", response.status, errorDetails);

    throw new Error(
        `Brevo email delivery failed: HTTP ${response.status}`
    );
}

    return response.json();
}

module.exports = { sendEmail };