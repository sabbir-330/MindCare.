const ICONS = {
    heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
    bell: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4'
};

function icon(n, c) {
    return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c || '#285ABA'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
}

const BUTTON_ICONS = {
    flag: 'M5 21V4h11l-2 4 2 4H5',
    check: 'M5 13l4 4L19 7',
    x: 'M6 6l12 12M18 6L6 18',
    plus: 'M12 5v14M5 12h14',
    arrow: 'M5 12h14M13 6l6 6-6 6'
};

function buttonIcon(n) {
    const d = BUTTON_ICONS[n] || ICONS[n];

    return d
        ? `<svg class="bi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
        : '';
}

function ensureReports() {
    if (db && !db.reports) {
        db.reports = [];
    }
}

function toast(m, bad) {
    if (LEAVING) {
        keepToasts([{ m, bad }]);

        return;
    }

    const el = document.createElement('div');

    el.className = `toast${bad ? ' bad' : ''}`;
    el.textContent = m;
    document.getElementById('toasts').appendChild(el);

    // Short messages go quickly; error messages stay a little longer to read
    setTimeout(
        () => {
            el.classList.add('out');
            setTimeout(() => el.remove(), 250);
        },
        bad ? 2800 : 1600
    );
}

function go(v, p) {
    if (state.uid && state.view && state.view !== v) {
        state.hist = state.hist || [];
        state.hist.push({ v: state.view, p: state.p });

        if (state.hist.length > 30) {
            state.hist.shift();
        }
    }

    state.view = v;
    state.p = p || {};
    state.err = '';
    state.msg = '';
    state.bell = false;
    state.umenu = false;
    state.drawer = false;
    render();
    window.scrollTo(0, 0);

    const ap = document.getElementById('app');

    if (ap) {
        ap.scrollTop = 0;
    }

    refreshData();
}

function errorText(form) {
    if (!state.err || (form && state.errForm && form !== state.errForm)) {
        return '';
    }

    return `<p class="err" role="alert">${escapeHtml(state.err)}</p>`;
}

const MOOD_COLORS = ['', '#F0625A', '#FFA45C', '#FFE9A0', '#FFD23F', '#F6B100'];

function face(v, sz, empty) {
    const c = empty ? '#fff' : MOOD_COLORS[v];
    const st = empty ? '#C9D8CE' : 'none';
    const m =
        [
            '',
            'M9 18c1.2-1.6 4.8-1.6 6 0',
            'M9 17.5c1.2-.8 4.8-.8 6 0',
            'M9 16.5h6',
            'M8.5 15.5c1.8 2.2 5.2 2.2 7 0',
            'M8 15c1.9 3 6.1 3 8 0'
        ][v] || '';

    return `<svg class="face" width="${sz || 34}" height="${sz || 34}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${c}" stroke="${st}" stroke-width="1.5"${empty ? ' stroke-dasharray="3 3"' : ''}/>${empty ? '' : `<circle cx="8.6" cy="10" r="1.3" fill="#102850"/><circle cx="15.4" cy="10" r="1.3" fill="#102850"/><path d="${m}" fill="none" stroke="#102850" stroke-width="1.6" stroke-linecap="round"/>`}</svg>`;
}

function backLabel(u) {
    const h = state.hist || [];

    for (let i = h.length - 1; i >= 0; i--) {
        const v = h[i].v;

        if (v === state.view) {
            continue;
        }

        if (v === 'book') {
            return 'Book a session';
        }

        const m = MENU[u.role].filter((x) => x[0] === v)[0];

        if (m) {
            return m[1];
        }
    }

    return MENU[u.role][0][1];
}

function backBtn(u) {
    const to = backLabel(u);

    return `<button class="backpro" data-act="back" aria-label="Back to ${escapeHtml(to)}" title="Back to ${escapeHtml(to)}">
            <span class="bp-ic">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
            </span>
            <span class="bp-tx">
                <b>Back</b>
                <small>${escapeHtml(to)}</small>
            </span>
        </button>`;
}

function moodCal(uid, weeks) {
    weeks = weeks || 5;

    const mm = myMoods(uid);

    const by = {};

    mm.forEach((m) => {
        by[m.date] = m.val;
    });

    const t = new Date();

    const dow = (t.getDay() + 6) % 7;
    const start = new Date(t);

    start.setDate(t.getDate() - dow - (weeks - 1) * 7);

    let o = `<div class="mcal"><span></span>${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<i class="mh">${x}</i>`).join('')}`;

    for (let w = 0; w < weeks; w++) {
        const d0 = new Date(start);

        d0.setDate(start.getDate() + w * 7);
        o += `<span class="mw">${d0.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>`;

        for (let k = 0; k < 7; k++) {
            const d = new Date(d0);

            d.setDate(d0.getDate() + k);

            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const v = by[key];
            const fut = d > t;

            o += `<i class="mc${fut ? ' fut' : ''}" title="${key}${v ? `: ${MOODS[v]}` : ''}" style="${v ? `background:${MOOD_COLORS[v]}` : ''}"></i>`;
        }
    }

    return `${o}</div>
        <div class="mleg"><span>Low</span>${[1, 2, 3, 4, 5].map((v) => `<i style="background:${MOOD_COLORS[v]}"></i>`).join('')}<span>Great</span></div>`;
}

function horizontalBars(rows, unit) {
    const mx = Math.max.apply(null, rows.map((r) => r.n).concat([1]));

    return `<div class="hb">
            ${rows
                .map(
                    (r) => `<div class="hr2">
            <span class="hl2">${escapeHtml(r.l)}</span>
            <span class="ht"><i style="width:${Math.round((r.n / mx) * 100)}%;background:${r.c || '#285ABA'}"></i></span>
            <b>${r.n}${unit || ''}</b>
        </div>`
                )
                .join('')}
        </div>`;
}

function sidecard(u) {
    if (u.role === 'student') {
        const n = streak(u.id);
        const ds = dayList(7);
        const set = {};

        myMoods(u.id).forEach((m) => {
            set[m.date] = 1;
        });

        return `<div class="scard"><small>Check-in streak</small><b>${n} day${n === 1 ? '' : 's'}</b>
                <div class="sdots">
                    ${ds.map((d) => `<i class="${set[d] ? 'on' : ''}"></i>`).join('')}
                </div>
                <p>${set[dateText(0)] ? 'Logged today. Nice work.' : 'Log your mood to keep it going.'}</p>
            </div>`;
    }

    if (u.role === 'counselor') {
        const nx = db.appts
            .filter((a) => a.cid === u.id && a.status === 'confirmed')
            .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1))[0];

        return `<div class="scard"><small>Next session</small><b>${nx ? formatDate(nx.date) : 'None yet'}</b>
                <p>${nx ? nx.time : 'Set your availability'}</p>
            </div>`;
    }

    const al = db.alerts.filter((a) => a.status === 'new').length;

    return `<div class="scard"><small>Open crisis alerts</small><b>${al}</b>
            <p>${al ? 'Needs your attention' : 'All clear'}</p>
        </div>`;
}

const BOTTOM_NAV = {
    student: ['dash', 'mood', 'counselors', 'appts', 'aichat'],
    counselor: ['cdash', 'requests', 'avail', 'cchat', 'alerts'],
    admin: ['adash', 'approvals', 'users', 'crisis', 'reports']
};
const SHORT_LABELS = {
    dash: 'Home',
    cdash: 'Home',
    adash: 'Home',
    mood: 'Mood',
    counselors: 'Counselors',
    appts: 'Bookings',
    chat: 'Chat',
    aichat: 'MindMate',
    requests: 'Requests',
    avail: 'Slots',
    cchat: 'Chat',
    alerts: 'Alerts',
    approvals: 'Approvals',
    users: 'Users',
    crisis: 'Crisis',
    reports: 'Reports'
};

const EYE_OPEN = 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z';
const EYE_SHUT = 'M3 3l18 18M10.6 5.1A10.6 10.6 0 0112 5c6.4 0 10 7 10 7a17.6 17.6 0 01-3.2 4.2M6.6 6.6A17.3 17.3 0 002 12s3.6 7 10 7a10.4 10.4 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2';

function eyeSvg(shut) {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shut ? EYE_SHUT : EYE_OPEN}"/></svg>`;
}

function field(label, name, type, extra) {
    const input = `<input class="in" id="f_${name}" name="${name}" type="${type || 'text'}" ${extra || ''}>`;

    // Password boxes get an eye button to show or hide what was typed
    return type === 'password'
        ? `<label class="l" for="f_${name}">${label}</label>
        <div class="pwrap">${input}<button class="pweye" type="button" data-act="pweye" aria-label="Show password" aria-pressed="false" aria-controls="f_${name}">${eyeSvg(false)}</button></div>`
        : `<label class="l" for="f_${name}">${label}</label>
        ${input}`;
}

