const config = require("./Config");

let nodemailer = null;

try {
    nodemailer = require("nodemailer");
} catch (e) {
    nodemailer = null;
}

const scriptUrl = process.env.MAIL_SCRIPT_URL || "";
const scriptSecret = process.env.MAIL_SCRIPT_SECRET || "";

const ready = () => !!(scriptUrl || (nodemailer && config.mail.host));

const status = () => {
    if (scriptUrl) {
        return "on (Google Apps Script)";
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

const sendWithScript = (to, code, purpose) => {
    const { subject, text } = message(code, purpose);

    return fetch(scriptUrl, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ secret: scriptSecret, to, subject, text, name: "MindCare" }),
        redirect: "follow"
    })
        .then((res) => res.text())
        .then((body) => {
            let result = null;

            try {
                result = JSON.parse(body);
            } catch (e) {
                throw new Error(`Mail script gave a bad reply: ${body.slice(0, 200)}`);
            }

            if (!result.ok) {
                throw new Error(`Mail script error: ${result.error}`);
            }

            return result;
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

const sendCode = (to, code, purpose) => (scriptUrl ? sendWithScript(to, code, purpose) : sendWithSmtp(to, code, purpose));

module.exports = { ready, status, sendCode };