class HttpError extends Error {
    constructor(status, message, extra) {
        super(message);
        this.status = status;
        this.extra = extra || {};
    }
}

const fail = (status, message, extra) => {
    throw new HttpError(status, message, extra);
};

const text = (value, name, min, max) => {
    const clean = typeof value === "string" ? value.trim() : "";

    if (clean.length < min) {
        fail(400, min > 1 ? `${name} must be at least ${min} characters.` : `${name} is required.`);
    }

    if (clean.length > max) {
        fail(400, `${name} must be at most ${max} characters.`);
    }

    return clean;
};

const optionalText = (value, name, max) => {
    if (value === undefined || value === null || value === "") {
        return "";
    }

    return text(value, name, 0, max);
};

const int = (value, name, min, max) => {
    const number = Number(value);

    if (!Number.isInteger(number) || number < min || number > max) {
        fail(400, `${name} is not valid.`);
    }

    return number;
};

const oneOf = (value, list, name) => {
    if (list.indexOf(value) < 0) {
        fail(400, `${name} is not valid.`);
    }

    return value;
};

const date = (value, name) => {
    const clean = typeof value === "string" ? value.trim() : "";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || isNaN(new Date(`${clean}T00:00:00`).getTime())) {
        fail(400, `${name} is not a valid date.`);
    }

    return clean;
};

const time = (value) => {
    const clean = typeof value === "string" ? value.trim() : "";

    if (!/^(1[0-2]|[1-9]):[0-5]\d (AM|PM)$/.test(clean)) {
        fail(400, "Time is not valid.");
    }

    return clean;
};

const username = (value) => {
    const clean = typeof value === "string" ? value.trim().toLowerCase() : "";

    if (!/^[a-z0-9_]{4,15}$/.test(clean)) {
        fail(400, "Username must be 4 to 15 letters, numbers or underscore.");
    }

    return clean;
};

const email = (value) => {
    const clean = typeof value === "string" ? value.trim().toLowerCase() : "";

    if (clean.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        fail(400, "Enter a valid email address.");
    }

    return clean;
};

const password = (value) => {
    if (typeof value !== "string" || value.length < 6) {
        fail(400, "Password must be at least 6 characters.");
    }

    if (value.length > 100) {
        fail(400, "Password is too long.");
    }

    return value;
};

const id = (value) => int(value, "Id", 1, 1000000000);

module.exports = {
    HttpError,
    fail,
    text,
    optionalText,
    int,
    oneOf,
    date,
    time,
    username,
    email,
    password,
    id
};
