const fs = require("fs");
const path = require("path");
const auth = require("./Auth");

const ROOT = path.join(__dirname, "..");
const SEED_DIR = path.join(ROOT, "Json");
const STORE_DIR = process.env.MINDCARE_DATA_DIR || path.join(ROOT, "Storage");
const DATA_FILE = path.join(STORE_DIR, "data.json");
const SEED_FILES = ["users", "slots", "appointments", "moods", "chats", "reports", "resources", "settings"];

let db = null;

const dateText = (n) => {
    const d = new Date();

    d.setDate(d.getDate() + n);

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const dayOf = (t) => {
    const d = new Date(t);

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const readSeed = () => {
    const data = {};

    SEED_FILES.forEach((name) => {
        data[name] = JSON.parse(fs.readFileSync(path.join(SEED_DIR, `${name}.json`), "utf8"));
    });

    return data;
};

const withDate = (item) => {
    const copy = { ...item };

    if (copy.day !== undefined) {
        copy.date = dateText(copy.day);
        delete copy.day;
    }

    return copy;
};

const withTime = (item, key, unit) => {
    const copy = { ...item, t: Date.now() - (item[key] || 0) * unit };

    delete copy[key];

    return copy;
};

const buildFromSeed = (data) => {
    const users = data.users.map((u) => {
        const copy = { ...u };
        const pw = auth.hashPassword(copy.password);

        delete copy.password;
        copy.salt = pw.salt;
        copy.hash = pw.hash;

        return copy;
    });

    return {
        n: 1000,
        users,
        slots: data.slots.map(withDate),
        appts: data.appointments.map(withDate),
        moods: data.moods.map(withDate),
        chats: data.chats.map((c) => withTime(c, "minutesAgo", 60000)),
        aichat: [],
        alerts: [],
        notifs: [],
        journal: [],
        checks: [],
        bookmarks: [],
        reports: data.reports.map((r) => withTime(r, "daysAgo", 86400000)),
        resources: data.resources.map((r) => ({ ...r })),
        settings: { ...data.settings }
    };
};

const save = () => {
    const tmp = `${DATA_FILE}.tmp`;

    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DATA_FILE);
};

const reset = () => {
    db = buildFromSeed(readSeed());
    fs.mkdirSync(STORE_DIR, { recursive: true });
    save();
};

const load = () => {
    if (fs.existsSync(DATA_FILE)) {
        db = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
        return "loaded from Storage";
    }

    reset();

    return "created from the Json folder";
};

const data = () => db;

const nextId = () => {
    db.n += 1;

    return db.n;
};

const findUser = (id) => db.users.find((u) => u.id === id);

const notify = (uid, text) => {
    db.notifs.push({ id: nextId(), uid, text, t: Date.now(), read: false });
};

const notifyRole = (role, text) => {
    db.users.forEach((u) => {
        if (u.role === role && u.status === "active") {
            notify(u.id, text);
        }
    });
};

module.exports = { load, reset, save, data, nextId, findUser, notify, notifyRole, dateText, dayOf };