function cols(list) {
    const mx = Math.max(
        4,
        Math.max.apply(
            null,
            list.map((x) => x.n)
        )
    );
    const w = 420;
    const h = 210;
    const top = 24;
    const bot = 34;
    const L = 26;
    const ch = h - top - bot;
    const bw = 30;
    const gap = (w - L - 10 - bw * list.length) / (list.length - 1);
    let o = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Mood logs per day">`;

    for (let g = 0; g <= mx; g++) {
        const y = top + ch - (g * ch) / mx;

        o += `<line x1="${L}" x2="${w - 6}" y1="${y}" y2="${y}" stroke="${g ? '#E8F0FB' : '#CFDDD4'}"/><text x="${L - 8}" y="${y + 4}" font-size="11" text-anchor="end" fill="#55657D">${g}</text>`;
    }

    list.forEach((x, i) => {
        const bh = (x.n * ch) / mx;
        const bx = L + 8 + i * (bw + gap - 0.6);
        const by = top + ch - bh;
        const last = i === list.length - 1;

        if (x.n) {
            o += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="8" fill="${last ? '#1B3D7A' : '#C2DAFA'}"/><text x="${bx + bw / 2}" y="${by - 6}" font-size="12" font-weight="700" text-anchor="middle" fill="#1B3D7A">${x.n}</text>`;
        }

        o += `<text x="${bx + bw / 2}" y="${h - 12}" font-size="12" text-anchor="middle" fill="#55657D">${x.l}</text>`;
    });

    return `${o}</svg>`;
}

Object.assign(ICONS, {
    mood: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01',
    cal: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z',
    chat: 'M4 5h16v11H9l-5 4z',
    book: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h12',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    users: 'M16 11a3 3 0 100-6 3 3 0 000 6zM8 12a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5',
    alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
    chart: 'M4 20V4M4 20h16M8 16v-5M13 16V8M18 16v-9',
    gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.4 1a7 7 0 00-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.4-1c.6.5 1.3.9 2 1.2l.4 2.7h4l.4-2.7c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
    check: 'M5 13l4 4L19 7',
    clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
    lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4'
});

const NAV_ICONS = {
    dash: 'cal',
    cdash: 'cal',
    adash: 'chart',
    mood: 'mood',
    counselors: 'users',
    appts: 'cal',
    chat: 'chat',
    aichat: 'chat',
    resources: 'book',
    settings: 'shield',
    requests: 'cal',
    avail: 'clock',
    cchat: 'chat',
    alerts: 'alert',
    cprofile: 'users',
    approvals: 'shield',
    users: 'users',
    adminres: 'book',
    crisis: 'alert',
    reports: 'chart',
    asettings: 'gear',
    profile: 'users',
    aprofile: 'users'
};

Object.assign(ICONS, {
    sun: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z',
    moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
    home: 'M4 11l8-7 8 7v9a1 1 0 01-1 1h-5v-6h-4v6H5a1 1 0 01-1-1z',
    menu: 'M5 7l5 5-5 5M12 7l5 5-5 5',
    search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4'
});

function tile(i, t, sub, v, nb) {
    return `<button class="tile" data-act="nav" data-v="${v}">
            <div class="ti">
                ${icon(i, '#285ABA')}
            </div>
            <b>${t}${nb ? `<span class="nb">${nb}</span>` : ''}</b><span>${sub}</span>
        </button>`;
}

function score(u) {
    if (u.role === 'student') {
        const m = myMoods(u.id).slice(-7);
        const a = m.length ? m.reduce((x, y) => x + y.val, 0) / m.length : 0;

        return {
            l: 'Wellness score',
            v: m.length ? `${Math.round(a * 20)}%` : '--',
            p: Math.round(a * 20),
            t: m.length ? `Based on your last ${m.length} mood logs` : 'Log your mood to start'
        };
    }

    if (u.role === 'counselor') {
        const n = db.appts.filter((a) => a.cid === u.id && a.status === 'confirmed').length;

        return { l: 'Sessions booked', v: n, p: Math.min(100, n * 20), t: 'Confirmed with users' };
    }

    const al = db.alerts.filter((a) => a.status === 'new').length;

    return {
        l: 'Safety status',
        v: al ? `${al} open` : 'All clear',
        p: al ? 40 : 100,
        t: al ? 'Crisis alerts need review' : 'No open crisis alerts'
    };
}

const MENU = {
    student: [
        ['dash', 'Dashboard'],
        ['mood', 'Mood tracker'],
        ['counselors', 'Counselors'],
        ['appts', 'My appointments'],
        ['aichat', 'MindMate AI'],
        ['chat', 'Counselor chat'],
        ['resources', 'Resources'],
        ['settings', 'Privacy and settings'],
        ['profile', 'My Profile']
    ],
    counselor: [
        ['cdash', 'Dashboard'],
        ['requests', 'Requests and sessions'],
        ['avail', 'Availability'],
        ['cchat', 'Chat'],
        ['alerts', 'Crisis alerts'],
        ['cprofile', 'My Profile']
    ],
    admin: [
        ['adash', 'Dashboard'],
        ['approvals', 'Counselor approval'],
        ['users', 'Users'],
        ['adminres', 'Resources'],
        ['crisis', 'Crisis monitor'],
        ['reports', 'Reports'],
        ['asettings', 'System settings'],
        ['aprofile', 'My Profile']
    ]
};

function accentTitle(t) {
    const w = t.split(' ');

    return w.length > 1 ? `${w.slice(0, -1).join(' ')} <span>${w[w.length - 1]}</span>` : t;
}

function pubShell(c) {
    const on = function (v) {
        return state.view === v ? ' on' : '';
    };

    const auth = ['login', 'register', 'forgot', 'adminlogin'].indexOf(state.view) > -1;
    const blobs = '';

    return `<header class="pubtop${state.view === 'home' ? ' hmv' : ''}">
            <div class="wrap topin">
                <button class="logo" data-act="nav" data-v="home">
                    <span class="lt sm">
                        ${icon('heart', '#1B3D7A')}
                    </span>MindCare
                </button>
                <nav class="pub" aria-label="Main">
                    <button class="lnk${on('home')}" data-act="nav" data-v="home">Home</button>
                    <button class="lnk${on('about')}" data-act="nav" data-v="about">How it works</button>
                    <button class="lnk${on('helpline')}" data-act="nav" data-v="helpline">Get help now</button>
                    <button class="lnk${on('privacy')}" data-act="nav" data-v="privacy">Privacy</button>
                </nav>
                <button class="ibtn pubdark" data-act="dark" aria-label="Toggle dark mode" title="Light or dark mode">
                    ${icon(state.dark ? 'sun' : 'moon', '#1B3D7A')}
                </button>
                <button class="btn navlogin" data-act="tologin" data-v="user">Log in</button>
                <button class="btn sec navlogin" data-act="toreg" data-v="user">Create account</button>
                <button class="burger" data-act="drawer" aria-label="Open menu">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1B3D7A" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
                </button>
            </div>
        </header>${
            state.drawer
                ? `<div class="dov" data-act="drawer"></div>
                <aside class="dside" aria-label="Menu">
                    <div class="dhead"><span class="logo2">MindCare</span><button class="burger on" data-act="drawer" aria-label="Close menu">&times;</button></div>${[
                        ['home', 'Home'],
                        ['about', 'How it works'],
                        ['helpline', 'Get help now'],
                        ['privacy', 'Privacy']
                    ]
                        .map(
                            (x) =>
                                `<button class="dlink${on(x[0])}" data-act="nav" data-v="${x[0]}">${x[1]}</button>`
                        )
                        .join('')}
                    <button class="dlink sndbtn" aria-pressed="${soundOn()}" data-act="sound">${soundLabel()}</button>
                    <div class="dcta"><button class="btn" data-act="tologin" data-v="user">Log in</button><button class="btn sec" data-act="toreg" data-v="user">Create account</button></div>
                </aside>`
                : ''
        }${
            auth
                ? `<main class="auth${state.view === 'register' ? ' regm' : ''}">
            ${blobs}
            ${c}
        </main>`
                : `<main class="wrap" style="padding-top:12px;padding-bottom:${state.view === 'home' ? '10' : '40'}px">
            ${c}
        </main>`
        }${
            state.view === 'home'
                ? ''
                : `<footer class="foot">
            <div class="wrap">MindCare, a DIU student project. Not a replacement for professional treatment. In an emergency call 999.</div>
        </footer>`
        }`;
}

function kpi(label, val, sub, go, dark, chip) {
    return `<div class="kpi${dark ? ' dk' : ''}">
            <div class="kh">
                <span>${label}</span>
                ${go ? `<button class="kgo" data-act="nav" data-v="${go}" aria-label="Open ${label}">&#8599;</button>` : ''}
            </div>
            <div class="kv2">${val}</div>
            <div class="ks">${chip ? `<span class="dl ${chip[0]}">${chip[1]}</span> ` : ''}${sub}</div>
        </div>`;
}

function csvDownload(name, rows) {
    try {
        const t = rows
            .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        if (window.desktop) {
            window.desktop.saveFile(name, t).then((r) => {
                toast(r.saved ? 'Report saved' : 'Save cancelled', !r.saved);
            });

            return;
        }

        const b = new Blob([t], { type: 'text/csv' });
        const a = document.createElement('a');

        a.href = URL.createObjectURL(b);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('Report exported');
    } catch (e) {
        toast('Export is not available here');
    }
}

const SUBTITLES = {
    dash: 'Your mood, sessions and support in one calm place.',
    cdash: 'Your sessions, requests and alerts at a glance.',
    adash: 'Everything the platform is doing, in one place.',
    mood: 'Log how you feel and watch your trend.',
    counselors: 'Find a verified counselor and book a private session.',
    appts: 'Upcoming and past sessions.',
    aichat: 'Talk freely with an AI companion. No name, no judgement.',
    chat: 'Direct, private chat with your counselor.',
    resources: 'Short guides on stress, sleep and calm.',
    settings: 'Your privacy and your data.',
    profile: 'Your anonymous account details.',
    book: 'Pick a free slot that suits you.',
    requests: 'Accept or decline session requests.',
    avail: 'Set the times you are free.',
    cchat: 'Reply to your users.',
    alerts: 'Priority cases that need you.',
    cprofile: 'Your public counselor details.',
    approvals: 'Verify counselor applications.',
    users: 'Manage accounts.',
    adminres: 'Add and edit library content.',
    crisis: 'Alerts only. Chat text is never shown.',
    reports: 'Anonymous platform statistics.',
    asettings: 'Keywords and helpline number.',
    aprofile: 'Administrator account.'
};

function shell(c) {
    const u = currentUser();
    const unread = db.notifs.filter((n) => n.uid === u.id && !n.read).length;
    const mine = db.notifs
        .filter((n) => n.uid === u.id)
        .slice(-6)
        .reverse();
    const h = c.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    let title = 'MindCare';

    if (h) {
        title = h[1].replace(/<[^>]+>/g, '');
        c = c.replace(h[0], '');
    }

    const gen = ['settings', 'profile', 'asettings', 'aprofile', 'cprofile'];
    const item = function (m) {
        const on = state.view === m[0];

        return `<button class="nav${on ? ' on' : ''}" data-act="nav" data-v="${m[0]}">
                ${icon(m[0].slice(-4) === 'dash' ? 'home' : NAV_ICONS[m[0]], on ? '#1B3D7A' : '#55657D')}
                ${m[1]}
                ${BADGES[m[0]] ? `<span class="nb2">${BADGES[m[0]]}</span>` : ''}
            </button>`;
    };

    const pan = state.bell
        ? `<div class="pan" role="dialog" aria-label="Notifications" style="color:#102850">
                <div class="row between">
                    <strong>Notifications</strong>
                    <button class="btn sec sm" data-act="readall">Mark all read</button>
                </div>${
                    mine.length
                        ? mine
                              .map(
                                  (n) => `<div class="li">
                <span style="font-weight:${n.read ? 400 : 600}">${escapeHtml(n.text)}</span>
                <span class="small">${formatTime(n.t)}</span>
            </div>`
                              )
                              .join('')
                        : `<p class="muted" style="margin-top:10px">Nothing yet.</p>`
                }
            </div>`
        : '';
    const chatv = u.role === 'student' ? 'chat' : u.role === 'counselor' ? 'cchat' : 'crisis';
    const prof =
        u.role === 'student' ? 'profile' : u.role === 'counselor' ? 'cprofile' : 'aprofile';
    const setv =
        u.role === 'student' ? 'settings' : u.role === 'counselor' ? 'cprofile' : 'asettings';
    const unreadChat = db.notifs.filter(
        (n) => n.uid === u.id && !n.read && /message|chat/i.test(n.text)
    ).length;
    const home = MENU[u.role][0][0];
    const sc = score(u);
    const nm = u.name || u.username;
    const ini =
        nm
            .replace(/[^A-Za-z]/g, '')
            .slice(0, 2)
            .toUpperCase() || 'U';
    const sub = SUBTITLES[state.view] || '';
    const rg = String(state.p.range || 30);
    const ACTS = {
        dash: `<button class="btn" data-act="nav" data-v="mood">+ Log mood</button><button class="btn sec" data-act="nav" data-v="counselors">Book a session</button>`,
        cdash: `<button class="btn" data-act="nav" data-v="avail">Set availability</button><button class="btn sec" data-act="nav" data-v="cchat">Open chat</button>`,
        adash: `<button class="btn" data-act="nav" data-v="adminres">+ Add resource</button><button class="btn sec" data-act="nav" data-v="reports">View reports</button>`,
        reports: `<div class="pills">
                ${['7', '30', '90'].map((r) => `<button data-act="range" data-v="${r}" class="${rg === r ? 'on' : ''}">${r}D</button>`).join('')}
            </div>
            <button class="btn sec" data-act="exportcsv">Export CSV</button>`,
        counselors: '',
        appts: `<button class="btn" data-act="nav" data-v="counselors">+ New booking</button>`,
        requests: `<button class="btn sec" data-act="nav" data-v="avail">Set availability</button>`
    };

    const BADGES = {
        appts: db.appts.filter(
            (a) => a.sid === u.id && (a.status === 'pending' || a.status === 'confirmed')
        ).length,
        requests: db.appts.filter((a) => a.cid === u.id && a.status === 'pending').length,
        alerts: db.alerts.filter((a) => a.cid === u.id && a.status === 'new').length,
        approvals: db.users.filter((x) => x.role === 'counselor' && x.status === 'pending').length,
        crisis: db.alerts.filter((a) => a.status === 'new').length
    };
    const nav = MENU[u.role]
        .filter((m) => gen.indexOf(m[0]) < 0)
        .map(item)
        .join('');
    const gnav = MENU[u.role]
        .filter((m) => gen.indexOf(m[0]) > -1)
        .map(item)
        .join('');
    const bnav = `<nav class="bnav" aria-label="Main">
            ${BOTTOM_NAV[u.role]
                .map((k) => {
                    const on = state.view === k;

                    return `<button class="bi${on ? ' on' : ''}" data-act="nav" data-v="${k}">${icon(k.slice(-4) === 'dash' ? 'home' : NAV_ICONS[k], on ? '#1B3D7A' : '#55657D')}<span>${SHORT_LABELS[k]}</span>${BADGES[k] ? `<em>${BADGES[k]}</em>` : ''}</button>`;
                })
                .join('')}
        </nav>`;

    return `<div class="appshell">
            <aside class="sidebar${state.sbhide ? ' hide' : ''}">
                <div class="brand">
                    <div class="lt">
                        ${icon('heart', '#fff')}
                    </div>
                    <div><b>MindCare</b><span>Mental Wellness Platform</span></div>
                </div>
                <div class="slabel">MENU</div>
                ${nav}
                <div class="slabel">GENERAL</div>
                ${gnav}
                <div class="spacer"></div>
                ${sidecard(u)}
            </aside>
            <main class="appmain">
                <div class="topnav">
                    ${state.view === home ? '' : backBtn(u)}
                    <button class="tbtn" data-act="sbtoggle" aria-label="Toggle sidebar">
                        ${icon('menu', '#1B3D7A')}
                    </button>
                    <form data-form="search">
                        <span class="sico">${icon('search', '#55657D').replace('width="26" height="26"', 'width="18" height="18"')}</span>
                        <input class="sin" name="q" placeholder="Search resources" aria-label="Search resources" autocomplete="off"><kbd>/</kbd>
                    </form>
                    <span class="sp"></span>
                    <button class="ibtn" data-act="dark" aria-label="Toggle dark mode" title="Light or dark mode">
                       ${icon(state.dark ? 'sun' : 'moon', '#1B3D7A')}
                     </button>
                    <button class="ibtn" data-act="nav" data-v="${chatv}" aria-label="Messages">
                        ${icon('chat', '#1B3D7A')}
                        ${unreadChat ? `<span class="bd">${unreadChat}</span>` : ''}
                    </button>
                    <div class="bellw">
                        <button class="ibtn" data-act="bell" aria-label="Notifications">
                            ${icon('bell', '#1B3D7A')}
                            ${unread ? '<span class="gd"></span>' : ''}
                        </button>${pan}
                    </div>
                    <span class="rolepill">
                        <i></i>
                        ${roleLabel(u.role)}
                    </span>
                    <div class="bellw">
                        <button class="whoami avbtn" data-act="umenu" aria-label="Account menu" aria-expanded="${state.umenu ? 'true' : 'false'}">
                            <span class="avt">
                                ${ini}
                            </span>
                        </button>${
                            state.umenu
                                ? `<div class="umenu" role="menu">
                    <div class="uh">
                        <div class="avt">
                            ${ini}
                        </div>
                        <div><b>${escapeHtml(nm)}</b><span>User ID ${u.role === 'student' ? '#' : ''}${u.id} · ${roleLabel(u.role)}</span></div>
                    </div>
                    <button role="menuitem" data-act="nav" data-v="${prof}">My Profile</button><button role="menuitem" data-act="nav" data-v="${setv}">Settings</button>${MENU[
                        u.role
                    ]
                        .filter(
                            (m) =>
                                BOTTOM_NAV[u.role].indexOf(m[0]) < 0 &&
                                m[0] !== prof &&
                                m[0] !== setv
                        )
                        .map(
                            (m) =>
                                `<button class="morelink" role="menuitem" data-act="nav" data-v="${m[0]}">${m[1]}</button>`
                        )
                        .join(
                            ''
                        )}<button class="sndbtn" role="menuitemcheckbox" aria-checked="${soundOn()}" data-act="sound">${soundLabel()}</button><button class="so" role="menuitem" data-act="logout">Sign out</button>
                </div>`
                                : ''
                        }
                    </div>
                </div>
                <div class="phead">
                    <div class="pl">
                        <div class="ptx">
                            <h2>${accentTitle(escapeHtml(title))}</h2>
                            <p>${escapeHtml(sub)}</p>
                        </div>
                    </div>
                    <div class="pact">
                        ${ACTS[state.view] || ''}
                    </div>
                </div>
                <div class="appcontent">${c}</div>
            </main>
        </div>${bnav}`;
}

function modalHtml() {
    if (!state.modal) {
        return '';
    }

    const m = state.modal;

    return `<div class="ov">
            <div class="mod" role="dialog" aria-modal="true" aria-label="${escapeHtml(m.title)}">
                <h2>${escapeHtml(m.title)}</h2>${m.body}
                <div class="row" style="margin-top:16px">
                    ${m.actions
                        .map(
                            (
                                a
                            ) => `<button class="btn ${a.cls || ''}" data-act="${a.act}" data-id="${a.id || 0}">
            ${a.label}
        </button>`
                        )
                        .join('')}
                </div>
            </div>
        </div>`;
}

function darkKey() {
    return `mindcare_dark_${state.uid || 'guest'}`;
}

function readDark() {
    try {
        return localStorage.getItem(darkKey()) === '1';
    } catch (e) {
        return false;
    }
}

function applyDark() {
    document.documentElement.classList.toggle('dark', !!state.dark);

    try {
        localStorage.setItem(darkKey(), state.dark ? '1' : '0');
        sessionStorage.setItem('mindcare_dark_now', state.dark ? '1' : '0');
        localStorage.removeItem('mindcare_dark');
    } catch (e) {}
}

const views = {};

const TICK_ONE =
    '<svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 5.5l3 3L11.5 1.5"/></svg>';
const TICK_TWO =
    '<svg width="19" height="10" viewBox="0 0 19 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 5.5l3 3L11.5 1.5"/><path d="M8.2 7.2l1.3 1.3L16.5 1.5"/></svg>';
const PLANE =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M3.4 20.4l17.45-7.48a1 1 0 000-1.84L3.4 3.6a.99.99 0 00-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z"/></svg>';

function clockTime(t) {
    return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// One grey tick: sent. Two grey: delivered. Two blue: seen.
// A first message before the session keeps one tick until the counselor replies.
function tickOf(m, list, i) {
    const answered = list.slice(i + 1).some((x) => x.from !== m.from && x.from !== 'note');

    if (m.early && !answered) {
        return `<span class="tk" title="Sent">${TICK_ONE}</span>`;
    }

    if (m.seenAt) {
        return `<span class="tk seen" title="Seen">${TICK_TWO}</span>`;
    }

    return m.deliveredAt
        ? `<span class="tk" title="Delivered">${TICK_TWO}</span>`
        : `<span class="tk" title="Sent">${TICK_ONE}</span>`;
}

function msgs(list) {
    const body = list.length
        ? list
              .map((m, i) => {
                  if (m.from === 'note') {
                      return `<div class="bznote">${escapeHtml(m.text)}</div>`;
                  }

                  const me = m.from === state.role_view;

                  return `<div class="b ${me ? 'me' : 'th'}">${escapeHtml(m.text)}<div class="bm"><span>${clockTime(m.t)}</span>${me ? tickOf(m, list, i) : ''}</div></div>`;
              })
              .join('')
        : '<p class="muted">No messages yet.</p>';

    return `<div class="msgwrap">
            <div class="msgs" aria-live="polite">${body}</div>
            <button class="tobottom" type="button" data-act="tobottom" aria-label="Go to the newest message" hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7"/></svg>
                <span class="tbn" hidden></span>
            </button>
        </div>`;
}

const GC_PAUSE = 'M10 9v6M14 9v6M12 21a9 9 0 100-18 9 9 0 000 18z';

function glassCard(kind, title, text, small, extra) {
    const path = kind === 'pause' ? GC_PAUSE : kind === 'heart' ? ICONS.heart : BUTTON_ICONS.check;
    const color = kind === 'pause' ? '#285ABA' : '#2E9E62';

    return `<div class="gcard${kind === 'pause' ? '' : ' done'}" role="status">
            <div class="gic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></div>
            <b>${title}</b>
            <p>${text}</p>
            ${small ? `<span class="gsm">${small}</span>` : ''}${extra || ''}
        </div>`;
}

// Same card for both sides when the counselor is Busy during the session
function pausedCard(cname) {
    return glassCard(
        'pause',
        `Sorry, ${escapeHtml(cname)} is unavailable right now.`,
        'Your session is paused for a little while. We apologise for the wait.',
        'The chat will open again as soon as the counselor writes to you.'
    );
}

function sessionText(date, time) {
    const d = new Date(`${date}T00:00:00`);
    const day = isNaN(d) ? date : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

    return `${day} at ${time}`;
}

/* ----- Keep the chat scrolled to the newest message, with a jump button when reading older ones ----- */

let CHAT_SCROLL = null;

function chatKey() {
    return `${state.view}:${state.p.cid || state.p.sid || ''}`;
}

function saveChatScroll() {
    const m = document.querySelector('.msgs');

    if (!m) {
        CHAT_SCROLL = null;

        return;
    }

    const prev = CHAT_SCROLL && CHAT_SCROLL.key === chatKey() ? CHAT_SCROLL : null;

    CHAT_SCROLL = {
        key: chatKey(),
        top: m.scrollTop,
        atBottom: m.scrollHeight - m.scrollTop - m.clientHeight < 40,
        count: m.querySelectorAll('.b, .bznote').length,
        unread: prev ? prev.unread : 0
    };
}

function showJump(m, unread) {
    const btn = m.parentNode.querySelector('.tobottom');

    if (!btn) {
        return;
    }

    const far = m.scrollHeight - m.scrollTop - m.clientHeight >= 40;
    const badge = btn.querySelector('.tbn');

    btn.hidden = !far;
    badge.hidden = !(far && unread > 0);
    badge.textContent = unread > 9 ? '9+' : String(unread);
}

function restoreChatScroll() {
    const m = document.querySelector('.msgs');

    if (!m) {
        return;
    }

    const count = m.querySelectorAll('.b, .bznote').length;
    const prev = CHAT_SCROLL && CHAT_SCROLL.key === chatKey() ? CHAT_SCROLL : null;

    if (!prev || prev.atBottom) {
        m.scrollTop = m.scrollHeight;
        CHAT_SCROLL = { key: chatKey(), top: m.scrollTop, atBottom: true, count, unread: 0 };
        showJump(m, 0);

        return;
    }

    m.scrollTop = prev.top;
    prev.unread += Math.max(0, count - prev.count);
    prev.count = count;
    showJump(m, prev.unread);
}

document.addEventListener(
    'scroll',
    (e) => {
        const m = e.target;

        if (!m || !m.classList || !m.classList.contains('msgs')) {
            return;
        }

        if (m.scrollHeight - m.scrollTop - m.clientHeight < 40 && CHAT_SCROLL) {
            CHAT_SCROLL.unread = 0;
        }

        showJump(m, CHAT_SCROLL ? CHAT_SCROLL.unread : 0);
    },
    true
);

// Opening a chat marks the other person's messages as seen (quietly, no loading circle)
let SEEN_BUSY = false;

function markSeen(other, mineFrom) {
    if (SEEN_BUSY || !other) {
        return;
    }

    const thread = mineFrom === 'student' ? `${state.uid}-${other}` : `${other}-${state.uid}`;
    const unseen = db.chats.some((m) => m.thread === thread && m.from !== mineFrom && m.from !== 'note' && !m.seenAt);

    if (!unseen) {
        return;
    }

    SEEN_BUSY = true;
    api('PUT', '/api/chats/seen', { id: other })
        .catch(() => {})
        .then(() => {
            SEEN_BUSY = false;
        });
}

const PUBLIC_VIEWS = [
    'home',
    'about',
    'helpline',
    'privacy',
    'login',
    'register',
    'forgot',
    'adminlogin'
];

function render() {
    ensureReports();

    let u = currentUser();

    let v = state.view;

    if (u && u.status === 'suspended') {
        setToken('');
        state.uid = null;
        state.hist = [];
        state.view = 'login';
        state.p = { lr: u.role === 'counselor' ? 'counselor' : 'user' };
        state.err = `Your account is suspended. Reason: ${u.suspendReason || 'Not given'}.`;
        u = null;
        v = 'login';
    }

    if (u) {
        const ok = MENU[u.role].some((m) => m[0] === v) || v === 'book';

        if (!ok) {
            v = homeOf(u.role);
            state.view = v;
        }
    } else if (PUBLIC_VIEWS.indexOf(v) < 0) {
        v = 'home';
        state.view = v;
    }

    if (v === 'book' && !findUser(state.p.cid)) {
        v = 'counselors';
        state.view = v;
    }

    if (pageKey(v, state.p) !== document.body.dataset.page) {
        leavePage(v);

        return;
    }

    const c = views[v]();
    const kept = state.err ? readForms() : [];

    document.body.className = u ? 'in' : '';
    document.getElementById('app').innerHTML = (u ? shell(c) : pubShell(c)) + modalHtml();
    restoreForms(kept);
    tagStatus();
}

function readForms() {
    const list = [];

    Array.prototype.forEach.call(document.querySelectorAll('#app form[data-form]'), (f) => {
        Array.prototype.forEach.call(f.elements, (e) => {
            if (!e.name || e.type === 'hidden' || e.type === 'submit' || e.type === 'button') {
                return;
            }

            list.push({
                form: f.dataset.form,
                name: e.name,
                value: e.value,
                checked: e.checked,
                choice: e.type === 'radio' || e.type === 'checkbox'
            });
        });
    });

    return list;
}

function restoreForms(list) {
    list.forEach((item) => {
        const f = document.querySelector(`#app form[data-form="${item.form}"]`);

        if (!f) {
            return;
        }

        Array.prototype.forEach.call(f.querySelectorAll(`[name="${item.name}"]`), (e) => {
            if (item.choice) {
                if (e.value === item.value && item.checked) {
                    e.checked = true;
                }
            } else {
                e.value = item.value;
            }
        });
    });
}

function tagStatus() {
    const OK =
        /^(confirmed|completed|free|active|accepted|approved|handled|resolved|verified|success|successful)$/;
    const BAD =
        /^(declined|cancelled|canceled|rejected|suspended|new|deleted|failed|blocked|crisis|alert|expired)$/;
    const PEND = /^(pending|pending approval|awaiting|awaiting reply|\d+ pending)$/;

    Array.prototype.forEach.call(document.querySelectorAll('#app .chip,#app .dl'), (e) => {
        const t = e.textContent.trim().toLowerCase();
        const k = OK.test(t)
            ? 'st-ok'
            : BAD.test(t)
              ? 'st-bad'
              : PEND.test(t)
                ? 'st-pending'
                : t === 'booked'
                  ? 'st-info'
                  : t === 'past'
                    ? 'st-mute'
                    : '';

        if (k) {
            e.classList.add(k);
        }
    });
}

function afterLogin() {
    const u = currentUser();

    state.modal = null;
    go(homeOf(u.role));
    toast(`Logged in as ${u.name || u.username}`);
}

function failed(e, inline) {
    if (e.verify) {
        state.view = 'register';
        state.p = { role: 'student', vstep: 2, vemail: e.email };
        state.err = e.message;
        render();

        return;
    }

    if (e.suspended || e.needLogin) {
        setToken('');
        state.uid = null;
        state.modal = null;
        state.hist = [];
        state.view = 'login';
        state.p = { lr: 'user' };
        state.err = e.message;
        render();

        return;
    }

    if (inline) {
        state.err = e.message;
        render();

        if (!document.querySelector('#app .err')) {
            toast(e.message, true);
        }
    } else {
        toast(e.message, true);
    }
}

/* ===================== Loading circle and green tick ===================== */
/* It shows only while the server is working. It never adds waiting time:
   the tick fades out on its own while the next screen is already usable. */

const BUSY_CARD_FORMS = {
    login: ['Checking your details', 'Welcome back', 'Taking you to your dashboard'],
    adminlogin: ['Checking your details', 'Welcome back', 'Taking you to your dashboard'],
    register: ['Creating your account', 'Account created', 'You are all set'],
    verify: ['Checking your code', 'Verified', 'You are all set'],
    forgot: ['Sending your code', 'Code sent', 'Check your email'],
    forgot2: ['Updating your password', 'Password updated', 'Please log in']
};

// How long the green tick or red cross stays on the login / sign up card
const TICK_TIME = 900;

const BUSY_SKIP = /\/api\/(chats|replies|notifications\/read|bookmarks|resend-code)/;

const BUSY_TEXT = [
    [/\/api\/moods/, 'Saving your mood', 'Mood saved'],
    [/\/api\/journal/, 'Saving', 'Saved'],
    [/\/api\/slots/, 'Saving slot', 'Done'],
    [/\/api\/appointments\/\d+\/accept/, 'Accepting', 'Accepted'],
    [/\/api\/appointments\/\d+\/decline/, 'Declining', 'Declined'],
    [/\/api\/appointments\/\d+\/cancel/, 'Cancelling', 'Cancelled'],
    [/\/api\/appointments\/\d+\/complete/, 'Saving', 'Completed'],
    [/\/api\/chats\/busy/, 'Saving', 'Busy set'],
    [/\/api\/chats\/unbusy/, 'Saving', 'Unbusy'],
    [/\/api\/appointments/, 'Booking your session', 'Request sent'],
    [/\/api\/password/, 'Updating password', 'Password updated'],
    [/\/api\/resources/, 'Saving', 'Done'],
    [/\/api\/settings/, 'Saving settings', 'Saved'],
    [/\/api\/counselors\/\d+\/approve/, 'Approving', 'Approved'],
    [/\/api\/counselors\/\d+$/, 'Removing counselor', 'Removed'],
    [/\/api\/counselor-account/, 'Deleting your account', 'Done'],
    [/\/api\/counselors\/\d+\/reject/, 'Rejecting', 'Rejected'],
    [/\/api\/users\/\d+\/suspend/, 'Updating account', 'Done'],
    [/\/api\/account/, 'Deleting your data', 'Done']
];

const TICK_SVG =
    '<svg class="mc-check" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';

const CROSS_SVG =
    '<svg class="mc-cross" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

let busyCard = null;

function orbHtml(title, sub) {
    return `<div class="mc-orb"><div class="mc-ring"></div>${TICK_SVG}${CROSS_SVG}</div>${title ? `<p class="mc-t">${escapeHtml(title)}</p>` : ''}${sub ? `<p class="mc-s">${escapeHtml(sub)}</p>` : ''}`;
}

function startCardBusy(form, words) {
    const card = form.closest('.lcard, .regc, .card');

    if (!card) {
        return;
    }

    // The circle sits in the exact middle of the screen; the card hides behind it
    const stage = document.createElement('div');

    stage.className = 'mc-stage';
    stage.setAttribute('role', 'status');
    stage.innerHTML = `<div class="mc-box">${orbHtml(words[0], 'Just a moment...')}</div>`;
    document.body.appendChild(stage);
    card.classList.add('mc-busy');
    busyCard = { card, stage, words, form: form.dataset.form };
}

function endCardBusy(b) {
    b.stage.remove();
    b.card.classList.remove('mc-busy');
}

function floatTick(rect, title, sub, small) {
    const el = document.createElement('div');

    el.className = `mc-float${small ? ' sm' : ''}`;
    el.innerHTML = `<div class="mc-box mc-ok">${orbHtml(title, sub)}</div>`;

    if (rect) {
        el.style.left = `${rect.left}px`;
        el.style.top = `${rect.top}px`;
        el.style.width = `${rect.width}px`;
        el.style.height = `${rect.height}px`;
    }

    document.body.appendChild(el);
    setTimeout(() => {
        el.classList.add('out');
    }, 650);
    setTimeout(() => {
        el.remove();
    }, 1100);
}

function busyStart(url) {
    if (busyCard) {
        busyCard.started = true;

        return { card: true };
    }

    if (BUSY_SKIP.test(url)) {
        return null;
    }

    const words = (BUSY_TEXT.find((x) => x[0].test(url)) || [null, 'Please wait', 'Done']).slice(1);
    const job = { words, veil: null };

    // Show the circle only if the server takes longer than a blink, so quick actions do not flash
    job.timer = setTimeout(() => {
        const v = document.createElement('div');

        v.className = 'mc-veil';
        v.setAttribute('role', 'status');
        v.innerHTML = `<div class="mc-box">${orbHtml(words[0], '')}</div>`;
        document.body.appendChild(v);
        job.veil = v;
    }, 300);

    return job;
}

function busyDone(job, ok, res) {
    if (!job) {
        return 0;
    }

    if (job.card) {
        const b = busyCard;

        busyCard = null;

        if (!b || !b.stage) {
            return 0;
        }

        const box = b.stage.querySelector('.mc-box');

        if (!ok) {
            // Red cross for a moment, then the form comes back with the error
            box.innerHTML = orbHtml('Not quite', res && res.message ? res.message : 'Please try again');
            box.classList.add('mc-bad');
            setTimeout(() => {
                endCardBusy(b);
            }, TICK_TIME);

            return TICK_TIME;
        }

        const words = res && res.verify ? ['', 'Code sent', 'Check your email for the 6-digit code'] : b.words;

        box.innerHTML = orbHtml(words[1], words[2]);
        box.classList.add('mc-ok');

        // If the next screen is on this same page, take the tick away once it opens.
        // If a new page is opening, the tick stays until that page shows.
        setTimeout(() => {
            if (!LEAVING) {
                endCardBusy(b);
            }
        }, TICK_TIME + 20);

        return TICK_TIME;
    }

    clearTimeout(job.timer);

    if (job.veil) {
        job.veil.remove();
    }

    if (ok) {
        floatTick(null, '', '', true);
    }

    return 0;
}

function apiAction(method, url, body, done) {
    const job = busyStart(url);

    api(method, url, body)
        .then((res) => {
            busyDone(job, true);

            if (done) {
                done(res);
            } else {
                render();
            }
        })
        .catch((e) => {
            busyDone(job, false);
            failed(e, false);
        });
}

function apiForm(method, url, body, done) {
    const job = busyStart(url);

    api(method, url, body)
        .then((res) => {
            const wait = busyDone(job, true, res);

            state.err = '';

            const next = () => {
                if (done) {
                    done(res);
                } else {
                    render();
                }
            };

            if (wait) {
                setTimeout(next, wait);
            } else {
                next();
            }
        })
        .catch((e) => {
            const wait = busyDone(job, false, e);

            if (wait) {
                setTimeout(() => {
                    failed(e, true);
                }, wait);
            } else {
                failed(e, true);
            }
        });
}

const actions = {};

actions.pweye = function (id, v, el) {
    const input = el && el.parentNode.querySelector('input');

    if (!input) {
        return;
    }

    const show = input.type === 'password';

    input.type = show ? 'text' : 'password';
    el.innerHTML = eyeSvg(show);
    el.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    el.setAttribute('aria-pressed', String(show));
    input.focus();

    const end = input.value.length;

    try {
        input.setSelectionRange(end, end);
    } catch (e) {}
};

/* ----- Soft tap sound on every button, can be turned off ----- */

const SOUND_KEY = 'mindcare_sound';
let AUDIO = null;

function soundOn() {
    try {
        return localStorage.getItem(SOUND_KEY) !== 'off';
    } catch (e) {
        return true;
    }
}

function soundLabel() {
    const on = soundOn();
    const path = on
        ? 'M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12'
        : 'M11 5L6 9H3v6h3l5 4V5zM22 9l-6 6M16 9l6 6';

    return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:8px"><path d="${path}"/></svg>Sound: ${on ? 'On' : 'Off'}`;
}

let LAST_TAP = 0;

function audioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;

    if (!Ctx) {
        return null;
    }

    AUDIO = AUDIO || new Ctx();

    return AUDIO;
}

