const api = require("./Api");
const store = require("./Store");
const rules = require("./Rules");
const check = require("./Check");
const mindmate = require("./MindMate");

const ownAppointment = (params, user) => {
    const appt = store.data().appts.find((a) => a.id === check.id(params.id));

    if (!appt || appt.sid !== user.id) {
        check.fail(404, "Appointment not found.");
    }

    return appt;
};

api.add("POST", "/api/moods", "student", ({ body, user }) => {
    const db = store.data();
    const val = check.int(body.val, "Mood", 1, 5);
    const note = check.optionalText(body.note, "Note", 300);
    const today = store.dateText(0);
    const mood = db.moods.find((m) => m.uid === user.id && m.date === today);

    if (mood) {
        mood.val = val;
        mood.note = note;
    } else {
        db.moods.push({ id: store.nextId(), uid: user.id, date: today, val, note });
    }

    return { flagged: note ? rules.crisisCheck(note, user.id, null) : false };
});

api.add("POST", "/api/journal", "student", ({ body, user }) => {
    const text = check.text(body.text, "Journal entry", 1, 2000);

    store.data().journal.push({ id: store.nextId(), uid: user.id, t: Date.now(), text });

    return {};
});

api.add("DELETE", "/api/journal/:id", "student", ({ params, user }) => {
    const db = store.data();
    const id = check.id(params.id);
    const entry = db.journal.find((j) => j.id === id && j.uid === user.id);

    if (!entry) {
        check.fail(404, "Journal entry not found.");
    }

    db.journal = db.journal.filter((j) => j.id !== id);

    return {};
});

api.add("POST", "/api/checks", "student", ({ body, user }) => {
    const answers = Array.isArray(body.answers) ? body.answers : [];

    if (answers.length !== 5) {
        check.fail(400, "Please answer all five questions.");
    }

    const values = answers.map((a) => check.int(a, "Answer", 1, 5));
    const avg = values.reduce((a, b) => a + b, 0) / 5;

    store.data().checks.push({ id: store.nextId(), uid: user.id, t: Date.now(), avg, answers: values });

    return { avg };
});

api.add("POST", "/api/bookmarks/:id", "student", ({ params, user }) => {
    const db = store.data();
    const rid = check.id(params.id);

    if (!db.resources.some((r) => r.id === rid)) {
        check.fail(404, "Resource not found.");
    }

    const saved = db.bookmarks.some((b) => b.uid === user.id && b.rid === rid);

    if (saved) {
        db.bookmarks = db.bookmarks.filter((b) => !(b.uid === user.id && b.rid === rid));
    } else {
        db.bookmarks.push({ uid: user.id, rid });
    }

    return { saved: !saved };
});

api.add("POST", "/api/appointments", "student", ({ body, user }) => {
    const db = store.data();
    const slot = db.slots.find((s) => s.id === Number(body.slot));
    const topic = check.optionalText(body.topic, "Topic", 200);

    if (!slot) {
        check.fail(400, "Pick a slot first.");
    }

    if (slot.booked) {
        check.fail(409, "That slot was just taken. Pick another.");
    }

    if (slot.date < store.dateText(0)) {
        check.fail(400, "That slot is in the past. Pick another.");
    }

    const counselor = store.findUser(slot.cid);

    if (!counselor || counselor.status !== "active") {
        check.fail(400, "That counselor is not available.");
    }

    slot.booked = true;
    db.appts.push({
        id: store.nextId(),
        sid: user.id,
        cid: slot.cid,
        slotId: slot.id,
        date: slot.date,
        time: slot.time,
        topic,
        status: "pending",
        rating: null,
        comment: "",
        notes: ""
    });
    store.notify(slot.cid, `New session request from ${user.username}`);

    return {};
});

api.add("POST", "/api/appointments/:id/cancel", "student", ({ params, user }) => {
    const appt = ownAppointment(params, user);

    if (appt.status !== "pending" && appt.status !== "confirmed") {
        check.fail(400, "Only pending or confirmed sessions can be cancelled.");
    }

    appt.status = "cancelled";

    const slot = store.data().slots.find((s) => s.id === appt.slotId);

    if (slot) {
        slot.booked = false;
    }

    store.notify(appt.cid, `${user.username} cancelled a session`);

    return { cid: appt.cid };
});

