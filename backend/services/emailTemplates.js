function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}


// Shared email layout
function emailLayout(title, content) {
    return `
    <!DOCTYPE html>
    <html>
    <body style="margin:0;padding:30px 12px;background:#f1f5f9;
                 font-family:Arial,sans-serif;">

        <div style="max-width:540px;margin:auto;background:#ffffff;
                    border-radius:12px;overflow:hidden;">

            <div style="background:#0b162b;padding:30px;
                        text-align:center;color:#ffffff;">

                <h1 style="margin:0;font-size:30px;">
                    Spot Events
                </h1>

                <p style="color:#cbd5e1;margin-bottom:0;">
                    Discover. Experience. Connect.
                </p>

            </div>

            <div style="padding:35px;color:#1e293b;">

                <h2 style="margin-top:0;color:#10264d;">
                    ${title}
                </h2>

                ${content}

            </div>

            <div style="background:#f8fafc;padding:20px;
                        text-align:center;color:#64748b;font-size:12px;">

                <p>© ${new Date().getFullYear()} Spot Events</p>

                <p>This is an automated email. Please do not reply.</p>

            </div>

        </div>

    </body>
    </html>
    `;
}


// OTP email template
function otpTemplate(otp, purpose, expiryMinutes) {

    const templates = {

        registration: {
            title: "Verify your email address",
            subject: "Verify your email | Spot Events",
            description: "Thank you for choosing Spot Events! Use the verification code below to complete your registration."
        },

        login: {
            title: "Verify your login",
            subject: "Your login verification code | Spot Events",
            description: "Use the verification code below to securely log in to your Spot Events account."
        },

       
    };

    if (!Object.hasOwn(templates, purpose)) {
        throw new Error("Invalid OTP purpose");
    }

    const template = templates[purpose];

    const expiryText = Number(expiryMinutes) === 1
        ? "60 seconds"
        : `${expiryMinutes} minutes`;

    return {

        subject: template.subject,

        text: `${template.description}\nYour OTP is ${otp}. It expires in ${expiryText}. Do not share this code.`,

        html: emailLayout(template.title, `

            <p style="line-height:1.7;">
                ${template.description}
            </p>

            <div style="background:#eff6ff;border:1px solid #bfdbfe;
                        border-radius:10px;padding:25px;
                        text-align:center;margin:25px 0;">

                <span style="font-size:36px;font-weight:bold;
                             letter-spacing:10px;color:#1d4ed8;">
                    ${escapeHtml(otp)}
                </span>

            </div>

            <p>
                This code expires in
                <strong>${escapeHtml(expiryText)}.</strong>
            </p>

            <p>
                For your security, do not share this code with anyone.
            </p>

            <p style="font-size:13px;color:#64748b;">
                If you did not request this code, you can safely
                ignore this email.
            </p>

        `)
    };
}


// Welcome email template
function welcomeTemplate(name) {

    const safeName = escapeHtml(name || "there");

    return {

        subject: "Congratulations! Welcome to Spot Events",

        text: `Hi ${name || "there"}, congratulations! Your Spot Events account has been successfully created. Welcome to Spot Events!`,

        html: emailLayout("Welcome to Spot Events!", `

            <p>Hi ${safeName},</p>

            <p style="line-height:1.7;">
                Congratulations! Your Spot Events account has been
                successfully created.
            </p>

            <p>You are now part of the Spot Events community.</p>

            <div style="background:#eff6ff;padding:20px;
                        border-radius:10px;margin:25px 0;">

                <h3 style="color:#10264d;margin-top:0;">
                    Your next experience awaits
                </h3>

                <p>🎵 Discover exciting concerts and festivals.</p>
                <p>🌍 Explore events across the world.</p>
                <p>🎟️ Find your favourite experiences.</p>
                <p>✨ Create and host your own events.</p>

            </div>

            <p>
                Make memories. Meet people. Experience more.
            </p>

            <p>
                Best regards,<br>
                <strong>Team Spot Events</strong>
            </p>

        `)
    };
}

function passwordResetTemplate(resetUrl, expiryMinutes) {

    const safeUrl = escapeHtml(resetUrl);

    return {

        subject: "Reset your password | Spot Events",

        text: `We received a request to reset your Spot Events password.

Change your password using the link below:

${resetUrl}

This link expires in ${expiryMinutes} minutes.

If you did not request a password reset, please ignore this email.`,

        html: emailLayout("Reset your password", `

            <p style="line-height:1.7;">
                We received a request to reset the password
                associated with your Spot Events account.
            </p>

            <p>
                Click the button below to create a new password.
            </p>

            <div style="text-align:center;margin:35px 0;">

                <a href="${safeUrl}"
                   style="display:inline-block;
                          background:#10264d;
                          color:#ffffff;
                          padding:16px 32px;
                          border-radius:8px;
                          text-decoration:none;
                          font-weight:bold;">

                    Change My Password

                </a>

            </div>

            <p>
                This link expires in
                <strong>${escapeHtml(expiryMinutes)} minutes.</strong>
            </p>

            <p style="font-size:13px;color:#64748b;">
                If the button does not work, copy and paste
                the following link into your browser:
            </p>

            <p style="font-size:12px;word-break:break-all;">
                <a href="${safeUrl}">${safeUrl}</a>
            </p>

            <hr style="border:0;border-top:1px solid #e2e8f0;
                       margin:25px 0;">

            <p style="font-size:13px;color:#64748b;">
                If you did not request a password reset,
                you can safely ignore this email.
                Your password will remain unchanged.
            </p>

            <p>
                Best regards,<br>
                <strong>Team Spot Events</strong>
            </p>

        `)
    };
}
module.exports = {
    otpTemplate,
    welcomeTemplate,
    passwordResetTemplate
};