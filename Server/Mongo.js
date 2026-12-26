const crypto = require("crypto");
const dns = require("dns");

let client = null;
let base = null;
let last = {};

const keyOf = (name, item) => {
    if (item && item.id !== undefined) {
        return String(item.id);
    }

    if (name === "bookmarks") {
        return `${item.uid}-${item.rid}`;
    }

    return crypto.createHash("sha1").update(JSON.stringify(item)).digest("hex");
};

const byId = (a, b) => (Number(a.id) || 0) - (Number(b.id) || 0);

const connect = async (uri, dbName) => {
    let driver = null;

    try {
        driver = require("mongodb");
    } catch (e) {
        throw new Error("The mongodb package is missing. Run npm install first.");
    }
        if (!process.env.RENDER) {
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
    client = new driver.MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
    await client.connect();
    base = client.db(dbName);
    await base.command({ ping: 1 });
};

const loadAll = async () => {
    const meta = await base.collection("meta").findOne({ _id: "meta" });

    if (!meta) {
        return null;
    }

    const db = {};

    Object.keys(meta).forEach((key) => {
        if (key !== "_id" && key !== "lists") {
            db[key] = meta[key];
        }
    });

    for (const name of meta.lists || []) {
        const docs = await base.collection(name).find({}).toArray();

        db[name] = docs
            .map((doc) => {
                const copy = { ...doc };

                delete copy._id;

                return copy;
            })
            .sort(byId);
    }

    remember(db);

    return db;
};

const snapshot = (db) => {
    const snap = { meta: "", lists: {} };
    const meta = {};

    Object.keys(db).forEach((name) => {
        if (Array.isArray(db[name])) {
            const map = new Map();

            db[name].forEach((item) => {
                map.set(keyOf(name, item), JSON.stringify(item));
            });
            snap.lists[name] = map;
        } else {
            meta[name] = db[name];
        }
    });

    meta.lists = Object.keys(snap.lists);
    snap.meta = JSON.stringify(meta);

    return snap;
};

const remember = (db) => {
    last = snapshot(db);
};

const saveAll = async (db) => {
    const now = snapshot(db);

    for (const name of Object.keys(now.lists)) {
        const before = last.lists ? last.lists[name] || new Map() : new Map();
        const after = now.lists[name];
        const ops = [];

        after.forEach((text, key) => {
            if (before.get(key) !== text) {
                ops.push({
                    replaceOne: {
                        filter: { _id: key },
                        replacement: { _id: key, ...JSON.parse(text) },
                        upsert: true
                    }
                });
            }
        });

        before.forEach((text, key) => {
            if (!after.has(key)) {
                ops.push({ deleteOne: { filter: { _id: key } } });
            }
        });

        if (ops.length) {
            await base.collection(name).bulkWrite(ops, { ordered: false });
        }

        if (!last.lists) {
            last.lists = {};
        }

        last.lists[name] = after;
    }

    if (now.meta !== last.meta) {
        await base
            .collection("meta")
            .replaceOne({ _id: "meta" }, { _id: "meta", ...JSON.parse(now.meta) }, { upsert: true });
        last.meta = now.meta;
    }
};

const loadSessions = async () => base.collection("sessions").find({ exp: { $gt: Date.now() } }).toArray();

const saveSession = (key, session) =>
    base.collection("sessions").replaceOne({ _id: key }, { _id: key, ...session }, { upsert: true });

const removeSessions = (keys) => base.collection("sessions").deleteMany({ _id: { $in: keys } });

const close = async () => {
    if (client) {
        await client.close();
    }
};

module.exports = { connect, loadAll, remember, saveAll, loadSessions, saveSession, removeSessions, close };
