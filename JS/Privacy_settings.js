views.settings = function () {
    return `<h1>Privacy and settings</h1>
        <div class="stack">
            ${passwordCard()}
            <div class="card">
                <h2>Your data</h2>
                <p class="muted">See everything stored about you, or delete it all permanently.</p>
                <div class="row">
                    <button class="btn sec" data-act="viewdata">View my data</button>
                    <button class="btn danger" data-act="askdelete">Delete my data</button>
                </div>
            </div>
        </div>`;
};

actions.viewdata = function () {
    const u = currentUser();
    const mo = myMoods(u.id)
        .slice()
        .sort((a, b) => (a.date < b.date ? 1 : -1));
    const ap = db.appts.filter((a) => a.sid === u.id);
    const ms = db.chats.filter((m) => m.thread.split('-')[0] === String(u.id)).length;
    const jr = db.journal.filter((j) => j.uid === u.id).length;
    const ck = db.checks.filter((c) => c.uid === u.id).length;
    const bm = db.bookmarks
        .filter((b) => b.uid === u.id)
        .map((b) => {
            const r = db.resources.filter((x) => x.id === b.rid)[0];

            return r ? r.title : '';
        })
        .filter(Boolean);
    const h =
        `<div class="dv">
                <div class="dvh">Account</div>
                <div class="kv">
                    <span>Username</span>
                    <b>${escapeHtml(u.username)}</b>
                </div>` +
        `<div class="dvh">Mood logs <em>${mo.length}</em></div>${
            mo.length
                ? mo
                      .slice(0, 8)
                      .map(
                          (m) =>
                              `<div class="kv">
                                      <span>${escapeHtml(formatDate(m.date))}${m.note ? ` &middot; ${escapeHtml(m.note)}` : ''}</span>
                                      <b class="dvm">
                                          ${face(m.val, 18)}
                                          ${MOODS[m.val]}
                                      </b>
                                  </div>`
                      )
                      .join('') +
                  (mo.length > 8 ? `<p class="small">and ${mo.length - 8} more</p>` : '')
                : '<p class="small">None yet</p>'
        }
            <div class="dvh">Appointments <em>${ap.length}</em></div>${
                ap.length
                    ? ap
                          .map(
                              (a) =>
                                  `<div class="kv">
                                      <span>${findUser(a.cid) ? escapeHtml(findUser(a.cid).name) : 'Counselor'} &middot; ${escapeHtml(formatDate(a.date))}, ${escapeHtml(a.time)}</span>
                                      <span class="chip">${a.status}</span>
                                  </div>`
                          )
                          .join('')
                    : '<p class="small">None yet</p>'
            }
            <div class="dvh">Other</div>
            <div class="kv">
                <span>Chat messages</span>
                <b>${ms}</b>
            </div>
            <div class="kv">
                <span>Journal entries</span>
                <b>${jr}</b>
            </div>
            <div class="kv">
                <span>Self-check results</span>
                <b>${ck}</b>
            </div>
            <div class="kv">
                <span>Saved articles</span>
                <b>${bm.length}</b>
            </div>` +
        `<p class="small" style="margin-top:12px">Only you can see this. You can delete all of it from Delete my data.</p></div>`;

    state.modal = {
        title: 'Your data',
        body: h,
        actions: [{ label: 'Close', act: 'closemodal', cls: 'sec' }]
    };
    render();
};

actions.askdelete = function () {
    state.modal = {
        title: 'Delete all your data?',
        body: `<p>This permanently removes your account, mood logs, appointments and chats. It cannot be undone.</p>`,
        actions: [
            { label: 'Yes, delete everything', act: 'dodelete', cls: 'warn' },
            { label: 'Keep my data', act: 'closemodal', cls: 'sec' }
        ]
    };
    render();
};
