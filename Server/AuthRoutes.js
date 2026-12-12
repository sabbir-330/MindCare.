const crypto = require("crypto");
const api = require("./Api");
const store = require("./Store");
const auth = require("./Auth");
const rules = require("./Rules");
const check = require("./Check");
const mail = require("./Mail");
const config = require("./Config");

const resetCodes = new Map();

const loginCheck = (user) => {
    rules.liftExpired(user);

    if (user.status === "pending") {
        check.fail(403, "Your counselor account is waiting for admin approval.");
    }

    if (user.status === "rejected") {
        check.fail(403, "Your application was not approved.");
    }

    if (user.status === "suspended") {
        check.fail(403, rules.suspendMessage(user));
    }
};

api.add("GET", "/api/data", "guest", () => ({}));

api.add("POST", "/api/login", "guest", ({ req, body }) => {
    const db = store.data();
    const admin = body.role === "admin";
    const key = check.text(body.username, "Username", 1, 100).toLowerCase();
    const password = check.text(body.password, "Password", 1, 100);
    const lockKey = `${admin ? "admin" : "user"}:${key}`;

    if (admin && config.adminOnlyServerComputer && !auth.isLocalRequest(req)) {
        check.fail(403, "Admin can log in only on the server computer.");
    }

    if (auth.isLocked(lockKey)) {
        check.fail(429, "Too many wrong tries. Please wait 10 minutes and try again.");
    }

    const user = db.users.find(
        (u) =>
            (admin ? u.role === "admin" : u.role !== "admin") &&
            (u.username === key || (u.email && u.email.toLowerCase() === key))
    );

    if (!user || !auth.checkPassword(user, password)) {
        auth.failedAttempt(lockKey);
        check.fail(401, admin ? "Wrong admin username or password." : "Wrong username or password.");
    }

    auth.clearAttempts(lockKey);
    loginCheck(user);

    return { token: auth.createSession(user.id), asUser: user };
});

api.add("POST", "/api/register", "guest", ({ body }) => {
    const db = store.data();
    const role = check.oneOf(body.role, ["student", "counselor"], "Role");
    const username = check.username(body.username);
    const email = check.email(body.email);
    const password = check.password(body.password);

    if (db.users.some((u) => u.username === username)) {
        check.fail(409, "That username is taken. Try another one.");
    }

    if (db.users.some((u) => u.email && u.email.toLowerCase() === email)) {
        check.fail(409, "That email is already used.");
    }

    const pw = auth.hashPassword(password);
    const user = {
        id: store.nextId(),
        username,
        email,
        salt: pw.salt,
        hash: pw.hash,
        role,
        status: "active"
    };

    if (role === "counselor") {
        user.status = "pending";
        user.name = check.text(body.name, "Full name", 2, 60);
        user.spec = check.text(body.spec, "Specialization", 2, 60);
        user.qual = check.optionalText(body.qual, "Qualification", 120);
        user.exp = body.exp === undefined || body.exp === "" ? 0 : check.int(body.exp, "Experience", 0, 60);
        user.bio = "New counselor.";
        db.users.push(user);
        store.notifyRole("admin", `New counselor application: ${user.name}`);

        return { asUser: null, message: "Application sent. You can log in after the admin approves it." };
    }

    db.users.push(user);

    return { token: auth.createSession(user.id), asUser: user };
});

api.add("POST", "/api/logout", "any", ({ req }) => {
    auth.endSession(req);

    return { token: "", asUser: null };
});

api.add("POST", "/api/forgot", "guest", ({ body }) => {
    const db = store.data();
    const email = check.email(body.email);
    const user = db.users.find((u) => u.role !== "admin" && u.email && u.email.toLowerCase() === email);

    if (!user) {
        check.fail(404, "No account found with that email.");
    }

    if (!mail.ready()) {
        check.fail(503, "Email is not set up on this server yet. Please contact the admin.");
    }

    const code = String(crypto.randomInt(100000, 1000000));

    return mail
        .sendCode(email, code)
        .then(() => {
            resetCodes.set(email, { uid: user.id, code, exp: Date.now() + 10 * 60 * 1000, tries: 0 });

            return {};
        })
        .catch((err) => {
            console.log(`Email error: ${err.message}`);
            check.fail(502, "Could not send the email. Please try again later.");
        });
});

api.add("POST", "/api/reset-password", "guest", ({ body }) => {
    const email = check.email(body.email);
    const item = resetCodes.get(email);
    const code = String(body.code || "").trim();

    if (!item || item.exp < Date.now() || item.tries >= 5) {
        resetCodes.delete(email);
        check.fail(400, "That code has expired. Please ask for a new one.");
    }

    if (code !== item.code) {
        item.tries += 1;
        check.fail(400, "That code is not correct.");
    }

    const password = check.password(body.password);
    const user = store.findUser(item.uid);
    const pw = auth.hashPassword(password);

    user.salt = pw.salt;
    user.hash = pw.hash;
    resetCodes.delete(email);
    auth.endUserSessions(user.id);

    return { asUser: null, role: user.role };
});

api.add("PUT", "/api/password", "any", ({ body, user }) => {
    if (!auth.checkPassword(user, String(body.current || ""))) {
        check.fail(400, "Current password is wrong.");
    }

    const password = check.password(body.password);
    const pw = auth.hashPassword(password);

    user.salt = pw.salt;
    user.hash = pw.hash;

    return {};
});

api.add("PUT", "/api/notifications/read", "any", ({ user }) => {
    store.data().notifs.forEach((n) => {
        if (n.uid === user.id) {
            n.read = true;
        }
    });

    return {};
});

api.add("DELETE", "/api/account", "student", ({ req, user }) => {
    const db = store.data();
    const id = user.id;

    db.appts
        .filter((a) => a.sid === id && (a.status === "pending" || a.status === "confirmed"))
        .forEach((a) => {
            const slot = db.slots.find((s) => s.id === a.slotId);

            if (slot) {
                slot.booked = false;
            }
        });

    db.appts = db.appts.filter((a) => a.sid !== id);
    db.moods = db.moods.filter((m) => m.uid !== id);
    db.chats = db.chats.filter((m) => m.thread.split("-")[0] !== String(id));
    db.aichat = db.aichat.filter((m) => m.uid !== id);
    db.alerts = db.alerts.filter((a) => a.uid !== id);
    db.notifs = db.notifs.filter((n) => n.uid !== id);
    db.journal = db.journal.filter((j) => j.uid !== id);
    db.checks = db.checks.filter((c) => c.uid !== id);
    db.bookmarks = db.bookmarks.filter((b) => b.uid !== id);
    db.reports = db.reports.filter((r) => r.uid !== id);
    db.users = db.users.filter((u) => u.id !== id);
    auth.endSession(req);
    auth.endUserSessions(id);

    return { token: "", asUser: null };
});