function tapTone(ctx) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1250, t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.09);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
}

function playTap() {
    if (!soundOn()) {
        return;
    }

    try {
        const ctx = audioCtx();

        if (!ctx) {
            return;
        }

        LAST_TAP = Date.now();

        // Phones keep audio paused until a real tap; wait for it to wake, then play
        if (ctx.state !== 'running') {
            ctx.resume()
                .then(() => tapTone(ctx))
                .catch(() => {});

            return;
        }

        tapTone(ctx);
    } catch (e) {}
}

// Sound only on the main buttons, so it stays pleasant and never gets tiring:
// bottom bar and side menu, back buttons, Log in / Create account, and main actions
// (Book, Send, Save, Confirm). On the top bar only day/night and back.
// Never on crisis, help or report screens.
const SOUND_BUTTONS = [
    '.bi',
    '.nav',
    '.backl',
    '[data-act="tologin"]',
    '[data-act="toreg"]',
    '.sendbtn',
    '.mm-send',
    '[data-act="book"]',
    'form button[type="submit"]',
    '.mod .btn:not(.sec)'
].join(', ');
const QUIET_VIEWS = ['helpline', 'crisis', 'alerts', 'reports'];

// Moving between pages (bottom bar, side menu, back) always sounds, on every page
// plus the top bar's day/night switch and back button
const NAV_BUTTONS = '.bi, .nav, .backl, .backpro, [data-act="dark"]';

