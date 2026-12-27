const crypto = require("crypto");
const api = require("./Api");
const store = require("./Store");
const auth = require("./Auth");
const rules = require("./Rules");
const check = require("./Check");
const mail = require("./Mail");
const config = require("./Config");

const resetCodes = new Map();
const CODE_TIME = 2 * 60 * 1000;
const RESEND_WAIT = 60 * 1000;

const hashCode = (code) => crypto.createHash("sha256").update(String(code)).digest("hex");

const sendVerify = (user) => {
    const code = String(crypto.randomInt(100000, 1000000));

    return mail.sendCode(user.email, code, "verify").then(() => {
        user.verify = { hash: hashCode(code), exp: Date.now() + CODE_TIME, tries: 0, sent: Date.now() };
    });
};

const freeOldSignups = (db) => {
    db.users = db.users.filter(
        (u) => !(u.status === "unverified" && (!u.verify || u.verify.exp < Date.now()))
    );
};

const waitingUser = (email) =>
    store.data().users.find((u) => u.status === "unverified" && u.email && u.email.toLowerCase() === email);

const loginCheck = (user) => {
    rules.liftExpired(user);

    if (user.status === "unverified") {
        check.fail(403, "Please check your email and enter the code first.", { verify: true, email: user.email });
    }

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

    const matches = db.users.filter(
        (u) =>
            (admin ? u.role === "admin" : u.role !== "admin") &&
            (u.username === key || (u.email && u.email.toLowerCase() === key))
    );
    // A finished account wins over an unfinished sign up with the same username
    const user = matches.find((u) => u.status !== "unverified") || matches[0];

    if (!user || !auth.checkPassword(user, password)) {
        auth.failedAttempt(lockKey);
        check.fail(401, admin ? "Wrong admin username or password." : "Wrong username or password.");
    }

    // User login takes only users, Counselor login takes only counselors
    if (!admin && (body.role === "student" || body.role === "counselor") && user.role !== body.role) {
        check.fail(
            403,
            user.role === "counselor"
                ? "This is a counselor account. Please use Counselor login."
                : "This is a user account. Please use User login."
        );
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

    if (mail.ready()) {
        freeOldSignups(db);
    }

    const sameEmail = db.users.find((u) => u.email && u.email.toLowerCase() === email);
    const oldSignup = sameEmail && sameEmail.status === "unverified" ? sameEmail : null;

    // A sign up that never entered its email code does not hold the username
    if (db.users.some((u) => u.username === username && u !== oldSignup && u.status !== "unverified")) {
        check.fail(409, "That username is taken. Try another one.");
    }

    if (sameEmail && !oldSignup) {
        if (role === "counselor" && sameEmail.role === "counselor" && sameEmail.status === "rejected") {
            check.fail(403, "This email can no longer be used for a counselor account.");
        }

        check.fail(409, "That email is already used.");
    }

    // A counselor email gets one more chance after a deletion, never a third account
    if (role === "counselor" && rules.deletionsOf(email).length >= 2) {
        check.fail(403, "This email can no longer be used for a counselor account.");
    }

    const pw = auth.hashPassword(password);
    const user = {
        id: store.nextId(),
        username,
        email,
        salt: pw.salt,
        hash: pw.hash,
        role,
        status: role === "counselor" ? "pending" : "active"
    };

    if (role === "counselor") {
        user.name = check.text(body.name, "Full name", 2, 60);
        user.spec = check.text(body.spec, "Specialization", 2, 60);
        user.qual = check.optionalText(body.qual, "Qualification", 120);
        user.exp = body.exp === undefined || body.exp === "" ? 0 : check.int(body.exp, "Experience", 0, 60);
        user.bio = "New counselor.";
    }

    if (mail.ready()) {
        user.nextStatus = user.status;
        user.status = "unverified";

        return sendVerify(user)
            .then(() => {
                db.users = db.users.filter((u) => u !== oldSignup);
                db.users.push(user);

                return { asUser: null, verify: true, email };
            })
            .catch((err) => {
                console.log(`Email error: ${err.message}`);
                check.fail(502, "Could not send the email. Check the address and try again.");
            });
    }

    db.users = db.users.filter((u) => u !== oldSignup);
    db.users.push(user);

    return finishSignup(user);
});

const finishSignup = (user) => {
    if (user.role === "counselor") {
        store.notifyRole("admin", `New counselor application: ${user.name}`);

        return { asUser: null, message: "Application sent. You can log in after the admin approves it." };
    }

    return { token: auth.createSession(user.id), asUser: user };
};

api.add("POST", "/api/verify-email", "guest", ({ body }) => {
    const email = check.email(body.email);
    const code = String(body.code || "").trim();
    const user = waitingUser(email);

    if (!user || !user.verify) {
        check.fail(404, "No account is waiting for that email. Please sign up again.");
    }

    if (user.verify.exp < Date.now() || user.verify.tries >= 5) {
        check.fail(400, "That code has expired. Tap Resend code to get a new one.");
    }

    if (hashCode(code) !== user.verify.hash) {
        user.verify.tries += 1;
        check.fail(400, "That code is not correct.");
    }

    // Whoever enters the code first gets the username
    const db = store.data();

    if (db.users.some((u) => u !== user && u.username === user.username && u.status !== "unverified")) {
        db.users = db.users.filter((u) => u !== user);
        check.fail(409, "Someone just took that username. Please sign up again with another one.");
    }

    user.status = user.nextStatus || "active";
    delete user.nextStatus;
    delete user.verify;

    return finishSignup(user);
});

api.add("POST", "/api/resend-code", "guest", ({ body }) => {
    const email = check.email(body.email);
    const user = waitingUser(email);

    if (!user || !user.verify) {
        check.fail(404, "No account is waiting for that email. Please sign up again.");
    }

    if (Date.now() - user.verify.sent < RESEND_WAIT) {
        check.fail(429, "Please wait one minute before asking for a new code.");
    }

    return sendVerify(user)
        .then(() => ({}))
        .catch((err) => {
            console.log(`Email error: ${err.message}`);
            check.fail(502, "Could not send the email. Please try again later.");
        });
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
            resetCodes.set(email, { uid: user.id, code, exp: Date.now() + CODE_TIME, tries: 0 });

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

// The chat with this person was opened: their messages are now seen
api.add("PUT", "/api/chats/seen", "any", ({ body, user }) => {
    const other = check.id(body.id);
    const thread = user.role === "student" ? `${user.id}-${other}` : `${other}-${user.id}`;
    const mine = user.role === "student" ? "student" : "counselor";
    const now = Date.now();

    store.data().chats.forEach((m) => {
        if (m.thread === thread && m.from !== mine && m.from !== "note" && !m.seenAt) {
            m.deliveredAt = m.deliveredAt || now;
            m.seenAt = now;
        }
    });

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

// A counselor deletes their own account
api.add("DELETE", "/api/counselor-account", "counselor", ({ req, user }) => {
    rules.removeCounselor(user.id, "self");
    auth.endSession(req);
    auth.endUserSessions(user.id);

    return { token: "", asUser: null };
});

api.add("DELETE", "/api/account", "student", ({ req, user }) => {
    rules.removeStudent(user.id);
    auth.endSession(req);
    auth.endUserSessions(user.id);

    return { token: "", asUser: null };
});
