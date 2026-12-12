const RES_STYLE = {
    Stress: ['sun', 'M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10'],
    Sleep: ['lav', 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z'],
    Calm: ['mint', 'M3 9h11a3 3 0 10-3-3M3 15h15a3 3 0 11-3 3'],
    Support: ['rose', 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z']
};

function resCard(r) {
    const st = RES_STYLE[r.cat] || ['blue', 'M6 3h8l4 4v14H6zM14 3v4h4'];
    const mins = Math.max(2, Math.ceil(String(r.body || '').split(/\s+/).length / 120));
    const sv = isSaved(r.id);

    return `<article class="rsc-card">
            <div class="rsc-band ${st[0]}">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${st[1]}"/></svg>
            </div>
            <div class="rsc-body">
                <span class="chip gray">${escapeHtml(r.cat)}</span>
                <h3>${escapeHtml(r.title)}</h3>
                <p class="muted">${escapeHtml(String(r.body || '').slice(0, 80))}${String(r.body || '').length > 80 ? '...' : ''}</p>
                <div class="rsc-foot">
                    <span class="small">${mins} min read</span>
                    <span class="row" style="gap:6px">
                        <button class="btn sec sm${sv ? ' saved' : ''}" data-act="bm" data-id="${r.id}" aria-label="${sv ? 'Saved' : 'Save'}">
                            ${sv ? 'Saved' : 'Save'}
                        </button>
                        <button class="btn sm" data-act="readres" data-id="${r.id}">Read</button>
                    </span>
                </div>
            </div>
        </article>`;
}

const CHECKQ = [
    'I have been getting enough rest and sleep.',
    'I feel able to manage my everyday responsibilities.',
    'I make time for activities that I enjoy.',
    'I feel connected to people I trust.',
    'I feel that I have time to take care of myself.'
];

function checkBand(a) {
    if (a >= 4) {
        return {
            t: 'You seem to be doing well',
            m: 'Keep up your routines. Small daily check-ins help you stay on track.',
            lvl: 0
        };
    }

    if (a >= 3) {
        return {
            t: 'Doing okay, with some areas to care for',
            m: 'Pick one area from the questions and give it a little more time this week.',
            lvl: 1
        };
    }

    if (a >= 2) {
        return {
            t: 'You may be under some pressure',
            m: 'It could help to talk to someone. A counselor can listen without judging.',
            lvl: 2
        };
    }

    return {
        t: 'You may be struggling right now',
        m: 'You do not have to handle this alone. Please consider talking to a counselor soon.',
        lvl: 3
    };
}

const EMOJIS = ['🌿', '🌙', '☀️', '🌊', '🌻', '☁️', '🦋', '⭐'];

function shuffle(a) {
    a = a.slice();

    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i];

        a[i] = a[j];
        a[j] = t;
    }

    return a;
}

function newMemoryGame() {
    return { cards: shuffle(EMOJIS.concat(EMOJIS)), open: [], done: [], moves: 0, lock: false };
}

function newNumberGame() {
    const b = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    let e = 8;
    let last = -1;

    for (let i = 0; i < 60; i++) {
        const r = Math.floor(e / 3);
        const c = e % 3;
        let m = [];

        if (r > 0) {
            m.push(e - 3);
        }

        if (r < 2) {
            m.push(e + 3);
        }

        if (c > 0) {
            m.push(e - 1);
        }

        if (c < 2) {
            m.push(e + 1);
        }

        m = m.filter((x) => x !== last);

        const n = m[Math.floor(Math.random() * m.length)];

        b[e] = b[n];
        b[n] = 0;
        last = e;
        e = n;
    }

    return { b, moves: 0 };
}

const WS_WORDS = [
    ['CALM', 0, 1, 'h'],
    ['HOPE', 2, 3, 'h'],
    ['REST', 4, 0, 'h'],
    ['SLEEP', 1, 7, 'v']
];