function wantsSound(el) {
    if (!el || el.disabled) {
        return false;
    }

    if (el.matches(NAV_BUTTONS)) {
        return true;
    }

    // Buttons inside a page that open another page (Set availability, quick action cards),
    // but not the top bar
    if (el.matches('[data-act="nav"], [data-act="back"]') && !el.closest('header, .topnav')) {
        return true;
    }

    if (QUIET_VIEWS.indexOf(state.view) > -1) {
        return false;
    }

    const form = el.closest('form');

    if (form && /report/i.test(form.dataset.form || '')) {
        return false;
    }

    return /report/i.test(el.dataset.act || '') ? false : el.matches(SOUND_BUTTONS);
}

// On phones a touch only counts as a real tap (allowed to start audio) when the
// finger lifts, so play on pointerup for touch and on pointerdown for a mouse.
function tapFrom(e) {
    const el = e.target && e.target.closest ? e.target.closest('button') : null;

    if (wantsSound(el)) {
        playTap();
    }
}

document.addEventListener(
    'pointerdown',
    (e) => {
        if (e.pointerType === 'mouse') {
            tapFrom(e);
        }
    },
    true
);
document.addEventListener(
    'pointerup',
    (e) => {
        if (e.pointerType !== 'mouse') {
            tapFrom(e);
        }
    },
    true
);
document.addEventListener(
    'click',
    (e) => {
        // Keyboard (Enter or Space) clicks have no pointer
        if (e.detail === 0) {
            tapFrom(e);
        }
    },
    true
);

