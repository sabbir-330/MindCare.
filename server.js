const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const store = require("./Server/Store");
const api = require("./Server/Api");
const portfolioChat = require("./Server/portfolioChat");
const mindmate = require("./Server/MindMate");
const mail = require("./Server/Mail");

require("./Server/AuthRoutes");
require("./Server/UserRoutes");
require("./Server/CounselorRoutes");
require("./Server/AdminRoutes");

const PORT = Number(process.env.PORT) || 3001;

const types = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml"
};

const blocked = ["/server", "/storage", "/json", "/server.js", "/main.js", "/preload.js", "/package.json", "/package-lock.json", "/mindcare.config.json", "/mindcare.config.example.json", "/node_modules", "/dist"];

const compressible = [".html", ".css", ".js", ".json", ".svg"];

const sendBody = (req, res, status, headers, data) => {
    const gzip = /\bgzip\b/.test(req.headers["accept-encoding"] || "") && data.length > 1024;

    if (!gzip) {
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

const serveFile = (req, res, url) => {
    const filePath = path.join(__dirname, url);

    if (!filePath.startsWith(__dirname) || blocked.some((b) => url.toLowerCase() === b || url.toLowerCase().startsWith(`${b}/`))) {
        res.writeHead(403, { "Content-Type": "text/html" });
        res.end("<h1>403 - Forbidden</h1>");
        return;
    }

    fs.stat(filePath, (statErr, stat) => {
        if (statErr || !stat.isFile()) {
            res.writeHead(404, { "Content-Type": "text/html" });
            res.end("<h1>404 - Page Not Found</h1><a href='/'>Home</a>");
            return;
        }

        const ext = path.extname(filePath);
        const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
        const headers = {
            "Content-Type": types[ext] || "text/plain",
            ETag: etag,
            "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=600"
        };

        if (req.headers["if-none-match"] === etag) {
            res.writeHead(304, headers);
            res.end();
            return;
        }

        fs.readFile(filePath, (err, data) => {
            if (err) {
                res.writeHead(404, { "Content-Type": "text/html" });
                res.end("<h1>404 - Page Not Found</h1><a href='/'>Home</a>");
                return;
            }

            if (compressible.indexOf(ext) > -1) {
                sendBody(req, res, 200, headers, data);
                return;
            }

            res.writeHead(200, headers);
            res.end(data);
        });
    });
};

const start = (done) => {
    store
        .load()
        .then((text) => {
            console.log(`Data ${text}`);
            listen(done);
        })
        .catch((e) => {
            console.log(`Could not open the data: ${e.message}`);
            console.log("Check mongoUri, mongoDbName and Network Access in MongoDB Atlas, or empty mongoUri to use the Storage folder");
            process.exit(1);
        });
};

const listen = (done) => {
    const server = http.createServer((req, res) => {

        let url = "";

        try {
            url = decodeURIComponent(req.url.split("?")[0]);
        } catch (e) {
            res.writeHead(400, { "Content-Type": "text/html" });
            res.end("<h1>400 - Bad Request</h1>");
            return;
        }

                if (url === "/api/portfolio-chat") {
            portfolioChat.handle(req, res);
            return;
        }

        if (url.startsWith("/api/")) {
            api.handle(req, res, url);
            return;
        }

        if (url === "/") {
            url = "/index.html";
        }

        serveFile(req, res, url);

    });

    server.on("error", (err) => {
        if (err.code === "EADDRINUSE") {
            console.log(`Port ${PORT} is already in use, using the server that is already running`);

            if (done) {
                done();
            }

            return;
        }

        throw err;
    });

    server.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
        console.log(`MindMate AI: ${mindmate.provider()}`);
        console.log(`Email codes: ${mail.status()}`);

        if (done) {
            done();
        }
    });
};

const stop = () => {
    store
        .finish()
        .catch((e) => {
            console.log(`Last save failed: ${e.message}`);
        })
        .then(() => {
            process.exit(0);
        });
};

if (require.main === module) {
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    start();
}

module.exports = { start, PORT };