function wordSearchGrid() {
    const g = [];
    const fill = 'MKTBNDGFRXQWJZVYUILOAPCHE';
    let k = 0;
    let i;
    let j;

    for (i = 0; i < 8; i++) {
        g.push([]);

        for (j = 0; j < 8; j++) {
            g[i].push(fill.charAt((i * 5 + j * 3 + k++) % fill.length));
        }
    }

    WS_WORDS.forEach((w) => {
        for (let n = 0; n < w[0].length; n++) {
            if (w[3] === 'h') {
                g[w[1]][w[2] + n] = w[0].charAt(n);
            } else {
                g[w[1] + n][w[2]] = w[0].charAt(n);
            }
        }
    });

    return g;
}

function wordSearchCells(a, b) {
    const r1 = a[0];
    const c1 = a[1];
    const r2 = b[0];
    const c2 = b[1];
    const out = [];

    if (r1 === r2) {
        const s = Math.min(c1, c2);
        const e = Math.max(c1, c2);

        for (let c = s; c <= e; c++) {
            out.push([r1, c]);
        }
    } else if (c1 === c2) {
        const s2 = Math.min(r1, r2);
        const e2 = Math.max(r1, r2);

        for (let r = s2; r <= e2; r++) {
            out.push([r, c1]);
        }
    }

    return out;
}

function gamesHtml() {
    const g = state.g || (state.g = {});
    const w = state.p.game || 'mem';
    const tabs = `<div class="row" style="margin-bottom:14px">
            ${[
                ['mem', 'Memory match'],
                ['num', 'Number puzzle'],
                ['ws', 'Word search']
            ]
                .map(
                    (t) =>
                        `<button class="btn sm ${w === t[0] ? '' : 'sec'}" data-act="game" data-v="${t[0]}">
                        ${t[1]}
                    </button>`
                )
                .join('')}
        </div>`;

    if (w === 'mem') {
        if (!g.mem) {
            g.mem = newMemoryGame();
        }

        const m = g.mem;
        const won = m.done.length === m.cards.length;

        return `${tabs}
            <div class="card">
                <div class="ch">
                    <h2>Memory match</h2>
                    <span class="chip gray">Moves ${m.moves}</span>
                </div>
                <p class="muted" style="margin:0 0 12px">Flip two cards. Find all matching pairs.</p>
                <div class="gmem">${m.cards
                    .map((c, i) => {
                        const vis = m.open.indexOf(i) > -1 || m.done.indexOf(i) > -1;

                        return `<button class="gc${m.done.indexOf(i) > -1 ? ' ok' : ''}" data-act="mflip" data-id="${i}" aria-label="Card ${i + 1}">${vis ? c : ''}</button>`;
                    })
                    .join(
                        ''
                    )}</div>${won ? `<div class="banner grn" style="margin-top:14px">Well done! You found every pair in ${m.moves} moves.</div>` : ''}
                <button class="btn sec sm" style="margin-top:14px" data-act="gnew" data-v="mem">New game</button>
            </div>`;
    }

    if (w === 'num') {
        if (!g.num) {
            g.num = newNumberGame();
        }

        const n = g.num;
        const sol = n.b.join('') === '123456780';

        return `${tabs}
            <div class="card">
                <div class="ch">
                    <h2>Number puzzle</h2>
                    <span class="chip gray">Moves ${n.moves}</span>
                </div>
                <p class="muted" style="margin:0 0 12px">Slide the tiles into order, 1 to 8, with the blank last.</p>
                <div class="gnum">${n.b.map((v, i) => (v ? `<button class="gc num" data-act="nflip" data-id="${i}">${v}</button>` : '<span class="gc blank"></span>')).join('')}</div>${sol ? `<div class="banner grn" style="margin-top:14px">Solved in ${n.moves} moves. Nice and steady.</div>` : ''}
                <button class="btn sec sm" style="margin-top:14px" data-act="gnew" data-v="num">New puzzle</button>
            </div>`;
    }

    if (!g.ws) {
        g.ws = { sel: null, found: [] };
    }

    const ws = g.ws;
    const grid = wordSearchGrid();
    const fc = {};

    ws.found.forEach((k) => {
        const W = WS_WORDS.filter((x) => x[0] === k)[0];

        for (let q = 0; q < W[0].length; q++) {
            const r = W[3] === 'h' ? W[1] : W[1] + q;
            const c = W[3] === 'h' ? W[2] + q : W[2];

            fc[`${r}-${c}`] = 1;
        }
    });

    return `${tabs}
        <div class="card">
            <div class="ch">
                <h2>Word search</h2>
                <span class="chip gray">Found ${ws.found.length} of ${WS_WORDS.length}</span>
            </div>
            <p class="muted" style="margin:0 0 12px">Tap the first and last letter of a word. Words run across or down.</p>
            <div class="gws">${grid
                .map((row, r) =>
                    row
                        .map((ch, c) => {
                            const on = ws.sel && ws.sel[0] === r && ws.sel[1] === c;

                            return `<button class="gc w${fc[`${r}-${c}`] ? ' ok' : ''}${on ? ' sel' : ''}" data-act="wsel" data-id="${r}-${c}">${ch}</button>`;
                        })
                        .join('')
                )
                .join('')}</div>
            <p style="margin:12px 0 0"><strong>Words:</strong> ${WS_WORDS.map((x) => `<span class="chip ${ws.found.indexOf(x[0]) > -1 ? '' : 'gray'}">${x[0]}</span>`).join(' ')}</p>${ws.found.length === WS_WORDS.length ? `<div class="banner grn" style="margin-top:14px">You found all the words. Take a slow breath, you earned it.</div>` : ''}
            <button class="btn sec sm" style="margin-top:14px" data-act="gnew" data-v="ws">Reset</button>
        </div>`;
}

