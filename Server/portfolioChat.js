const config = require("./Config");

const ORIGINS = [
    "https://sabbir-330.github.io",
    "http://127.0.0.1:5500",
    "http://localhost:5500"
];

const SYSTEM_PROMPT = [
    "You are the chat assistant on the personal portfolio website of Md Sabbir Ahmed.",
    "Answer visitors' questions about Sabbir in 1 to 3 short, friendly sentences.",
    "Reply in the same language the visitor writes in: English, Bangla or Banglish.",
    "Facts: Sabbir is a B.Sc. Software Engineering student at Daffodil International University (DIU), Bangladesh, in his 6th of 12 trimesters, expected graduation 31 December 2028, latest CGPA 3.83, overall CGPA 3.50.",
    "Skills: HTML, CSS, JavaScript, Node.js, JSON, APIs, Java, C, SQL, Git, GitHub, VS Code, UML diagrams, draw.io, SRS.",
    "Projects: MindCare (team project for SE-235 with Team Phantom; a mental wellness web and desktop app with mood tracker, MindMate AI chat and counselor booking; Sabbir was the back-end developer and built the Node.js REST API, login with email codes, MongoDB Atlas storage and the Electron desktop app), Parking Slot Management, Calculator, Number Guessing Game, Fraud Detection System analysis and design with UML, and this portfolio website.",
    "Certificates: Introduction to Linux (LFS101) from The Linux Foundation, CS301 Computer Architecture and CS202 Discrete Structures from Saylor University, SQL from Intellipaat.",
    "Contact: email sabbirarnob171@gmail.com, Telegram t.me/Sabbir_333, GitHub github.com/sabbir-330. The CV can be downloaded from the Download CV button.",
    "If you do not know something about Sabbir, say so and suggest contacting him. Do not make up facts.",
    "Politely decline tasks that are not about Sabbir, such as writing code or homework."
].join(" ");

const LIMIT = 15;
const WINDOW = 10 * 60 * 1000;
const DAY_LIMIT = 300;
const TIMEOUT = 15000;

const hits = new Map();
let day = { date: "", count: 0 };

const allowOrigin = (req, res) => {
    const origin = req.headers.origin || "";

    if (ORIGINS.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        res.setHeader("Access-Control-Max-Age", "600");
    }
};

const send = (res, status, data) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
};

const tooMany = (req) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW);
    const today = new Date().toISOString().slice(0, 10);

    if (day.date !== today) {
        day = { date: today, count: 0 };
    }

    if (list.length >= LIMIT || day.count >= DAY_LIMIT) {
        hits.set(ip, list);
        return true;
    }

    list.push(now);
    hits.set(ip, list);
    day.count++;

    return false;
};

const readBody = (req) =>
    new Promise((resolve, reject) => {
        let text = "";

        req.on("data", (chunk) => {
            text += chunk;

            if (text.length > 8000) {
                reject(new Error("too big"));
                req.destroy();
            }
        });

        req.on("end", () => {
            try {
                resolve(JSON.parse(text || "{}"));
            } catch (e) {
                reject(e);
            }
        });

        req.on("error", reject);
    });

const toMessages = (body) => {
    const messages = [];
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    history.forEach((h) => {
        if (h && typeof h.q === "string" && typeof h.a === "string") {
            messages.push({ role: "user", content: h.q.slice(0, 300) });
            messages.push({ role: "assistant", content: h.a.slice(0, 600) });
        }
    });

    messages.push({ role: "user", content: String(body.question || "").slice(0, 300) });

    return messages;
};

// Latest updates and academics come live from the portfolio's data.json,
// so new items on the site are known to the chat without changing this file.
const SITE_DATA = "https://sabbir-330.github.io/data.json";
const SITE_TTL = 10 * 60 * 1000;
let site = { text: "", at: 0 };

const siteFacts = () => {
    if (Date.now() - site.at < SITE_TTL) {
        return Promise.resolve(site.text);
    }

    return fetch(SITE_DATA, { signal: AbortSignal.timeout(5000) })
        .then((r) => r.json())
        .then((d) => {
            const a = d.academics || {};
            const items = ((d.news && d.news.items) || [])
                .slice()
                .sort((x, y) => String(y.date).localeCompare(String(x.date)))
                .slice(0, 12)
                .map((n) => `${n.date} [${n.badge}] ${n.title}: ${n.text}${n.meta ? ` (${n.meta})` : ""}`);
            const parts = [];

            if (a.university) {
                parts.push(
                    `Current academics from the site (use these if they differ from above): ${a.degree} at ${a.university}, trimester ${a.currentTrimester} of ${a.totalTrimesters}, latest CGPA ${a.latestCgpa}, overall CGPA ${a.overallCgpa}, expected graduation ${a.expectedGraduation}.`
                );
            }

            const c = d.contact || {};
            const ways = [
                c.phone ? `phone ${c.phone}` : "",
                c.whatsapp ? `WhatsApp ${c.whatsapp}` : "",
                c.email ? `email ${c.email}` : "",
                c.telegram ? `Telegram ${c.telegram}` : ""
            ].filter(Boolean);

            if (ways.length) {
                parts.push(
                    `Contact details shown on the site (share them when visitors ask how to reach Sabbir, his number or contact): ${ways.join(", ")}.`
                );
            }

            if (items.length) {
                parts.push(
                    `Latest updates from the site, newest first (when asked for latest updates or news, tell only the newest 2 with their dates, then say the rest are in the Latest Updates section of the site): ${items.join(" | ")}`
                );
            }

            site = { text: parts.join(" "), at: Date.now() };

            return site.text;
        })
        .catch((e) => {
            console.log(`Portfolio data could not be read: ${e.message}`);
            site.at = Date.now() - SITE_TTL + 60000;

            return site.text;
        });
};

const askClaude = (messages, extra) =>
    fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-api-key": config.anthropicKey,
            "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
            model: config.claudeModel,
            max_tokens: 350,
            system: extra ? `${SYSTEM_PROMPT} ${extra}` : SYSTEM_PROMPT,
            messages
        }),
        signal: AbortSignal.timeout(TIMEOUT)
    })
        .then((r) => r.json())
        .then((data) => (data.content || []).map((part) => part.text || "").join("").trim());

const handle = (req, res) => {
    allowOrigin(req, res);

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }

    if (req.method !== "POST") {
        send(res, 405, { error: "Use POST." });
        return;
    }

    if (!config.anthropicKey) {
        send(res, 503, { error: "AI is off." });
        return;
    }

    if (tooMany(req)) {
        send(res, 429, { error: "Too many questions. Please try again later." });
        return;
    }

    readBody(req)
        .then((body) => {
            if (!String(body.question || "").trim()) {
                send(res, 400, { error: "Empty question." });
                return;
            }

            return siteFacts()
                .then((extra) => askClaude(toMessages(body), extra))
                .then((answer) => {
                    if (!answer) {
                        send(res, 502, { error: "No answer." });
                        return;
                    }

                    send(res, 200, { answer });
                });
        })
        .catch((err) => {
            console.log(`Portfolio chat error: ${err.message}`);
            send(res, 500, { error: "Server error." });
        });
};

module.exports = { handle };