// Wake the audio on the first real tap anywhere, so the next sound is not lost
['touchend', 'click', 'keydown'].forEach((type) => {
    document.addEventListener(
        type,
        () => {
            if (!soundOn()) {
                return;
            }

            try {
                const ctx = audioCtx();

                if (ctx && ctx.state !== 'running') {
                    ctx.resume().catch(() => {});
                }
            } catch (e) {}
        },
        { capture: true, passive: true }
    );
});

actions.sound = function () {
    try {
        localStorage.setItem(SOUND_KEY, soundOn() ? 'off' : 'on');
    } catch (e) {}

    if (soundOn()) {
        playTap();
    }

    document.querySelectorAll('.sndbtn').forEach((b) => {
        b.innerHTML = soundLabel();
        b.setAttribute(b.getAttribute('role') === 'menuitemcheckbox' ? 'aria-checked' : 'aria-pressed', String(soundOn()));
    });
};

actions.tobottom = function () {
    const m = document.querySelector('.msgs');

    if (m) {
        m.scrollTo({ top: m.scrollHeight, behavior: 'smooth' });
    }

    if (CHAT_SCROLL) {
        CHAT_SCROLL.unread = 0;
    }
};


actions.nav = function (id, v) {
    go(v);
};

actions.back = function () {
    const u = currentUser();

    if (!u) {
        return go('home');
    }

    const h = state.hist || [];
    let t = null;

    while (h.length) {
        const x = h.pop();

        if (x.v !== state.view && (MENU[u.role].some((m) => m[0] === x.v) || x.v === 'book')) {
            t = x;
            break;
        }
    }

    if (t) {
        state.view = t.v;
        state.p = t.p || {};
        state.err = '';
        state.msg = '';
        state.bell = false;
        state.umenu = false;
        state.drawer = false;
        render();
        window.scrollTo(0, 0);

        const ap = document.getElementById('app');

        if (ap) {
            ap.scrollTop = 0;
        }
    } else {
        go(MENU[u.role][0][0]);
    }
};

