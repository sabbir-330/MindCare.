const crypto = require("crypto");

const SESSION_TIME = 7 * 24 * 60 * 60 * 1000;
const LOCK_TIME = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const sessions = new Map();
const attempts = new Map();

let keeper = null;

const tokenKey = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

const keepSessions = (store) => {
    keeper = store;
};

const restoreSessions = (list) => {
    list.forEach((s) => {
        sessions.set(s._id, { uid: s.uid, exp: s.exp });
    });
};

const forget = (keys) => {
    if (keeper && keys.length) {
        keeper.removeSessions(keys).catch((e) => console.log(`Session delete failed: ${e.message}`));
    }
};

const hashPassword = (password, salt) => {
    const useSalt = salt || crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(String(password), useSalt, 64).toString("hex");

    return { salt: useSalt, hash };
};

const checkPassword = (user, password) => {
    if (!user || !user.salt || !user.hash) {
        return false;
    }

    const test = crypto.scryptSync(String(password), user.salt, 64);
    const real = Buffer.from(user.hash, "hex");

    return real.length === test.length && crypto.timingSafeEqual(real, test);
};

const readToken = (req) => {
    const header = req.headers.authorization || "";

    return header.startsWith("Bearer ") ? header.slice(7) : "";
};

const isLocalRequest = (req) => {
    const address = req.socket.remoteAddress || "";
    const local = address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
    const forwarded = req.headers["x-forwarded-for"] || req.headers["cf-connecting-ip"] || req.headers["forwarded"];

    return local && !forwarded;
};

const createSession = (uid) => {
    const token = crypto.randomBytes(32).toString("hex");
    const key = tokenKey(token);
    const session = { uid, exp: Date.now() + SESSION_TIME };

    sessions.set(key, session);

    if (keeper) {
        keeper.saveSession(key, session).catch((e) => console.log(`Session save failed: ${e.message}`));
    }

    return token;
};

const sessionUid = (req) => {
    const key = tokenKey(readToken(req));
    const session = sessions.get(key);

    if (!session) {
        return null;
    }

    if (session.exp < Date.now()) {
        sessions.delete(key);
        forget([key]);
        return null;
    }

    return session.uid;
};

const endSession = (req) => {
    const key = tokenKey(readToken(req));

    sessions.delete(key);
    forget([key]);
};

const endUserSessions = (uid) => {
    const keys = [];

    sessions.forEach((session, key) => {
        if (session.uid === uid) {
            keys.push(key);
        }
    });

    keys.forEach((key) => {
        sessions.delete(key);
    });
    forget(keys);
};

const isLocked = (key) => {
    const item = attempts.get(key);

    if (!item) {
        return false;
    }

    if (Date.now() - item.first > LOCK_TIME) {
        attempts.delete(key);
        return false;
    }

    return item.count >= MAX_ATTEMPTS;
};

const failedAttempt = (key) => {
    const item = attempts.get(key);

    if (!item || Date.now() - item.first > LOCK_TIME) {
        attempts.set(key, { count: 1, first: Date.now() });
        return;
    }

    item.count += 1;
};

const clearAttempts = (key) => {
    attempts.delete(key);
};

module.exports = {
    hashPassword,
    checkPassword,
    isLocalRequest,
    createSession,
    sessionUid,
    endSession,
    endUserSessions,
    isLocked,
    failedAttempt,
    clearAttempts,
    keepSessions,
    restoreSessions
};
