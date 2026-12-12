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

module.exports = { crisisCheck, autoSuspendCheck, suspendMessage, liftExpired };