actions.logout = function () {
    const done = function () {
        setToken('');
        state.uid = null;
        state.hist = [];
        go('home');
        toast('Logged out');
    };

    api('POST', '/api/logout').then(done).catch(done);
};

actions.range = function (id, v) {
    state.p.range = v;
    render();
};

actions.exportcsv = function () {
    const rg = +(state.p.range || 30);
    const days = dayList(rg);
    const rows = [['date', 'mood_logs', 'sessions']];

    days.forEach((d) => {
        rows.push([
            d,
            db.moods.filter((m) => m.date === d).length,
            db.appts.filter((a) => a.date === d).length
        ]);
    });
    csvDownload(`mindcare-report-${rg}d.csv`, rows);
};

actions.dark = function () {
    state.dark = !state.dark;
    applyDark();
    render();
};

actions.bell = function () {
    state.bell = !state.bell;
    state.umenu = false;
    render();
};

actions.umenu = function () {
    state.umenu = !state.umenu;
    state.bell = false;
    render();
};

actions.sbtoggle = function () {
    state.sbhide = !state.sbhide;
    render();
};

actions.readall = function () {
    apiAction('PUT', '/api/notifications/read');
};

actions.tologin = function (id, v) {
    go('login', { lr: v });
};

actions.drawer = function () {
    state.drawer = !state.drawer;
    render();
};

