const store = require("./Store");

const crisisCheck = (text, uid, cid) => {
    const db = store.data();
    const low = String(text).toLowerCase();
    const hit = db.settings.keywords.some((k) => {
        const word = String(k).trim().toLowerCase();

        return word && low.indexOf(word) > -1;
    });

    if (!hit) {
        return false;
    }

    const counselor = store.findUser(cid);
    const active = db.users.find((u) => u.role === "counselor" && u.status === "active");
    const target = counselor && counselor.role === "counselor" ? counselor.id : active ? active.id : null;
    const user = store.findUser(uid);

    db.alerts.push({
        id: store.nextId(),
        uid,
        cid: target,
        text: String(text).slice(0, 200),
        t: Date.now(),
        status: "new"
    });

    if (target) {
        store.notify(target, `Crisis alert from ${user.username}`);
    }

    store.notifyRole("admin", `Crisis alert raised for ${user.username}`);

    return true;
};

const autoSuspendCheck = (uid) => {
    const user = store.findUser(uid);

    if (user && user.role === "counselor") {
        return counselorAutoCheck(user);
    }

    const db = store.data();

    if (!user || user.status !== "active") {
        return false;
    }

    const from = Date.now() - 30 * 86400000;
    const open = db.reports.filter((r) => r.uid === uid && r.status === "open" && r.t >= from);
    const reporters = [];

    open.forEach((r) => {
        if (reporters.indexOf(r.by) < 0) {
            reporters.push(r.by);
        }
    });

    if (open.length >= 3 && reporters.length >= 2) {
        user.status = "suspended";
        user.suspendReason = "Auto: 3 open reports";
        user.suspendedUntil = null;
        store.notifyRole(
            "admin",
            `${user.username} was suspended automatically after 3 reports. Please review.`
        );
        return true;
    }

    return false;
};

const suspendMessage = (user) =>
    `Your account is suspended. Reason: ${user.suspendReason || "Not given"}. ${user.suspendedUntil ? `Until ${user.suspendedUntil}.` : "Until the admin reviews it."}`;

const liftExpired = (user) => {
    if (
        user &&
        user.status === "suspended" &&
        user.suspendedUntil &&
        user.suspendedUntil < store.dateText(0)
    ) {
        user.status = "active";
        user.suspendReason = "";
        user.suspendedUntil = null;
        store.save();
    }
};



/* ===================== Chat only with a confirmed booking ===================== */

// Session start as a timestamp. Dates and times are Bangladesh time (UTC+6).
const BD_OFFSET = 6 * 3600000;

const sessionStart = (appt) => {
    const d = String(appt.date || "").split("-").map(Number);
    const t = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(String(appt.time || ""));

    if (d.length !== 3 || !t) {
        return 0;
    }

    const hour = (Number(t[1]) % 12) + (t[3] === "PM" ? 12 : 0);

    return Date.UTC(d[0], d[1] - 1, d[2], hour, Number(t[2])) - BD_OFFSET;
};

// The confirmed booking that opens the chat (the earliest one)
const chatBooking = (sid, cid) =>
    store
        .data()
        .appts.filter((a) => a.sid === sid && a.cid === cid && a.status === "confirmed")
        .sort((a, b) => sessionStart(a) - sessionStart(b))[0] || null;

// state: reported | none | pending | one (user may send 1) | locked (user waits) | open
// state: reported | none | pending | completed | busy (both blocked)
//        | one (user may send 1) | locked / hold (user waits for the counselor) | open
const chatStatus = (sid, cid) => {
    if (chatLocked(sid, cid)) {
        return { state: "reported" };
    }

    const appt = chatBooking(sid, cid);

    if (!appt) {
        const mine = store.data().appts.filter((a) => a.sid === sid && a.cid === cid);
        const pending = mine.find((a) => a.status === "pending");

        if (pending) {
            return { state: "pending", date: pending.date, time: pending.time };
        }

        const last = mine[mine.length - 1];

        return last && last.status === "completed" ? { state: "completed", date: last.date, time: last.time } : { state: "none" };
    }

    const started = Date.now() >= sessionStart(appt);

    // A Busy set before the session ends when the session starts
    if (appt.busy === "pre" && started) {
        appt.busy = "";
    }

    let state;

    if (appt.busy) {
        state = "busy";
    } else if (started) {
        state = appt.hold ? "hold" : "open";
    } else {
        state = appt.chatState || "one";
    }

    return { state, started, busy: appt.busy || "", appt, date: appt.date, time: appt.time };
};