function selfcare() {
    return `<div class="r2">
            <div class="card" style="text-align:center">
                <h2>Breathing exercise</h2>
                <p class="muted" style="margin:0 0 6px">Breathe in 4, hold 2, breathe out 6. Follow the circle.</p>
                <div class="bring${state.p.breath ? ' go' : ''}"><span id="bt">${state.p.breath ? 'Breathe in' : 'Ready'}</span></div>
                <button class="btn" data-act="breath">
                    ${state.p.breath ? 'Stop' : 'Start'}
                </button>
            </div>
            <div class="stack">
                <div class="card">
                    <h2>Better sleep</h2>
                    <ul class="tl">
                        <li>Keep a fixed wake-up time every day.</li>
                        <li>Put your phone away 30 minutes before bed.</li>
                        <li>If you cannot sleep in 20 minutes, get up and do something calm.</li>
                    </ul>
                </div>
                <div class="card">
                    <h2>Motivation and confidence</h2>
                    <ul class="tl">
                        <li>Do one small thing you can finish today.</li>
                        <li>Compare yourself to your own last week.</li>
                        <li>Write down one thing that went well each evening.</li>
                    </ul>
                </div>
            </div>
        </div>`;
}

function selfcheck() {
    const u = currentUser();
    const hist = db.checks
        .filter((c) => c.uid === u.id)
        .slice()
        .reverse();
    const res = state.p.cres;
    let h = '';

    if (res) {
        const b = checkBand(res.avg);

        h += `<div class="card" style="margin-bottom:16px"><span class="chip">Your result</span>
                <div class="kv2" style="margin:8px 0 2px">${res.avg.toFixed(1)} <span style="font-size:18px;font-weight:500">out of 5</span></div>
                <h3 style="margin:0">${b.t}</h3>
                <p class="muted">${b.m}</p>${
                    b.lvl >= 2
                        ? `<div class="row">
                <button class="btn" data-act="nav" data-v="counselors">Book a counselor</button>
                <button class="btn sec" data-act="nav" data-v="chat">Open chat</button>
            </div>`
                        : ''
                }${b.lvl === 3 ? `<div class="banner red" style="margin-top:12px"><strong>If you feel unsafe, call 999.</strong> ${escapeHtml(db.settings.helpline)}</div>` : ''}
                <p class="small" style="margin-top:12px">This is a self-reflection, not a medical diagnosis.</p>
            </div>`;
    }

    h += `<form class="card" data-form="check">
            <h2>How have you been feeling lately?</h2>
            <p class="muted" style="margin:0 0 6px">Rate each statement from 1 (not at all) to 5 (very much). Takes one minute.</p>${CHECKQ.map(
                (q, i) => `<div class="cq">
            <div>${i + 1}. ${q}</div>
            <div class="row" role="radiogroup" aria-label="Question ${i + 1}">
                ${[1, 2, 3, 4, 5].map((v) => `<label class="pill"><input type="radio" name="q${i}" value="${v}"><span>${v}</span></label>`).join('')}
            </div>
        </div>`
            ).join('')}
            ${errorText()}
            <button class="btn" type="submit" style="margin-top:12px">See my result</button>
            <p class="small" style="margin-top:10px">Only you can see your answers. This is not a diagnosis.</p>
        </form>`;
    h += `<div class="card" style="margin-top:16px">
            <h2>Your past check-ins</h2>${
                hist.length
                    ? hist
                          .slice(0, 6)
                          .map(
                              (c) =>
                                  `<div class="li">
                                  <span>${formatTime(c.t)}</span>
                                  <span class="chip ${c.avg >= 3 ? '' : 'gray'}">${c.avg.toFixed(1)} / 5</span>
                              </div>`
                          )
                          .join('')
                    : '<p class="muted">No check-ins yet.</p>'
            }
        </div>`;

    return h;
}

