views.cdash = function () {
    const u = currentUser();
    const ap = db.appts.filter((a) => a.cid === u.id);
    const pend = ap.filter((a) => a.status === 'pending');
    const conf = ap
        .filter((a) => a.status === 'confirmed')
        .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
    const done = ap.filter((a) => a.status === 'completed').length;
    const al = db.alerts.filter((a) => a.cid === u.id && a.status === 'new').length;
    const nx = conf[0];

    return (
        `<h1>Counselor dashboard</h1>${al ? `<div class="banner red" role="alert"><strong>${al} new crisis alert${al > 1 ? 's' : ''}.</strong> <button class="lnk" style="padding:0;text-decoration:underline" data-act="nav" data-v="alerts">Review now</button></div>` : ''}
            <div class="kpis">
                ${kpi('Pending requests', pend.length, 'Awaiting your reply', 'requests', true)}
                ${kpi('Confirmed sessions', conf.length, nx ? `Next: ${formatDate(nx.date)}` : 'None yet', 'requests')}
                ${kpi('Completed sessions', done, 'All time', 'requests')}
                ${kpi('New crisis alerts', al, al ? 'Needs attention' : 'All clear', 'alerts')}
            </div>` +
        `<div class="r3">
                <div class="card">
                    <div class="ch">
                        <h2>Pending requests</h2>
                        <button class="btn sec sm" data-act="nav" data-v="requests">Open board</button>
                    </div>${
            pend.length
                ? pend
                      .slice(0, 4)
                      .map(
                          (a) =>
                              `<div class="li preq">
                                      <span><strong>${formatDate(a.date)}, ${a.time}</strong><br><span class="muted">${escapeHtml(findUser(a.sid).username)}${a.topic ? ` &middot; ${escapeHtml(a.topic)}` : ''}</span></span>
                                      <span class="row">
                                          <button class="btn ok sm" data-act="accept" data-id="${a.id}">
                                              ${buttonIcon('check')}Accept
                                          </button>
                                          <button class="btn danger sm" data-act="decline" data-id="${a.id}">Decline</button>
                                      </span>
                                  </div>`
                      )
                      .join('')
                : '<p class="muted">No pending requests.</p>'
        }
                </div>` +
        `<div class="card remind">
                <h2>Reminders</h2>${nx ? `<div class="rt">Session with ${escapeHtml(findUser(nx.sid).username)}</div>
            <p class="muted" style="margin:6px 0 14px">${formatDate(nx.date)} &middot; ${nx.time}</p>
            <button class="btn" data-act="startchat" data-id="${nx.sid}">Open chat</button>` : `<div class="rt">No upcoming session</div>
            <p class="muted" style="margin:6px 0 14px">Set your free slots so users can book.</p>
            <button class="btn" data-act="nav" data-v="avail">Set availability</button>`}
            </div>` +
        `<div class="card">
                <h2>Your tools</h2>${[
            ['requests', 'cal', 'Requests board'],
            ['avail', 'clock', 'Availability'],
            ['cchat', 'chat', 'User chat'],
            ['alerts', 'alert', 'Crisis alerts'],
            ['cprofile', 'users', 'Profile']
        ]
            .map(
                (t) =>
                    `<button class="rrow" data-act="nav" data-v="${t[0]}">
                            <span class="ri">
                                ${icon(t[1], '#285ABA')}
                            </span>
                            <span><b>${t[2]}</b></span>
                        </button>`
            )
            .join('')}
            </div></div>`
    );
};
