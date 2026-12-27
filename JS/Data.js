const TOKEN_KEY = 'mindcare_token';
const CACHE_KEY = 'mindcare_cache';
let db = null;
const state = { view: 'home', uid: null, p: {}, bell: false, modal: null, err: '', msg: '' };
const MOODS = ['', 'Very low', 'Low', 'Okay', 'Good', 'Great'];

function escapeHtml(s) {
    return String(s == null ? '' : s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
}

function dateText(n) {
    const d = new Date();

    d.setDate(d.getDate() + n);

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDate(s) {
    const p = s.split('-').map(Number);

    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short'
    });
}

function formatTime(t) {
    return new Date(t).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// The login lasts only while this tab is open. Opening MindCare again
// (a new tab, a link, the browser restarted) always starts at the Home page.
function getToken() {
    try {
        localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}

    try {
        return sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (e) {
        return '';
    }
}

function setToken(token) {
    try {
        if (token) {
            sessionStorage.setItem(TOKEN_KEY, token);
        } else {
            sessionStorage.removeItem(TOKEN_KEY);
        }
    } catch (e) {}
}

function saveCache() {
    try {
        sessionStorage.setItem(
            CACHE_KEY,
            JSON.stringify({ tk: getToken().slice(0, 16), me: state.uid, db })
        );
    } catch (e) {}
}

function readCache() {
    try {
        const cache = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');

        if (cache && cache.db && cache.tk === getToken().slice(0, 16)) {
            return cache;
        }
    } catch (e) {}

    return null;
}

function api(method, url, body) {
    const headers = { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' };
    const token = getToken();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
        method,
        headers,
        cache: 'no-store',
        body: body === undefined ? undefined : JSON.stringify(body)
    })
        .catch(() => {
            throw new Error(
                'Cannot reach the server. Run node server.js and open http://localhost:3001'
            );
        })
        .then((res) =>
            res
                .json()
                .catch(() => ({ error: 'The server sent a bad answer.' }))
                .then((data) => {
                    if (data.token !== undefined) {
                        setToken(data.token);
                    }

                    if (!res.ok) {
                        const err = new Error(data.error || 'Something went wrong.');

                        err.status = res.status;
                        err.suspended = !!data.suspended;
                        err.needLogin = !!data.login;
                        err.verify = !!data.verify;
                        err.email = data.email || '';
                        throw err;
                    }

                    if (data.db) {
                        db = data.db;
                        state.uid = data.me;
                        saveCache();
                    }

                    return data;
                })
        );
}

function qualificationLine(c) {
    const a = [];

    if (c.qual) {
        a.push(escapeHtml(c.qual));
    }

    if (c.exp !== undefined && c.exp !== null && c.exp !== '') {
        a.push(`${escapeHtml(c.exp) + (+c.exp === 1 ? ' year' : ' years')} experience`);
    }

    return a.join(' | ');
}

function isSaved(rid) {
    return db.bookmarks.some((b) => b.uid === state.uid && b.rid === rid);
}

function currentUser() {
    return db.users.filter((u) => u.id === state.uid)[0];
}

function findUser(id) {
    return db.users.filter((u) => u.id === id)[0];
}

function roleLabel(r) {
    return r === 'student' ? 'User' : r.charAt(0).toUpperCase() + r.slice(1);
}

function homeOf(r) {
    return r === 'student' ? 'dash' : r === 'counselor' ? 'cdash' : 'adash';
}

function activeCounselors() {
    return db.users.filter((u) => u.role === 'counselor' && u.status === 'active');
}

function freeSlots(cid) {
    const t = dateText(0);

    return db.slots
        .filter((s) => s.cid === cid && !s.booked && s.date >= t)
        .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}

function myMoods(uid) {
    return db.moods.filter((m) => m.uid === uid).sort((a, b) => (a.date < b.date ? -1 : 1));
}

function lowTrend(uid) {
    const m = myMoods(uid).slice(-3);

    return m.length === 3 && m.every((x) => x.val <= 2);
}

function dayList(n) {
    const a = [];

    for (let i = n - 1; i >= 0; i--) {
        const d = new Date();

        d.setDate(d.getDate() - i);
        a.push(
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        );
    }

    return a;
}

function streak(uid) {
    const set = {};

    myMoods(uid).forEach((m) => {
        set[m.date] = 1;
    });

    const d = dayList(60).reverse();

    let n = 0;
    let i = set[d[0]] ? 0 : 1;

    for (; i < d.length && set[d[i]]; i++) {
        n++;
    }

    return n;
}

function thread(sid, cid) {
    return db.chats.filter((m) => m.thread === `${sid}-${cid}`);
}
