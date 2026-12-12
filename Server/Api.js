const zlib = require("zlib");
const store = require("./Store");
const auth = require("./Auth");
const view = require("./View");
const config = require("./Config");
const rules = require("./Rules");
const { HttpError, fail } = require("./Check");

const routes = [];

const add = (method, pattern, role, handler) => {
    routes.push({ method, parts: pattern.split("/"), role, handler });
};

const matchRoute = (route, method, url) => {
    if (route.method !== method) {
        return null;
    }

    const parts = url.split("/");

    if (parts.length !== route.parts.length) {
        return null;
    }

    const params = {};

    for (let i = 0; i < parts.length; i++) {
        if (route.parts[i].startsWith(":")) {
            params[route.parts[i].slice(1)] = parts[i];
        } else if (route.parts[i] !== parts[i]) {
            return null;
        }
    }

    return params;
};

const readBody = (req) =>
    new Promise((resolve, reject) => {
        const chunks = [];

        let size = 0;
        let tooBig = false;

        req.on("data", (chunk) => {
            size += chunk.length;

            if (size > 100000) {
                tooBig = true;
                return;
            }

            chunks.push(chunk);
        });

        req.on("end", () => {
            if (tooBig) {
                reject(new HttpError(413, "Request is too large."));
                return;
            }

            if (!chunks.length) {
                resolve({});
                return;
            }

            try {
                const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));

                resolve(body && typeof body === "object" ? body : {});
            } catch (e) {
                reject(new HttpError(400, "Request body is not valid JSON."));
            }
        });

        req.on("error", reject);
    });

const sendJson = (req, res, status, body) => {
    const data = Buffer.from(JSON.stringify(body));
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };

    if (!/\bgzip\b/.test(req.headers["accept-encoding"] || "") || data.length < 1024) {
        res.writeHead(status, headers);
        res.end(data);
        return;
    }

    zlib.gzip(data, (err, zipped) => {
        if (err) {
            res.writeHead(status, headers);
            res.end(data);
            return;
        }

        res.writeHead(status, { ...headers, "Content-Encoding": "gzip", Vary: "Accept-Encoding" });
        res.end(zipped);
    });
};

const loggedInUser = (req) => {
    const uid = auth.sessionUid(req);
    const user = uid ? store.findUser(uid) : null;

    if (!user) {
        return null;
    }

    rules.liftExpired(user);

    if (user.status === "suspended") {
        auth.endUserSessions(user.id);
        fail(403, rules.suspendMessage(user), { suspended: true });
    }

    if (user.status !== "active") {
        auth.endUserSessions(user.id);
        return null;
    }

    if (user.role === "admin" && config.adminOnlyServerComputer && !auth.isLocalRequest(req)) {
        return null;
    }

    return user;
};

const checkRole = (route, user) => {
    if (route.role === "guest") {
        return;
    }

    if (!user) {
        fail(401, "Please log in again.", { login: true });
    }

    if (route.role !== "any" && route.role !== user.role) {
        fail(403, "You do not have permission to do that.");
    }
};

const handle = (req, res, url) => {
    let route = null;
    let params = null;

    for (let i = 0; i < routes.length && !route; i++) {
        params = matchRoute(routes[i], req.method, url);

        if (params) {
            route = routes[i];
        }
    }

    if (!route) {
        sendJson(req, res, 404, { error: "API route not found." });
        return;
    }

    readBody(req)
        .then((body) => {
            const user = loggedInUser(req);

            checkRole(route, user);

            return Promise.resolve(route.handler({ req, body, params, user })).then((result) => {
                const extra = { ...(result || {}) };
                const viewUser = extra.asUser !== undefined ? extra.asUser : user;

                delete extra.asUser;

                if (req.method !== "GET") {
                    store.save();
                }

                const fresh = viewUser ? store.findUser(viewUser.id) : null;

                sendJson(req, res, 200, {
                    ok: true,
                    me: fresh ? fresh.id : null,
                    db: view.viewFor(fresh),
                    ...extra
                });
            });
        })
        .catch((err) => {
            const status = err.status || 500;

            if (status === 500) {
                console.error(err);
            }

            sendJson(req, res, status, {
                error: status === 500 ? "Server error. Please try again." : err.message,
                ...(err.extra || {})
            });
        });
};

module.exports = { add, handle };
