const store = require("./Store");
const rules = require("./Rules");

const privateUser = (u) => {
    const copy = { ...u };

    delete copy.salt;
    delete copy.hash;
    delete copy.password;
    delete copy.verify;

    return copy;
};

const counselorCard = (u) => ({
    id: u.id,
    role: u.role,
    username: u.username,
    status: u.status,
    name: u.name,
    spec: u.spec,
    qual: u.qual,
    exp: u.exp,
    bio: u.bio
});

const studentCard = (u) => ({
    id: u.id,
    role: u.role,
    username: u.username,
    status: u.status,
    suspendReason: u.suspendReason || "",
    suspendedUntil: u.suspendedUntil || null,
    fakeSuspends: u.fakeSuspends || 0
});

const addUnique = (list, user) => {
    if (user && !list.some((u) => u.id === user.id)) {
        list.push(user);
    }
};

const emptyView = (db) => ({
    users: [],
    slots: [],
    appts: [],
    moods: [],
    chats: [],
    aichat: [],
    alerts: [],
    notifs: [],
    journal: [],
    checks: [],
    bookmarks: [],
    reports: [],
    history: [],
    locks: [],
    chatInfo: {},
    resources: db.resources,
    settings: { helpline: db.settings.helpline, keywords: [] }
});

const studentView = (db, user, out) => {
    const own = (x) => x.uid === user.id;

    out.appts = db.appts.filter((a) => a.sid === user.id).map((a) => ({ ...a, notes: "" }));
    out.moods = db.moods.filter(own);
    out.journal = db.journal.filter(own);
    out.checks = db.checks.filter(own);
    out.bookmarks = db.bookmarks.filter(own);
    out.aichat = db.aichat.filter(own);
    out.chats = db.chats.filter((m) => m.thread.split("-")[0] === String(user.id) && m.from !== "note");
    out.appts.forEach((a) => {
        addUnique(
            out.users,
            counselorCard(store.findUser(a.cid) || { id: a.cid, role: "counselor", name: "Counselor" })
        );
    });
};

const counselorView = (db, user, out) => {
    const linked = [];
    const link = (id) => {
        if (linked.indexOf(id) < 0) {
            linked.push(id);
        }
    };

    out.appts = db.appts.filter((a) => a.cid === user.id);
    out.chats = db.chats.filter((m) => m.thread.split("-")[1] === String(user.id));
    out.alerts = db.alerts.filter((a) => a.cid === user.id);
    out.reports = db.reports.filter((r) => r.by === user.id);
    out.appts.forEach((a) => link(a.sid));
    out.chats.forEach((m) => link(Number(m.thread.split("-")[0])));
    out.alerts.forEach((a) => link(a.uid));
    out.reports.forEach((r) => link(r.uid));
    linked.forEach((id) => {
        const student = store.findUser(id);

        if (student) {
            addUnique(out.users, studentCard(student));
        }
    });
};

const adminView = (db, out) => {
    out.users = db.users
        .filter((u) => u.status !== "unverified")
        .map((u) => (u.role === "student" ? studentCard(u) : privateUser(u)));
    out.appts = db.appts.map((a) => ({
        id: a.id,
        sid: a.sid,
        cid: a.cid,
        slotId: a.slotId,
        date: a.date,
        time: a.time,
        status: a.status,
        rating: a.rating,
        topic: "",
        comment: "",
        notes: ""
    }));
    out.moods = db.moods.map((m) => ({ id: m.id, uid: m.uid, date: m.date, val: m.val, note: "" }));
    out.alerts = db.alerts;
    out.reports = db.reports;
    out.history = Array.isArray(db.history) ? db.history : [];
    out.settings = { helpline: db.settings.helpline, keywords: db.settings.keywords.slice() };
};

// Mark messages to this person as delivered, and say what each chat allows right now
const chatExtras = (user, out) => {
    const now = Date.now();
    const me = user.role;
    const people = [];

    out.chats.forEach((m) => {
        const p = m.thread.split("-").map(Number);
        const other = me === "student" ? p[1] : p[0];

        if (m.from !== me && m.from !== "note" && !m.deliveredAt) {
            m.deliveredAt = now;
        }

        if (people.indexOf(other) < 0) {
            people.push(other);
        }
    });
    out.appts.forEach((a) => {
        const other = me === "student" ? a.cid : a.sid;

        if (people.indexOf(other) < 0) {
            people.push(other);
        }
    });
    people.forEach((id) => {
        const c = me === "student" ? rules.chatStatus(user.id, id) : rules.chatStatus(id, user.id);

        out.chatInfo[id] = {
            state: c.state,
            started: !!c.started,
            busy: c.busy || "",
            appt: c.appt ? c.appt.id : 0,
            date: c.date || "",
            time: c.time || ""
        };
    });
};

const viewFor = (user) => {
    const db = store.data();
    const out = emptyView(db);

    out.slots = db.slots;
    db.users
        .filter((u) => u.role === "counselor" && u.status === "active")
        .forEach((u) => addUnique(out.users, counselorCard(u)));

    if (!user) {
        return out;
    }

    out.users = [privateUser(user)].concat(out.users.filter((u) => u.id !== user.id));
    out.notifs = db.notifs.filter((n) => n.uid === user.id);
    out.chatInfo = {};
    // People this account can no longer chat with because of a report
    db.reports.forEach((r) => {
        const other = r.by === user.id ? r.uid : r.uid === user.id ? r.by : null;

        if (other && out.locks.indexOf(other) < 0) {
            out.locks.push(other);
        }
    });

    if (user.role === "student") {
        studentView(db, user, out);
    } else if (user.role === "counselor") {
        counselorView(db, user, out);
    } else if (user.role === "admin") {
        adminView(db, out);
    }

    if (user.role === "student" || user.role === "counselor") {
        chatExtras(user, out);
    }

    return out;
};

module.exports = { viewFor };