api.add("POST", "/api/appointments/:id/rate", "student", ({ params, body, user }) => {
    const appt = ownAppointment(params, user);

    if (appt.status !== "completed") {
        check.fail(400, "You can rate a session after it is completed.");
    }

    appt.rating = check.int(body.rating, "Rating", 1, 5);

    return {};
});

api.add("POST", "/api/chats", "student", ({ body, user }) => {
    const cid = check.id(body.cid);
    const counselor = store.findUser(cid);
    const text = check.text(body.text, "Message", 1, 1000);

    if (!counselor || counselor.role !== "counselor" || counselor.status !== "active") {
        check.fail(400, "That counselor is not available.");
    }

    const chat = rules.chatStatus(user.id, cid);

    if (chat.state === "reported") {
        check.fail(403, "This chat is locked because a report was made.");
    }

    if (chat.state === "completed") {
        check.fail(403, "This session is complete. Book a new session to chat again.");
    }

    if ((chat.state === "busy" && chat.busy === "in") || chat.state === "hold") {
        check.fail(403, "The counselor is unavailable right now. The chat opens again when they write to you.");
    }

    if (chat.state === "none") {
        check.fail(403, "You can chat after you book a session with this counselor.");
    }

    if (chat.state === "pending") {
        check.fail(403, "You can chat once the counselor confirms your booking.");
    }

    if (chat.state === "locked" || chat.state === "busy") {
        check.fail(403, "The counselor is not available right now. You can write again when they reply, or at the session time.");
    }

    // Before the session the user can send one message, then waits for a reply
    const early = chat.state === "one";

    store.data().chats.push({
        id: store.nextId(),
        thread: `${user.id}-${cid}`,
        from: "student",
        text,
        t: Date.now(),
        early
    });

    if (early) {
        chat.appt.chatState = "locked";
    }
    store.notify(cid, `New message from ${user.username}`);

    return { crisis: rules.crisisCheck(text, user.id, cid) };
});

// A user reports their counselor (same rules as a counselor reporting a user)
const REPORT_REASONS = ["Abusive language", "Threat", "Spam", "Inappropriate content", "Other"];

api.add("POST", "/api/creports", "student", ({ body, user }) => {
    const db = store.data();
    const cid = check.id(body.cid);
    const counselor = store.findUser(cid);
    const reason = check.oneOf(body.reason, REPORT_REASONS, "Reason");
    const details = check.optionalText(body.details, "Details", 300);
    const today = store.dateText(0);
    const chat = db.chats.filter((m) => m.thread === `${user.id}-${cid}`);
    const mine = chat.length > 0 || db.appts.some((a) => a.sid === user.id && a.cid === cid);

    if (!counselor || counselor.role !== "counselor" || !mine) {
        check.fail(400, "You can only report your own counselor.");
    }

    if (db.reports.some((r) => r.uid === cid && r.by === user.id && store.dayOf(r.t) === today)) {
        check.fail(429, "You already reported this counselor today");
    }

    db.reports.push({
        id: store.nextId(),
        uid: cid,
        by: user.id,
        reason,
        details,
        evidence: chat.slice(-5).map((m) => ({ from: m.from, text: m.text })),
        status: "open",
        t: Date.now(),
        action: ""
    });
    store.notifyRole("admin", `New report on counselor ${counselor.name || counselor.username}: ${reason}`);
    store.notify(user.id, "Thanks for helping keep MindCare safe. Your report is under review.");

    return { auto: rules.autoSuspendCheck(cid) };
});

api.add("POST", "/api/mindmate", "student", ({ body, user }) => {
    const db = store.data();
    const text = check.text(body.text, "Message", 1, 1000);

    db.aichat.push({ id: store.nextId(), uid: user.id, from: "user", text, t: Date.now() });

    const crisis = rules.crisisCheck(text, user.id, null);
    const history = db.aichat.filter((m) => m.uid === user.id).slice(-12);
    const answer = crisis
        ? Promise.resolve({ text: mindmate.crisisReply(db.settings.helpline), source: "safety" })
        : mindmate.reply(history);

    return answer.then((r) => {
        store
            .data()
            .aichat.push({ id: store.nextId(), uid: user.id, from: "ai", text: r.text, t: Date.now() });

        return { crisis, source: r.source };
    });
});

api.add("DELETE", "/api/mindmate", "student", ({ user }) => {
    const db = store.data();

    db.aichat = db.aichat.filter((m) => m.uid !== user.id);

    return {};
});
