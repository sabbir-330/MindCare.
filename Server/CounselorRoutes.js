const api = require("./Api");
const store = require("./Store");
const rules = require("./Rules");
const check = require("./Check");

const REASONS = ["Abusive language", "Threat", "Spam", "Inappropriate content", "Other"];

const myAppointment = (params, user) => {
    const appt = store.data().appts.find((a) => a.id === check.id(params.id));

    if (!appt || appt.cid !== user.id) {
        check.fail(404, "Appointment not found.");
    }

    return appt;
};

const thread = (sid, cid) => store.data().chats.filter((m) => m.thread === `${sid}-${cid}`);

const isMyStudent = (sid, cid) => {
    const db = store.data();

    return thread(sid, cid).length > 0 || db.appts.some((a) => a.sid === sid && a.cid === cid);
};

api.add("POST", "/api/slots", "counselor", ({ body, user }) => {
    const db = store.data();
    const date = check.date(body.date, "Date");
    const time = check.time(body.time);

    if (date < store.dateText(0)) {
        check.fail(400, "Pick today or a future date.");
    }

    if (date > store.dateText(120)) {
        check.fail(400, "Pick a date within the next 4 months.");
    }

    if (db.slots.some((s) => s.cid === user.id && s.date === date && s.time === time)) {
        check.fail(409, "You already have that slot.");
    }

    db.slots.push({ id: store.nextId(), cid: user.id, date, time, booked: false });

    return {};
});

api.add("DELETE", "/api/slots/:id", "counselor", ({ params, user }) => {
    const db = store.data();
    const id = check.id(params.id);
    const slot = db.slots.find((s) => s.id === id && s.cid === user.id);

    if (!slot) {
        check.fail(404, "Slot not found.");
    }

    if (slot.booked) {
        check.fail(400, "This slot is booked. Decline the request first.");
    }

    db.slots = db.slots.filter((s) => s.id !== id);

    return {};
});

api.add("POST", "/api/appointments/:id/accept", "counselor", ({ params, user }) => {
    const appt = myAppointment(params, user);

    if (appt.status !== "pending") {
        check.fail(400, "Only pending requests can be accepted.");
    }

    appt.status = "confirmed";
    store.notify(appt.sid, `Your session on ${appt.date} is confirmed`);

    return {};
});

api.add("POST", "/api/appointments/:id/decline", "counselor", ({ params, user }) => {
    const appt = myAppointment(params, user);

    if (appt.status !== "pending") {
        check.fail(400, "Only pending requests can be declined.");
    }

    appt.status = "declined";

    const slot = store.data().slots.find((s) => s.id === appt.slotId);

    if (slot) {
        slot.booked = false;
    }

    store.notify(appt.sid, "Your session request was declined. Please pick another slot.");

    return {};
});

api.add("POST", "/api/appointments/:id/complete", "counselor", ({ params, user }) => {
    const appt = myAppointment(params, user);

    if (appt.status !== "confirmed") {
        check.fail(400, "Only confirmed sessions can be completed.");
    }

    appt.status = "completed";
    store.notify(appt.sid, "Session completed. Please rate your session.");

    return {};
});

// Busy: the chat is blocked on both sides until the counselor presses Unbusy and writes.
// Before the session it also ends at the session time.
api.add("POST", "/api/chats/busy", "counselor", ({ body, user }) => {
    const sid = check.id(body.sid);
    const chat = rules.chatStatus(sid, user.id);

    if (!chat.appt || chat.state === "reported" || chat.state === "busy") {
        check.fail(400, "Busy works only during a confirmed booking.");
    }

    chat.appt.busy = chat.started ? "in" : "pre";

    if (!chat.started) {
        chat.appt.chatState = "locked";
        store.data().chats.push({
            id: store.nextId(),
            thread: `${sid}-${user.id}`,
            from: "note",
            text: "Busy set · user waits till session hour",
            t: Date.now()
        });
    }

    return {};
});

