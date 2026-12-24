const config = require("./Config");

let nodemailer = null;

try {
    nodemailer = require("nodemailer");
} catch (e) {
    nodemailer = null;
}

const brevoKey = process.env.BREVO_API_KEY || "";

const ready = () => !!(brevoKey || (nodemailer && config.mail.host));

const status = () => {
    if (brevoKey) {
        return "on (Brevo API)";
    }

    if (!nodemailer) {
        return "off (run npm install)";
    }

    return config.mail.host ? `on (${config.mail.host})` : "off (no mail settings)";
};

const message = (code, purpose) => ({
    subject: purpose === "verify" ? "Your MindCare email code" : "Your MindCare password reset code",
    text:
        purpose === "verify"
            ? `Welcome to MindCare. Your email code is ${code}. It works for 2 minutes.\n\nIf you did not create a MindCare account, you can ignore this email.`
            : `Your MindCare code is ${code}. It works for 2 minutes.\n\nIf you did not ask for this, you can ignore this email.`
});

const sender = () => {
    const from = config.mail.from || config.mail.user || "";
    const match = from.match(/^\s*(.*?)\s*<\s*([^>]+)\s*>\s*$/);

    if (match) {
        return { name: match[1] || "MindCare", email: match[2] };
    }

    return { name: "MindCare", email: from.trim() };
};

const sendWithBrevo = (to, code, purpose) => {
    const { subject, text } = message(code, purpose);

    return fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": brevoKey,
            "content-type": "application/json",
            accept: "application/json"
        },
        body: JSON.stringify({
            sender: sender(),
            to: [{ email: to }],
            subject,
            textContent: text
        })
    }).then((res) => {
        if (!res.ok) {
            return res.text().then((body) => {
                throw new Error(`Brevo error ${res.status}: ${body.slice(0, 200)}`);
            });
        }

        return res.json();
    });
};

const sendWithSmtp = (to, code, purpose) => {
    const { subject, text } = message(code, purpose);
    const options = {
        host: config.mail.host,
        port: config.mail.port,
        secure: config.mail.secure
    };

    if (config.mail.user) {
        options.auth = { user: config.mail.user, pass: config.mail.pass };
    }

    const transport = nodemailer.createTransport(options);

    return transport.sendMail({
        from: config.mail.from || config.mail.user || "MindCare <no-reply@mindcare.local>",
        to,
        subject,
        text
    });
};

const sendCode = (to, code, purpose) => (brevoKey ? sendWithBrevo(to, code, purpose) : sendWithSmtp(to, code, purpose));

module.exports = { ready, status, sendCode };
