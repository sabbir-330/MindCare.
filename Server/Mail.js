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

// A clear, personal-looking email (plain text and HTML) is much less likely to be marked as spam
const message = (code, purpose) => {
    const verify = purpose === "verify";
    // No code in the subject: short "code" subjects from a gmail.com address look like spam to Gmail
    const subject = verify ? "Please confirm your MindCare email" : "Reset your MindCare password";
    const lead = verify
        ? "Thanks for joining MindCare. Use this code to confirm your email address:"
        : "We got a request to reset your MindCare password. Use this code to continue:";
    const ignore = verify
        ? "If you did not create a MindCare account, you can safely ignore this email. No account will be made."
        : "If you did not ask to reset your password, you can safely ignore this email. Your password stays the same.";

    const text = [
        "Hello,",
        "",
        lead,
        "",
        `    ${code}`,
        "",
        "The code works for 2 minutes. Please do not share it with anyone.",
        "",
        ignore,
        "",
        "MindCare",
        "A DIU student wellbeing project",
        "https://mindcare-tzsm.onrender.com"
    ].join("\n");

    const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;color:#102850">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3fb;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;padding:28px 26px">
<tr><td style="font-size:20px;font-weight:bold;color:#285aba;padding-bottom:16px">MindCare</td></tr>
<tr><td style="font-size:15px;line-height:22px;padding-bottom:8px">Hello,</td></tr>
<tr><td style="font-size:15px;line-height:22px;padding-bottom:18px">${lead}</td></tr>
<tr><td align="center" style="padding-bottom:18px"><div style="display:inline-block;font-size:32px;font-weight:bold;letter-spacing:8px;color:#102850;background:#eef3fb;border-radius:12px;padding:14px 22px">${code}</div></td></tr>
<tr><td style="font-size:14px;line-height:21px;color:#55657d;padding-bottom:14px">The code works for 2 minutes. Please do not share it with anyone.</td></tr>
<tr><td style="font-size:13px;line-height:20px;color:#55657d;padding-bottom:18px">${ignore}</td></tr>
<tr><td style="font-size:12px;line-height:18px;color:#8090a8;border-top:1px solid #e2ecf8;padding-top:14px">MindCare, a DIU student wellbeing project<br>mindcare-tzsm.onrender.com</td></tr>
</table></td></tr></table></body></html>`;

    return { subject, text, html };
};

const sendWithScript = (to, code, purpose) => {
    const { subject, text, html } = message(code, purpose);

    return fetch(scriptUrl, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ secret: scriptSecret, to, subject, text, html, name: "MindCare" }),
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
    const { subject, text, html } = message(code, purpose);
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
        text,
        html
    });
};

const sendCode = (to, code, purpose) => (scriptUrl ? sendWithScript(to, code, purpose) : sendWithSmtp(to, code, purpose));

module.exports = { ready, status, sendCode };