actions.toreg = function (id, v) {
    go('register', { role: v === 'counselor' ? 'counselor' : 'student' });
};

actions.chatwith = function (id) {
    state.view = 'chat';
    state.p = { cid: id };
    state.err = '';
    render();
    window.scrollTo(0, 0);
};

actions.startchat = function (id) {
    state.p = { sid: id, tab: state.view === 'cchat' ? state.p.tab : '' };
    state.view = 'cchat';
    state.err = '';
    render();
    window.scrollTo(0, 0);
};

actions.accept = function (id) {
    apiAction('POST', `/api/appointments/${id}/accept`, undefined, () => {
        toast('Session confirmed');
        render();
    });
};

actions.decline = function (id) {
    apiAction('POST', `/api/appointments/${id}/decline`, undefined, () => {
        toast('Request declined');
        render();
    });
};

actions.complete = function (id) {
    state.modal = null;
    apiAction('POST', `/api/appointments/${id}/complete`, undefined, () => {
        toast('Marked complete');
        render();
    });
};

actions.readres = function (id) {
    state.view = 'resources';
    state.p = { rid: id };
    render();
    window.scrollTo(0, 0);
};

actions.closemodal = function () {
    state.modal = null;
    render();
};

actions.dodelete = function () {
    apiAction('DELETE', '/api/account', undefined, () => {
        setToken('');
        state.uid = null;
        state.modal = null;
        state.hist = [];
        go('home');
        toast('All your data was deleted');
    });
};

const forms = {};

function passwordCard() {
    return `<form class="card" data-form="pw">
                <h2>Change password</h2>
                ${field('Current password', 'cur', 'password', 'autocomplete="current-password" required')}
                ${field('New password', 'nw', 'password', 'minlength="6" autocomplete="new-password" required')}
                ${errorText('pw')}
                <button class="btn" type="submit" style="margin-top:12px">Update password</button>
            </form>`;
}

forms.pw = function (d) {
    apiForm('PUT', '/api/password', { current: d.cur, password: d.nw }, () => {
        toast('Password updated');
        render();
    });
};

forms.search = function (d) {
    go('resources', { q: (d.q || '').trim() });
};

forms.adminlogin = function (d) {
    apiForm(
        'POST',
        '/api/login',
        { username: d.username, password: d.password, role: 'admin' },
        () => {
            afterLogin();
        }
    );
};

forms.report = function (d) {
    const reason = (d.reason || '').trim();

    if (!reason) {
        toast('Please choose a reason', true);

        return;
    }

    apiAction(
        'POST',
        '/api/reports',
        { uid: Number(d.uid), reason, details: (d.details || '').trim() },
        (res) => {
            state.modal = null;
            toast(
                res.auto
                    ? 'Report sent. The account was suspended automatically.'
                    : 'Thanks for helping keep MindCare safe. Your report is under review.'
            );
            render();
        }
    );
};

forms.login = function (d) {
    const role = state.p.lr === 'counselor' ? 'counselor' : 'student';

    apiForm('POST', '/api/login', { username: d.username, password: d.password, role }, () => {
        afterLogin();
    });
};

forms.notes = function (d) {
    apiAction('PUT', `/api/appointments/${Number(d.id)}/notes`, { notes: d.notes }, () => {
        toast('Notes saved');
    });
};

document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');

    if (!t) {
        return;
    }

    const f = actions[t.dataset.act];

    if (!f) {
        return;
    }

    const run = function () {
        f(Number(t.dataset.id), t.dataset.v, t);
    };

    if (
        e.isTrusted &&
        t.matches(RIPPLE_TARGETS) &&
        ['nav', 'tologin', 'toreg', 'topic'].indexOf(t.dataset.act) > -1
    ) {
        setTimeout(run, 230);
    } else {
        run();
    }
});

// Close the account menu or the notifications panel when tapping anywhere outside them
document.addEventListener(
    'click',
    (e) => {
        if (!state.umenu && !state.bell) {
            return;
        }

        if (e.target.closest('.umenu, .pan, [data-act="umenu"], [data-act="bell"]')) {
            return;
        }

        state.umenu = false;
        state.bell = false;
        render();
    },
    true
);

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (state.umenu || state.bell)) {
        state.umenu = false;
        state.bell = false;
        render();
    }
});

const RIPPLE_TARGETS = '.btn,.topic,.pubtop .lnk,.pilllnk,.backl,.tabs3r button';

document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest(RIPPLE_TARGETS);

    if (!b) {
        return;
    }

    const r = b.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2.2;
    const x = document.createElement('span');

    x.className = 'rip';
    x.style.width = x.style.height = `${d}px`;
    b.appendChild(x);
    setTimeout(() => {
        if (x.parentNode) {
            x.parentNode.removeChild(x);
        }
    }, 650);
});
document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');

    if (!f) {
        return;
    }

    e.preventDefault();

    const h = forms[f.dataset.form];

    state.errForm = f.dataset.form;

    if (h) {
        const words = BUSY_CARD_FORMS[f.dataset.form];

        if (words && !busyCard) {
            busyCard = { pending: true };
        }

        h(Object.fromEntries(new FormData(f)), f);

        // A request started and the form is still on screen: show the circle inside the card
        if (words && busyCard && busyCard.pending) {
            const started = busyCard.started;

            busyCard = null;

            if (started && document.body.contains(f)) {
                startCardBusy(f, words);
            }
        }
    }
});
document.addEventListener('change', (e) => {
    if (e.target.hasAttribute && e.target.hasAttribute('data-filter')) {
        state.p.f = e.target.value;
        render();
    }
});

function updateTopnav() {
    const t = document.querySelector('.topnav');

    if (!t) {
        return;
    }

    const a = document.getElementById('app');
    const y = Math.max(window.scrollY || 0, a ? a.scrollTop : 0);

    t.classList.toggle('sc', y > 4);
}

