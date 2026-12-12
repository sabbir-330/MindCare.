const config = require("./Config");

let nodemailer = null;

try {
    nodemailer = require("nodemailer");
} catch (e) {
    nodemailer = null;
}

const ready = () => !!(nodemailer && config.mail.host);

const status = () => {
    if (!nodemailer) {
        return "off (run npm install)";
    }

    return config.mail.host ? `on (${config.mail.host})` : "off (no mail settings)";
};

const sendCode = (to, code, purpose) => {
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
        subject: purpose === "verify" ? "Your MindCare email code" : "Your MindCare password reset code",
        text:
            purpose === "verify"
                ? `Welcome to MindCare. Your email code is ${code}. It works for 2 minutes.\n\nIf you did not create a MindCare account, you can ignore this email.`
                : `Your MindCare code is ${code}. It works for 2 minutes.\n\nIf you did not ask for this, you can ignore this email.`
    });
};

module.exports = { ready, status, sendCode };