/* ===================== Account history, suspensions and removals ===================== */

const history = () => {
    const db = store.data();

    if (!Array.isArray(db.history)) {
        db.history = [];
    }

    return db.history;
};

const cleanEmail = (email) => String(email || "").trim().toLowerCase();

// How many times a counselor account with this email was deleted (by the admin or by themselves)
const deletionsOf = (email) => history().filter((h) => h.email === cleanEmail(email));

const recordDeletion = (user, by) => {
    if (user.email) {
        history().push({ id: store.nextId(), email: cleanEmail(user.email), by, t: Date.now() });
    }
};

const nameOf = (u) => u.name || u.username;

// A chat is locked for good once the user or the counselor reported the other one
const chatLocked = (sid, cid) =>
    store.data().reports.some((r) => (r.uid === sid && r.by === cid) || (r.uid === cid && r.by === sid));

// Close every open booking of a counselor and tell each user why
const cancelCounselorBookings = (counselor, why) => {
    const db = store.data();

    db.appts
        .filter((a) => a.cid === counselor.id && (a.status === "pending" || a.status === "confirmed"))
        .forEach((a) => {
            const slot = db.slots.find((s) => s.id === a.slotId);

            if (slot) {
                slot.booked = false;
            }

            a.status = "cancelled";
            store.notify(a.sid, `Your session with ${nameOf(counselor)} on ${a.date} at ${a.time} was cancelled because ${why}.`);
        });
};

// days = 0 means until the admin lifts it
const suspendUser = (user, days, why) => {
    user.status = "suspended";
    user.suspendReason = why;
    user.suspendedUntil = days ? store.dateText(days) : null;

    if (user.role === "counselor") {
        cancelCounselorBookings(user, "the counselor is unavailable for review");
    }

    store.notify(user.id, `Your account was suspended${days ? ` for ${days} days` : ""}: ${why}`);
};

// 7 open reports from 7 different users in 30 days: suspend 3, then 7, then 30 days
const COUNSELOR_REPORTS = 7;

const counselorAutoCheck = (counselor) => {
    if (counselor.status !== "active") {
        return false;
    }

    const db = store.data();
    const from = Math.max(Date.now() - 30 * 86400000, counselor.lastAutoSuspend || 0);
    const open = db.reports.filter((r) => r.uid === counselor.id && r.status === "open" && r.t > from);
    const reporters = [];

    open.forEach((r) => {
        if (reporters.indexOf(r.by) < 0) {
            reporters.push(r.by);
        }
    });

    if (reporters.length < COUNSELOR_REPORTS) {
        return false;
    }

    counselor.autoSuspends = (counselor.autoSuspends || 0) + 1;
    counselor.lastAutoSuspend = Date.now();

    const days = [3, 7, 30][Math.min(counselor.autoSuspends, 3) - 1];

    suspendUser(counselor, days, `${COUNSELOR_REPORTS} user reports, under admin review`);
    store.notifyRole(
        "admin",
        `${nameOf(counselor)} was suspended automatically for ${days} days after ${COUNSELOR_REPORTS} reports. Please review.`
    );

    return true;
};

// Remove a counselor and everything tied to them. Users with an open booking get a notice.
const removeCounselor = (id, by) => {
    const db = store.data();
    const counselor = db.users.find((u) => u.id === id && u.role === "counselor");

    if (!counselor) {
        return false;
    }

    cancelCounselorBookings(counselor, "the counselor is no longer on MindCare");
    recordDeletion(counselor, by);

    db.slots = db.slots.filter((s) => s.cid !== id);
    db.appts = db.appts.filter((a) => a.cid !== id);
    db.chats = db.chats.filter((m) => String(m.thread).split("-")[1] !== String(id));
    db.alerts = db.alerts.filter((a) => a.cid !== id);
    db.notifs = db.notifs.filter((n) => n.uid !== id);
    db.reports = db.reports.filter((r) => r.by !== id && r.uid !== id);
    db.users = db.users.filter((u) => u.id !== id);

    return true;
};

// Remove a user (student) and all of their data
const removeStudent = (id) => {
    const db = store.data();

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
    db.reports = db.reports.filter((r) => r.uid !== id && r.by !== id);
    db.users = db.users.filter((u) => u.id !== id);
};

module.exports = {
    crisisCheck,
    autoSuspendCheck,
    suspendMessage,
    liftExpired,
    history,
    deletionsOf,
    chatLocked,
    chatStatus,
    suspendUser,
    removeCounselor,
    removeStudent
};