document.addEventListener('scroll', updateTopnav, true);
(function () {
    const r0 = render;

    render = function () {
        saveChatScroll();
        r0.apply(null, arguments);
        updateTopnav();
        restoreChatScroll();
    };
})();

const PAGE_FILES = {
    home: 'Home_page.html',
    about: 'How_it_works.html',
    helpline: 'Get_help_now.html',
    privacy: 'Privacy.html',
    'login-user': 'User_login.html',
    'login-counselor': 'Counselor_login.html',
    'login-admin': 'Admin_login.html',
    register: 'Create_account.html',
    forgot: 'Forgot_password.html',
    dash: 'User_dashboard.html',
    mood: 'Mood_tracker.html',
    counselors: 'Counselors.html',
    book: 'Book_session.html',
    appts: 'My_appointments.html',
    aichat: 'Anonymous_chat.html',
    chat: 'Counselor_chat.html',
    resources: 'Resources.html',
    settings: 'Privacy_settings.html',
    profile: 'User_profile.html',
    cdash: 'Counselor_dashboard.html',
    requests: 'Requests_sessions.html',
    avail: 'Availability.html',
    cchat: 'User_chat.html',
    alerts: 'Crisis_alerts.html',
    cprofile: 'Counselor_profile.html',
    adash: 'Admin_dashboard.html',
    approvals: 'Counselor_approval.html',
    users: 'Users.html',
    adminres: 'Manage_resources.html',
    crisis: 'Crisis_monitor.html',
    reports: 'Reports.html',
    asettings: 'System_settings.html',
    aprofile: 'Admin_profile.html'
};

function pageKey(v, p) {
    if (v === 'adminlogin') {
        return 'login-admin';
    }

    if (v === 'login') {
        return `login-${(p && p.lr) || 'user'}`;
    }

    return v;
}

let LEAVING = false;

function keepToasts(list) {
    try {
        const q = JSON.parse(sessionStorage.getItem('mindcare_toasts') || '[]');

        sessionStorage.setItem('mindcare_toasts', JSON.stringify(q.concat(list)));
    } catch (e) {}
}

function leavePage(v) {
    LEAVING = true;

    const q = [];

    Array.prototype.forEach.call(document.querySelectorAll('#toasts .toast'), (t) => {
        q.push({ m: t.textContent, bad: t.classList.contains('bad') });
    });
    keepToasts(q);

    try {
        sessionStorage.setItem(
            'mindcare_move',
            JSON.stringify({ p: state.p, msg: state.msg, err: state.err })
        );
        sessionStorage.setItem('mindcare_hist', JSON.stringify(state.hist || []));
    } catch (e) {}

    showPageBusy();

    // Let a tap sound that just started finish before the page changes
    const wait = Math.max(0, 110 - (Date.now() - LAST_TAP));

    setTimeout(() => {
        location.href = PAGE_FILES[pageKey(v, state.p)];
    }, wait);
}

// Glass circle while the next page loads (no MindCare text). The green tick, if showing, stays instead.
function showPageBusy() {
    if (document.querySelector('.mc-float, .mc-ok, .mc-veil.page')) {
        return;
    }

    const v = document.createElement('div');

    v.className = 'mc-veil page';
    v.setAttribute('role', 'status');
    v.setAttribute('aria-label', 'Loading');
    v.innerHTML = '<div class="mc-box"><div class="mc-orb"><div class="mc-ring"></div></div></div>';
    document.body.appendChild(v);
}

// Coming back with the browser Back button can show the old page from memory: remove the circle
window.addEventListener('pageshow', () => {
    Array.prototype.forEach.call(document.querySelectorAll('.mc-veil.page'), (v) => {
        v.remove();
    });
});

function showDataError(message) {
    document.getElementById('app').innerHTML = `<div class="lcard card">
            
            <h2>Server not reachable</h2>
            
            <p class="muted">${escapeHtml(message)}</p>
            
            <p class="muted">Open a terminal in the MindCare folder and run <strong>node server.js</strong>, then open <strong>http://localhost:3001</strong>.</p>
        
        </div>`;
}

function startPage() {
    const cached = readCache();
    let shown = false;

    const early = cached
        ? setTimeout(() => {
              shown = true;
              db = cached.db;
              state.uid = cached.me;
              openPage();
          }, 250)
        : null;

    api('GET', '/api/data')
        .then(() => {
            clearTimeout(early);

            if (!shown) {
                openPage();

                return;
            }

            if (cached.me && !state.uid) {
                setToken('');
                go('home');

                return;
            }

            if (JSON.stringify(db) !== JSON.stringify(cached.db)) {
                softRender();
            }
        })
        .catch((e) => {
            clearTimeout(early);

            if (shown) {
                if (e.suspended || e.needLogin) {
                    failed(e, false);
                }

                return;
            }

            if (!e.suspended && !e.needLogin) {
                showDataError(e.message);

                return;
            }

            setToken('');
            api('GET', '/api/data')
                .then(() => {
                    openPage(e.message);
                })
                .catch((e2) => {
                    showDataError(e2.message);
                });
        });
}

let POLL = null;

function formChanged() {
    return Array.prototype.some.call(
        document.querySelectorAll('#app input, #app textarea, #app select'),
        (e) => {
            if (e.type === 'hidden' || e.type === 'submit' || e.type === 'button') {
                return false;
            }

            if (e.type === 'radio' || e.type === 'checkbox') {
                return e.checked !== e.defaultChecked;
            }

            if (e.tagName === 'SELECT') {
                return Array.prototype.some.call(
                    e.options,
                    (o) => o.selected !== o.defaultSelected
                );
            }

            return e.value !== e.defaultValue;
        }
    );
}

function desktopNotify(oldIds) {
    if (!window.desktop) {
        return;
    }

    db.notifs
        .filter((n) => !n.read && oldIds.indexOf(n.id) < 0)
        .forEach((n) => {
            window.desktop.notify('MindCare', n.text);
        });
}

let PRESSING = false;
let LATE_RENDER = false;

function softRender() {
    if (PRESSING) {
        LATE_RENDER = true;

        return;
    }

    if (!LEAVING && !formChanged()) {
        render();
    }
}

document.addEventListener(
    'pointerdown',
    () => {
        PRESSING = true;
    },
    true
);

['pointerup', 'pointercancel'].forEach((name) => {
    document.addEventListener(
        name,
        () => {
            PRESSING = false;

            if (LATE_RENDER) {
                LATE_RENDER = false;
                setTimeout(softRender, 300);
            }
        },
        true
    );
});

function refreshData() {
    if (LEAVING || !state.uid || state.modal || state.p.wait) {
        return;
    }

    const before = JSON.stringify(db);
    const oldIds = db.notifs.map((n) => n.id);

    api('GET', '/api/data')
        .then(() => {
            if (!state.uid) {
                setToken('');
                go('home');

                return;
            }

            desktopNotify(oldIds);

            if (JSON.stringify(db) !== before) {
                softRender();
            }
        })
        .catch((e) => {
            if (e.suspended || e.needLogin) {
                failed(e, false);
            }
        });
}

function startPolling() {
    if (POLL || !state.uid) {
        return;
    }

    const fast = state.view === 'chat' || state.view === 'cchat';

    POLL = setInterval(
        () => {
            if (!document.hidden) {
                refreshData();
            }
        },
        fast ? 4000 : 10000
    );
}

function openPage(notice) {
    state.dark = readDark();
    applyDark();
    state.view = document.body.dataset.view;
    state.p = {};

    try {
        const mv = JSON.parse(sessionStorage.getItem('mindcare_move') || 'null');

        sessionStorage.removeItem('mindcare_move');

        if (mv) {
            state.p = mv.p || {};
            state.msg = mv.msg || '';
            state.err = mv.err || '';
        }
    } catch (e) {}

    try {
        state.hist = JSON.parse(sessionStorage.getItem('mindcare_hist') || '[]');
    } catch (e) {
        state.hist = [];
    }

    if (document.body.dataset.lr && !state.p.lr) {
        state.p.lr = document.body.dataset.lr;
    }

    if (notice) {
        state.view = 'login';
        state.p = { lr: 'user' };
        state.err = notice;
    }

    render();
    startPolling();

    try {
        const q = JSON.parse(sessionStorage.getItem('mindcare_toasts') || '[]');

        sessionStorage.removeItem('mindcare_toasts');
        q.forEach((t) => {
            toast(t.m, t.bad);
        });
    } catch (e) {}
}

document.addEventListener('DOMContentLoaded', startPage);