let breathTimer = null;

function startBreath() {
    if (breathTimer) {
        clearInterval(breathTimer);
    }

    const ph = [
        ['Breathe in', 4],
        ['Hold', 2],
        ['Breathe out', 6]
    ];
    let i = 0;
    let left = ph[0][1];
    const el = document.getElementById('bt');

    if (el) {
        el.textContent = `${ph[0][0]} ${left}`;
    }

    breathTimer = setInterval(() => {
        const e = document.getElementById('bt');

        if (!e || !state.p.breath) {
            clearInterval(breathTimer);
            breathTimer = null;

            return;
        }

        left--;

        if (left <= 0) {
            i = (i + 1) % 3;
            left = ph[i][1];
        }

        e.textContent = `${ph[i][0]} ${left}`;
    }, 1000);
}

views.resources = function () {
    if (state.p.rid) {
        const r = db.resources.filter((x) => x.id === state.p.rid)[0];

        return `<button class="btn sec sm" data-act="nav" data-v="resources">Back</button>
            <div class="card" style="margin-top:12px">
                <div class="ch">
                    <span class="chip gray">${escapeHtml(r.cat)}</span>
                    <button class="btn sec sm" data-act="bm" data-id="${r.id}">
                        ${isSaved(r.id) ? 'Saved' : 'Save for later'}
                    </button>
                </div>
                <h2 style="margin-top:8px">${escapeHtml(r.title)}</h2>
                <p>${escapeHtml(r.body)}</p>
            </div>`;
    }

    const t = state.p.rtab || 'articles';
    const tabs = `<div class="tabs3">
            ${[
                ['articles', 'Articles'],
                ['selfcare', 'Self-care'],
                ['games', 'Games'],
                ['check', 'Self-check']
            ]
                .map(
                    (x) =>
                        `<button data-act="rtab" data-v="${x[0]}" class="${t === x[0] ? 'on' : ''}">${x[1]}</button>`
                )
                .join('')}
        </div>`;
    let body = '';

    if (t === 'selfcare') {
        body = selfcare();
    } else if (t === 'games') {
        body = gamesHtml();
    } else if (t === 'check') {
        body = selfcheck();
    } else {
        const q = (state.p.q || '').toLowerCase();
        const rc = state.p.rcat || '';
        const cats = [];

        db.resources.forEach((r) => {
            if (cats.indexOf(r.cat) < 0) {
                cats.push(r.cat);
            }
        });

        const rl = db.resources.filter(
            (r) =>
                (!q || `${r.title} ${r.cat} ${r.body}`.toLowerCase().indexOf(q) > -1) &&
                (!rc || (rc === '__saved' ? isSaved(r.id) : r.cat === rc))
        );

        const chips = `<div class="row rchips" style="margin-bottom:14px">
                ${[['', 'All']]
                    .concat(cats.map((x) => [x, x]))
                    .concat([
                        [
                            '__saved',
                            `Saved (${db.bookmarks.filter((b) => b.uid === state.uid).length})`
                        ]
                    ])
                    .map(
                        (x) =>
                            `<button class="rpill${rc === x[0] ? ' on' : ''}" data-act="rcat" data-v="${escapeHtml(x[0])}">${escapeHtml(x[1])}</button>`
                    )
                    .join('')}
            </div>`;

        body =
            chips +
            (q ? `<p class="muted">Results for "${escapeHtml(state.p.q)}": ${rl.length}</p>` : '') +
            (rl.length
                ? `<div class="rsc-grid">${rl.map(resCard).join('')}</div>`
                : `<div class="card">
                        <p class="muted">Nothing found.</p>
                    </div>`);
    }

    return `<h1>Resource library</h1>${tabs}${body}`;
};

