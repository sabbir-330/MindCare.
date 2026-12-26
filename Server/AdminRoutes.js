const api = require("./Api");
const store = require("./Store");
const check = require("./Check");
const rules = require("./Rules");
const auth = require("./Auth");

const findReport = (params) => {
    const report = store.data().reports.find((r) => r.id === check.id(params.id));

    if (!report) {
        check.fail(404, "Report not found.");
    }

    return report;
};

const pendingCounselor = (params) => {
    const user = store.findUser(check.id(params.id));

    if (!user || user.role !== "counselor" || user.status !== "pending") {
        check.fail(404, "Pending counselor not found.");
    }

    return user;
};

api.add("POST", "/api/counselors/:id/approve", "admin", ({ params }) => {
    const user = pendingCounselor(params);

    user.status = "active";
    store.notify(user.id, "Your counselor account was approved");

    return {};
});

api.add("POST", "/api/counselors/:id/reject", "admin", ({ params }) => {
    const user = pendingCounselor(params);

    user.status = "rejected";
    store.notify(user.id, "Your counselor application was not approved");

    return {};
});

// The admin removes a counselor
api.add("DELETE", "/api/counselors/:id", "admin", ({ params }) => {
    const id = check.id(params.id);

    if (!rules.removeCounselor(id, "admin")) {
        check.fail(404, "Counselor not found.");
    }

    auth.endUserSessions(id);

    return {};
});

// Suspend or unsuspend a user or a counselor
api.add("POST", "/api/users/:id/suspend", "admin", ({ params }) => {
    const user = store.findUser(check.id(params.id));

    if (!user || (user.role !== "student" && user.role !== "counselor")) {
        check.fail(404, "User not found.");
    }

    if (user.status === "active") {
        rules.suspendUser(user, 0, "Suspended by admin");
    } else if (user.status === "suspended") {
        user.status = "active";
        user.suspendReason = "";
        user.suspendedUntil = null;
        store.notify(user.id, "Your account is active again. The admin finished the review.");
    } else {
        check.fail(400, "This account cannot be changed here.");
    }

    return {};
});

api.add("POST", "/api/reports/:id/warn", "admin", ({ params }) => {
    const report = findReport(params);

    if (report.status !== "open") {
        check.fail(400, "This report is already closed.");
    }

    report.status = "actioned";
    report.action = "Warning sent";
    store.notify(report.uid, `Warning from the admin: please keep chats respectful (${report.reason}).`);

    return {};
});

api.add("POST", "/api/reports/:id/dismiss", "admin", ({ params }) => {
    const report = findReport(params);

    if (report.status !== "open") {
        check.fail(400, "This report is already closed.");
    }

    report.status = "dismissed";
    report.action = "Dismissed";

    return {};
});

api.add("POST", "/api/reports/:id/suspend", "admin", ({ params, body }) => {
    const report = findReport(params);
    const user = store.findUser(report.uid);
    const days = check.int(body.dur, "Suspend time", 0, 30);
    const why = check.text(body.why, "Reason", 3, 200);

    if (!user) {
        check.fail(404, "User not found.");
    }

    if ([0, 7, 30].indexOf(days) < 0) {
        check.fail(400, "Suspend time is not valid.");
    }

    rules.suspendUser(user, days, why);
    store.data().reports.forEach((r) => {
        if (r.uid === report.uid && r.status === "open") {
            r.status = "actioned";
            r.action = `Suspended ${days ? `${days} days` : "permanently"}: ${why}`;
        }
    });

    return {};
});

// The report was checked and is true: thank the person who sent it
api.add("POST", "/api/reports/:id/valid", "admin", ({ params }) => {
    const report = findReport(params);

    if (report.review) {
        check.fail(400, "This report was already reviewed.");
    }

    report.review = "valid";
    store.notify(report.by, "After review, your report was found valid and action was taken. Thank you.");

    return {};
});

// The report was false: suspend the sender for 7 days, or delete their account
api.add("POST", "/api/reports/:id/fake", "admin", ({ params, body }) => {
    const report = findReport(params);
    const act = check.oneOf(body.act, ["suspend", "delete"], "Action");
    const sender = store.findUser(report.by);

    if (report.review) {
        check.fail(400, "This report was already reviewed.");
    }

    report.review = "fake";
    report.status = "dismissed";
    report.action = "False report";

    if (!sender || sender.role === "admin") {
        return {};
    }

    if (act === "suspend") {
        sender.fakeSuspends = (sender.fakeSuspends || 0) + 1;
        report.action = "False report: sender suspended 7 days";
        rules.suspendUser(sender, 7, "False report without a valid reason");
    } else {
        if (sender.role === "counselor") {
            rules.removeCounselor(sender.id, "admin");
        } else {
            rules.removeStudent(sender.id);
        }

        auth.endUserSessions(sender.id);
    }

    return {};
});

api.add("POST", "/api/resources", "admin", ({ body }) => {
    store.data().resources.push({
        id: store.nextId(),
        title: check.text(body.title, "Title", 3, 120),
        cat: check.text(body.cat, "Category", 2, 40),
        body: check.text(body.body, "Content", 10, 5000)
    });

    return {};
});

api.add("DELETE", "/api/resources/:id", "admin", ({ params }) => {
    const db = store.data();
    const id = check.id(params.id);

    if (!db.resources.some((r) => r.id === id)) {
        check.fail(404, "Resource not found.");
    }

    db.resources = db.resources.filter((r) => r.id !== id);
    db.bookmarks = db.bookmarks.filter((b) => b.rid !== id);

    return {};
});

api.add("PUT", "/api/settings", "admin", ({ body }) => {
    const db = store.data();
    const keywords = check
        .text(body.keywords, "Keywords", 1, 2000)
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);

    if (!keywords.length) {
        check.fail(400, "Add at least one keyword.");
    }

    db.settings.keywords = keywords;
    db.settings.helpline = check.text(body.helpline, "Helpline", 3, 200);

    return {};
});
