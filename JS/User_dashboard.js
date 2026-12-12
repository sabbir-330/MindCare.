function weekStrip(uid) {
    const ds = dayList(7);
    const mm = myMoods(uid);

    return `<div class="wk">
            ${ds
                .map((d) => {
                    const m = mm.filter((x) => x.date === d).slice(-1)[0];
                    const p = d.split('-').map(Number);
                    const dt = new Date(p[0], p[1] - 1, p[2]);

                    return `<div class="wd${d === dateText(0) ? ' today' : ''}">
                    ${face(m ? m.val : 0, 38, !m)}
                    <b>${dt.toLocaleDateString('en-GB', { weekday: 'short' })}</b>
                    <small>${dt.getDate()}</small>
                </div>`;
                })
                .join('')}
        </div>`;
}

views.dash = function () {
    const u = currentUser();
    const m = myMoods(u.id);
    const days = dayList(7);
    const by = {};

    m.forEach((x) => {
        by[x.date] = x.val;
    });

    const vals = days.map((d) => by[d] || 0);

    const logged = vals.filter(Boolean);
    const avg = logged.length
        ? (logged.reduce((a, b) => a + b, 0) / logged.length).toFixed(1)
        : '--';
    const ups = db.appts
        .filter((a) => a.sid === u.id && (a.status === 'confirmed' || a.status === 'pending'))
        .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
    const ap = ups[0];
    const w = m.slice(-7);
    const cnt = function (f) {
        return w.filter(f).length;
    };

    const parts = [
        { l: 'Good or great', n: cnt((x) => x.val >= 4), c: '#285ABA' },
        { l: 'Okay', n: cnt((x) => x.val === 3), c: '#C2DAFA' },
        { l: 'Low or very low', n: cnt((x) => x.val <= 2), c: '#E24B4A' }
    ];
    const unread = db.notifs.filter((n) => n.uid === u.id && !n.read).length;

    return (
        `<h1>Hello, ${escapeHtml(u.username)}</h1>
            <div class="kpis k3">
                ${kpi('Mood logs this week', logged.length, `Average mood ${avg} of 5`, 'mood', true)}
                ${kpi('Upcoming sessions', ups.length, ap ? `Next: ${formatDate(ap.date)}` : 'None booked', 'appts')}
                ${kpi('Day streak', streak(u.id), 'Log today to keep it', 'mood')}
            </div>` +
        `<div class="sect">Quick actions</div>
            <div class="tiles">
                ${tile('mood', 'Log mood', 'Daily check-in', 'mood')}
                ${tile('users', 'Counselors', 'Find and book', 'counselors')}
                ${tile('chat', 'MindMate AI', 'Talk to your AI friend', 'aichat')}
                ${tile('cal', 'Appointments', 'Manage sessions', 'appts')}
                ${tile('book', 'Resources', 'Guides and tips', 'resources')}
            </div>` +
        `<div class="dgrid">
                <div class="r3">
                    <div class="card cw">
                        <div class="ch">
                            <h2>Your week</h2>
                            <span class="chip gray">Last 7 days</span>
                        </div>
                        ${weekStrip(u.id)}
                        <p class="muted" style="margin:16px 0 0">You checked in on ${logged.length} of the last 7 days. ${logged.length >= 5 ? 'Great consistency.' : 'One tap a day is enough.'}</p>
                    </div>` +
        `<div class="card remind">
                <h2>Reminders</h2>${
                    ap
                        ? `<div class="rt">Session with ${escapeHtml(findUser(ap.cid).name)}</div>
            <p class="muted" style="margin:6px 0 14px">${formatDate(ap.date)} &middot; ${ap.time} &middot; ${ap.status}</p>
            <button class="btn" data-act="chatwith" data-id="${ap.cid}">Open chat</button>`
                        : `<div class="rt">No session yet</div>
            <p class="muted" style="margin:6px 0 14px">Talking to someone can help.</p>
            <button class="btn" data-act="nav" data-v="counselors">Book a counselor</button>`
                }
            </div>` +
        `<div class="card cres">
                <div class="ch">
                    <h2>Resources</h2>
                    <button class="btn sec sm" data-act="nav" data-v="resources">View all</button>
                </div>${db.resources
                    .slice(0, 4)
                    .map(
                        (r) =>
                            `<button class="rrow" data-act="readres" data-id="${r.id}">
                            <span class="ri">
                                ${icon('book', '#285ABA')}
                            </span>
                            <span><b>${escapeHtml(r.title)}</b><small>${escapeHtml(r.cat)}</small></span>
                        </button>`
                    )
                    .join('')}
            </div></div>` +
        `<div class="r2" style="grid-template-columns:1fr">
                <div class="card cfeel">
                    <h2>How are you feeling today?</h2>
                    <p class="muted" style="margin:0 0 12px">One tap is enough. Your log is private.</p>
                    <div class="row">
                        ${[5, 4, 3, 2, 1]
                            .map(
                                (
                                    v
                                ) => `<button class="btn sec moodq" data-act="quick" data-v="${v}">
                ${face(v, 28)}
                ${MOODS[v]}
            </button>`
                            )
                            .join('')}
                    </div>${lowTrend(u.id) ? `<div class="banner pur" style="margin-top:18px">Your mood has been low for a few days. Talking to a counselor can help. <button class="lnk" style="padding:0;text-decoration:underline;font-weight:600" data-act="nav" data-v="counselors">Book a session</button></div>` : ''}
                </div>
            </div></div>` +
        `<div class="banner org" style="margin-top:16px">In an emergency call 999. <button class="lnk" style="padding:0;text-decoration:underline" data-act="nav" data-v="helpline">View helplines</button></div>`
    );
};

actions.quick = function (id, v) {
    apiAction('POST', '/api/moods', { val: Number(v), note: '' }, () => {
        toast(`Mood saved: ${MOODS[v]}`);

        if (Number(v) === 1) {
            state.p.support = true;
        }

        render();
    });
};