actions.rtab = function (id, v) {
    state.p = { rtab: v };
    state.g = state.g || {};
    render();
};

actions.game = function (id, v) {
    state.p = { rtab: 'games', game: v };
    render();
};

actions.gnew = function (id, v) {
    state.g = state.g || {};

    if (v === 'mem') {
        state.g.mem = newMemoryGame();
    }

    if (v === 'num') {
        state.g.num = newNumberGame();
    }

    if (v === 'ws') {
        state.g.ws = { sel: null, found: [] };
    }

    render();
};

actions.mflip = function (id) {
    const m = state.g.mem;

    if (!m || m.lock || m.open.indexOf(id) > -1 || m.done.indexOf(id) > -1) {
        return;
    }

    m.open.push(id);

    if (m.open.length === 2) {
        m.moves++;

        const a = m.open[0];

        const b = m.open[1];

        if (m.cards[a] === m.cards[b]) {
            m.done.push(a, b);
            m.open = [];
        } else {
            m.lock = true;
            setTimeout(() => {
                m.open = [];
                m.lock = false;

                if (state.view === 'resources') {
                    render();
                }
            }, 700);
        }
    }

    render();
};

actions.nflip = function (id) {
    const n = state.g.num;
    const e = n.b.indexOf(0);
    const r1 = Math.floor(id / 3);
    const c1 = id % 3;
    const r2 = Math.floor(e / 3);
    const c2 = e % 3;

    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1) {
        n.b[e] = n.b[id];
        n.b[id] = 0;
        n.moves++;
        render();
    }
};

actions.wsel = function (id, v, t) {
    const ws = state.g.ws;
    const p = String(t.dataset.id).split('-').map(Number);

    if (!ws.sel) {
        ws.sel = p;

        return render();
    }

    const cells = wordSearchCells(ws.sel, p);
    const str = cells.map((c) => wordSearchGrid()[c[0]][c[1]]).join('');
    const rev = str.split('').reverse().join('');
    const hit = WS_WORDS.filter(
        (w) => (w[0] === str || w[0] === rev) && ws.found.indexOf(w[0]) < 0
    )[0];

    ws.sel = null;

    if (hit) {
        ws.found.push(hit[0]);
        toast(`Found ${hit[0]}`);
    } else if (cells.length > 1) {
        toast('Not a word, try again', true);
    }

    render();
};

actions.breath = function () {
    state.p.breath = !state.p.breath;
    render();

    if (state.p.breath) {
        startBreath();
    }
};

actions.bm = function (id) {
    apiAction('POST', `/api/bookmarks/${id}`);
};

actions.rcat = function (id, v) {
    state.p.rcat = v;
    render();
};

forms.check = function (d) {
    const v = [];

    for (let i = 0; i < 5; i++) {
        if (!d[`q${i}`]) {
            state.err = 'Please answer all five questions.';
            state.p.rtab = 'check';

            return render();
        }

        v.push(+d[`q${i}`]);
    }

    apiForm('POST', '/api/checks', { answers: v }, (res) => {
        state.p = { rtab: 'check', cres: { avg: res.avg } };
        render();
    });
};
