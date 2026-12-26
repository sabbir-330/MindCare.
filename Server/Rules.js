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
    const db = store.data();
    const user = store.findUser(uid);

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


// Remove a counselor and everything tied to them. Users with an open booking get a notice.
const removeCounselor = (id) => {
    const db = store.data();
    const counselor = db.users.find((u) => u.id === id && u.role === "counselor");

    if (!counselor) {
        return false;
    }

    const name = counselor.name || counselor.username;

    db.appts
        .filter((a) => a.cid === id && (a.status === "pending" || a.status === "confirmed"))
        .forEach((a) => {
            store.notify(a.sid, `Your session with ${name} on ${a.date} at ${a.time} was cancelled because the counselor is no longer on MindCare.`);
        });

    db.slots = db.slots.filter((s) => s.cid !== id);
    db.appts = db.appts.filter((a) => a.cid !== id);
    db.chats = db.chats.filter((m) => String(m.thread).split("-")[1] !== String(id));
    db.alerts = db.alerts.filter((a) => a.cid !== id);
    db.notifs = db.notifs.filter((n) => n.uid !== id);
    db.reports = db.reports.filter((r) => r.by !== id);
    db.users = db.users.filter((u) => u.id !== id);

    return true;
};

module.exports = { crisisCheck, autoSuspendCheck, suspendMessage, liftExpired, removeCounselor };
