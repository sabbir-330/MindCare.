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

const sendCode = (to, code) => {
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
        subject: "Your MindCare password reset code",
        text: `Your MindCare code is ${code}. It works for 10 minutes.\n\nIf you did not ask for this, you can ignore this email.`
    });
};

module.exports = { ready, status, sendCode };