// Unbusy: the counselor can write again. The user opens when the counselor sends a message.
api.add("POST", "/api/chats/unbusy", "counselor", ({ body, user }) => {
    const sid = check.id(body.sid);
    const chat = rules.chatStatus(sid, user.id);

    if (!chat.appt || chat.state !== "busy") {
        check.fail(400, "This chat is not set to Busy.");
    }

    chat.appt.busy = "";

    if (chat.started) {
        chat.appt.hold = true;
    }

    return {};
});

api.add("PUT", "/api/appointments/:id/notes", "counselor", ({ params, body, user }) => {
    const appt = myAppointment(params, user);

    appt.notes = check.optionalText(body.notes, "Notes", 2000);

    return {};
});

api.add("POST", "/api/replies", "counselor", ({ body, user }) => {
    const sid = check.id(body.sid);
    const student = store.findUser(sid);
    const text = check.text(body.text, "Message", 1, 1000);

    if (!student || student.role !== "student" || !isMyStudent(sid, user.id)) {
        check.fail(400, "You can only reply to your own users.");
    }

    const chat = rules.chatStatus(sid, user.id);

    if (chat.state === "reported") {
        check.fail(403, "This chat is locked because a report was made.");
    }

    if (chat.state === "none" || chat.state === "pending" || chat.state === "completed") {
        check.fail(403, "You can chat with this user only during a confirmed booking.");
    }

    if (chat.state === "busy") {
        check.fail(403, "Press Unbusy first to write again.");
    }

    // A reply opens the chat for the user again
    if (!chat.started) {
        chat.appt.chatState = "open";
    }

    chat.appt.hold = false;

    store.data().chats.push({
        id: store.nextId(),
        thread: `${sid}-${user.id}`,
        from: "counselor",
        text,
        t: Date.now()
    });
    store.notify(sid, `New message from ${user.name}`);

    return {};
});

api.add("PUT", "/api/alerts/:id/ack", "counselor", ({ params, user }) => {
    const alert = store.data().alerts.find((a) => a.id === check.id(params.id));

    if (!alert || alert.cid !== user.id) {
        check.fail(404, "Alert not found.");
    }

    alert.status = "handled";

    return {};
});

api.add("PUT", "/api/profile", "counselor", ({ body, user }) => {
    user.name = check.text(body.name, "Full name", 2, 60);
    user.spec = check.text(body.spec, "Specialization", 2, 60);
    user.qual = check.optionalText(body.qual, "Qualification", 120);
    user.exp = body.exp === undefined || body.exp === "" ? "" : check.int(body.exp, "Experience", 0, 60);
    user.bio = check.text(body.bio, "Bio", 1, 500);

    return {};
});

api.add("POST", "/api/reports", "counselor", ({ body, user }) => {
    const db = store.data();
    const uid = check.id(body.uid);
    const student = store.findUser(uid);
    const reason = check.oneOf(body.reason, REASONS, "Reason");
    const details = check.optionalText(body.details, "Details", 300);
    const today = store.dateText(0);

    if (!student || student.role !== "student" || !isMyStudent(uid, user.id)) {
        check.fail(400, "You can only report your own users.");
    }

    if (db.reports.some((r) => r.uid === uid && r.by === user.id && store.dayOf(r.t) === today)) {
        check.fail(429, "You already reported this user today");
    }

    db.reports.push({
        id: store.nextId(),
        uid,
        by: user.id,
        reason,
        details,
        evidence: thread(uid, user.id)
            .filter((m) => m.from !== "note")
            .slice(-5)
            .map((m) => ({ from: m.from, text: m.text })),
        status: "open",
        t: Date.now(),
        action: ""
    });
    store.notifyRole("admin", `New report on ${student.username}: ${reason}`);
    store.notify(user.id, "Thanks for helping keep MindCare safe. Your report is under review.");

    return { auto: rules.autoSuspendCheck(uid) };
});
