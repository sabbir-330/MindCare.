const config = require("./Config");

const SYSTEM_PROMPT = [
    "You are MindMate, a kind and calm listener inside MindCare, a mental wellness app for university students in Bangladesh.",
    "Reply in 2 to 4 short sentences of simple English.",
    "Listen, reflect what the student feels, and ask one gentle question.",
    "You are not a doctor or a counselor. Never diagnose and never suggest medicine.",
    "If the student talks about self-harm or danger, tell them to call 999 and to book a counselor in the app."
].join(" ");

const FALLBACK = [
    "I hear you. Do you want to tell me a little more about what happened?",
    "That sounds hard. What is one thing that feels heaviest right now?",
    "Thank you for trusting me with that. How is your body feeling at the moment?",
    "You are not alone in this. What would a small kind step for yourself look like today?"
];

const TIMEOUT = 15000;

const provider = () => {
    const name = config.aiProvider;

    if (name === "claude" || name === "gemini" || name === "off") {
        return name;
    }

    if (config.anthropicKey) {
        return "claude";
    }

    if (config.geminiKey) {
        return "gemini";
    }

    return "off";
};

const toTurns = (history) => {
    const turns = [];

    history.forEach((m) => {
        const role = m.from === "user" ? "user" : "assistant";
        const last = turns[turns.length - 1];

        if (last && last.role === role) {
            last.text += `\n${m.text}`;
        } else {
            turns.push({ role, text: m.text });
        }
    });

    while (turns.length && turns[0].role !== "user") {
        turns.shift();
    }

    return turns;
};

const readJson = (res) =>
    res.json().then((data) => {
        if (!res.ok) {
            throw new Error(
                (data.error && data.error.message) || `AI request failed with status ${res.status}`
            );
        }

        return data;
    });

const askClaude = (turns) =>
    fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-api-key": config.anthropicKey,
            "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
            model: config.claudeModel,
            max_tokens: 300,
            system: SYSTEM_PROMPT,
            messages: turns.map((t) => ({ role: t.role, content: t.text }))
        }),
        signal: AbortSignal.timeout(TIMEOUT)
    })
        .then(readJson)
        .then((data) =>
            (data.content || [])
                .map((c) => c.text || "")
                .join("")
                .trim()
        );

const askGemini = (turns) => {
    const model = config.geminiModel;

    return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": config.geminiKey
        },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: turns.map((t) => ({
                role: t.role === "user" ? "user" : "model",
                parts: [{ text: t.text }]
            })),
            generationConfig: { maxOutputTokens: 300 }
        }),
        signal: AbortSignal.timeout(TIMEOUT)
    })
        .then(readJson)
        .then((data) => {
            const parts =
                (data.candidates &&
                    data.candidates[0] &&
                    data.candidates[0].content &&
                    data.candidates[0].content.parts) ||
                [];

            return parts
                .map((p) => p.text || "")
                .join("")
                .trim();
        });
};

const fallback = (history) => FALLBACK[Math.floor(history.length / 2) % FALLBACK.length];

const reply = (history) => {
    const name = provider();
    const turns = toTurns(history);

    if (name === "off" || !turns.length) {
        return Promise.resolve({ text: fallback(history), source: "rules" });
    }

    const ask = name === "claude" ? askClaude : askGemini;

    return ask(turns)
        .then((text) => (text ? { text, source: name } : { text: fallback(history), source: "rules" }))
        .catch((err) => {
            console.log(`MindMate ${name} error: ${err.message}`);
            return { text: fallback(history), source: "rules" };
        });
};

const crisisReply = (helpline) =>
    `I am really glad you told me. You deserve support right now. If you are in danger, please call 999 now. ${helpline} A counselor has been alerted, and you can also book one from Find a counselor.`;

module.exports = { reply, crisisReply, provider };
