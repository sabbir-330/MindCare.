views.adash = function () {
    const st = db.users.filter((u) => u.role === 'student' && u.status === 'active').length;
    const co = activeCounselors().length;
    const pe = db.users.filter((u) => u.role === 'counselor' && u.status === 'pending').length;
    const ap = db.appts.filter((a) => a.status === 'pending' || a.status === 'confirmed').length;
    const alAll = db.alerts.slice().sort((a, b) => b.t - a.t);
    const al = alAll.filter((a) => a.status === 'new').length;
    const days = dayList(7);
    const vals = days.map((d) => db.moods.filter((m) => m.date === d).length);
    const parts = [
        {
            l: 'Confirmed',
            n: db.appts.filter((a) => a.status === 'confirmed').length,
            c: '#22C55E'
        },
        { l: 'Pending', n: db.appts.filter((a) => a.status === 'pending').length, c: '#E0A100' },
        {
            l: 'Completed',
            n: db.appts.filter((a) => a.status === 'completed').length,
            c: '#15803D'
        },
        {
            l: 'Cancelled or declined',
            n: db.appts.filter((a) => a.status === 'cancelled' || a.status === 'declined').length,
            c: '#E24B4A'
        }
    ];

    return (
        `<h1>Admin dashboard</h1>
            <div class="kpis">
                ${kpi('Active users', st, 'Anonymous accounts', 'users', true)}
                ${kpi('Active counselors', co, 'Verified', 'approvals')}
                ${kpi('Pending approvals', pe, pe ? 'Needs review' : 'All clear', 'approvals')}
                ${kpi('Open crisis alerts', al, al ? 'Needs attention' : 'All clear', 'crisis')}
            </div>` +
        `<div class="sect">Your tools</div>
            <div class="tiles">
                ${tile('shield', 'Approvals', 'Verify counselors', 'approvals', pe || '')}
                ${tile('users', 'Users', 'Manage accounts', 'users')}
                ${tile('book', 'Resources', 'Edit library', 'adminres')}
                ${tile('alert', 'Crisis monitor', 'Alerts, no chat text', 'crisis', al || '')}
                ${tile('chart', 'Reports', 'Anonymous stats', 'reports')}
            </div>` +
        `<div class="r3">
                <div class="card">
                    <div class="ch">
                        <h2>Mood logs per day</h2>
                        <span class="chip gray">Last 7 days</span>
                    </div>${cols(days.map((d, i) => ({ l: formatDate(d).split(' ')[0], n: vals[i] })))}
                </div>
                <div class="card">
                    <h2>Appointments</h2>
                    ${horizontalBars(parts.map((p) => ({ l: p.l, n: p.n, c: p.c })))}
                </div>
                <div class="card">
                    <div class="ch">
                        <h2>Recent alerts</h2>
                        <button class="btn sec sm" data-act="nav" data-v="crisis">View all</button>
                    </div>${
            alAll.length
                ? alAll
                      .slice(0, 4)
                      .map(
                          (a) =>
                              `<div class="li">
                                      <span><strong>${escapeHtml(findUser(a.uid) ? findUser(a.uid).username : 'deleted user')}</strong><br>
                                          <span class="small">${formatTime(a.t)}</span></span>
                                      <span class="chip ${a.status === 'new' ? 'red' : 'gray'}">${a.status}</span>
                                  </div>`
                      )
                      .join('')
                : '<p class="muted">No alerts.</p>'
        }
                </div>
            </div>`
    );
};
