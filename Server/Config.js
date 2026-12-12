const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "..", "mindcare.config.json");

let file = {};

if (fs.existsSync(FILE)) {
    try {
        file = JSON.parse(fs.readFileSync(FILE, "utf8"));
    } catch (e) {
        console.log("mindcare.config.json is not valid JSON, so it was ignored");
        file = {};
    }
}

const mail = file.mail || {};

module.exports = {
    adminOnlyServerComputer:
        String(process.env.ADMIN_ONLY_SERVER_COMPUTER || file.adminOnlyServerComputer) === "true",
    mongoUri: process.env.MONGODB_URI || file.mongoUri || "",
    mongoDbName: process.env.MONGODB_DB || file.mongoDbName || "",
    aiProvider: String(process.env.AI_PROVIDER || file.aiProvider || "").toLowerCase(),
    anthropicKey: process.env.ANTHROPIC_API_KEY || file.anthropicKey || "",
    claudeModel: process.env.CLAUDE_MODEL || file.claudeModel || "claude-haiku-5-5",
    geminiKey: process.env.GEMINI_API_KEY || file.geminiKey || "",
    geminiModel: process.env.GEMINI_MODEL || file.geminiModel || "gemini-2.5-flash",
    mail: {
        host: process.env.MAIL_HOST || mail.host || "",
        port: Number(process.env.MAIL_PORT || mail.port || 465),
        secure: String(process.env.MAIL_SECURE || mail.secure) !== "false",
        user: process.env.MAIL_USER || mail.user || "",
        pass: process.env.MAIL_PASS || mail.pass || "",
        from: process.env.MAIL_FROM || mail.from || ""
    }
};
