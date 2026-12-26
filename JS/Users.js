function reportCard(r) {
    const u = findUser(r.uid);
    const by = findUser(r.by);

    return `<div class="card rpt${r.status === 'open' ? ' open' : ''}">
            <div class="rpt-h">
                <div><b>${escapeHtml(u ? u.username : 'deleted user')}</b> <span class="chip">${r.status === 'open' ? 'pending' : r.status}</span>${u && u.status === 'suspended' ? ' <span class="chip">suspended</span>' : ''}
                    <div class="small">Reported by ${escapeHtml(by ? by.name : 'counselor')} on ${formatTime(r.t)}</div>
                </div>
                <span class="rreason">${escapeHtml(r.reason)}</span>
            </div>${r.details ? `<p class="rdet">${escapeHtml(r.details)}</p>` : ''}
            <div class="rev">
                <span class="small">Evidence (last messages)</span>${r.evidence.length ? r.evidence.map((m) => `<div class="rmsg ${m.from === 'counselor' ? 'c' : 'u'}"><b>${m.from === 'counselor' ? 'Counselor' : 'User'}:</b> ${escapeHtml(m.text)}</div>`).join('') : '<p class="small">No messages.</p>'}
            </div>${
                r.status === 'open'
                    ? `<form data-form="rsuspend" class="ract"><input type="hidden" name="id" value="${r.id}"><select class="in" name="dur" aria-label="Suspend for"><option value="7">Suspend 7 days</option><option value="30">Suspend 30 days</option><option value="0">Suspend permanently</option></select>
                    <input class="in" name="why" aria-label="Reason" placeholder="Reason shown to the user" value="${escapeHtml(r.reason)}" required><button class="btn danger sm" type="submit">Suspend</button><button class="btn sec sm" type="button" data-act="rwarn" data-id="${r.id}">Warn</button><button class="btn sec sm" type="button" data-act="rdismiss" data-id="${r.id}">Dismiss</button>
                </form>`
                    : r.action
                      ? `<p class="small" style="margin-top:8px">Action: ${escapeHtml(r.action)}</p>`
                      : ''
            }
        </div>`;
}

views.users = function () {
    const l = db.users.filter((u) => u.role === 'student');
    const t = state.p.utab || 'accounts';
    const open = db.reports.filter((r) => r.status === 'open');
    const tabs = `<div class="tabs3">
            <button data-act="utab" data-v="accounts" class="${t === 'accounts' ? 'on' : ''}">Accounts</button>
            <button data-act="utab" data-v="reports" class="${t === 'reports' ? 'on' : ''}">Reports${open.length ? ` <span class="rbadge">${open.length}</span>` : ''}</button>
        </div>`;

    if (t === 'reports') {
        const all = db.reports
            .slice()
            .sort(
                (a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.t - a.t
            );

        return `<h1>Users</h1>${tabs}
            <div class="card">
                <p class="small">You see only the messages attached to a report, never the full chat. 3 open reports from at least 2 counselors in 30 days suspend the account automatically.</p>
            </div>${
                all.length
                    ? all.map(reportCard).join('')
                    : `<div class="card">
                <p class="muted">No reports yet.</p>
            </div>`
            }`;
    }

    return `<h1>Users</h1>${tabs}
        <div class="card">
            <p class="small">Anonymous usernames only. No chat or mood content is shown here.</p>${
                l.length
                    ? `<div class="ulist">${l
                          .map((c) => {
                              const n = db.reports.filter(
                                  (r) => r.uid === c.id && r.status === 'open'
                              ).length;

                              return `<div class="li uli">
                              <div class="uline"><strong class="uname">${escapeHtml(c.username)}</strong><span class="ust"><span class="chip">${c.status}</span>${
                                  n
                                      ? ` <span class="rbadge">
                              ${n} report${n > 1 ? 's' : ''}
                          </span>`
                                      : ''
                              }</span><button class="btn ${c.status === 'active' ? 'danger' : 'sec'} sm" data-act="suspend" data-id="${c.id}">
                                  ${c.status === 'active' ? 'Suspend' : 'Reactivate'}
                              </button></div>${
                                  c.status === 'suspended'
                                      ? `<span class="small">${escapeHtml(c.suspendReason || 'Suspended by admin')}${c.suspendedUntil ? `, until ${formatDate(c.suspendedUntil)}` : ''}</span>`
                                      : ''
                              }
                          </div>`;
                          })
                          .join('')}</div>`
                    : '<p class="muted">No users.</p>'
            }
        </div>`;
};

actions.suspend = function (id) {
    apiAction('POST', `/api/users/${id}/suspend`);
};

actions.utab = function (id, v) {
    state.p.utab = v;
    render();
};

actions.rwarn = function (id) {
    apiAction('POST', `/api/reports/${id}/warn`, undefined, () => {
        toast('Warning sent');
        render();
    });
};

actions.rdismiss = function (id) {
    apiAction('POST', `/api/reports/${id}/dismiss`, undefined, () => {
        toast('Report dismissed');
        render();
    });
};

forms.rsuspend = function (d) {
    const why = (d.why || '').trim();

    if (!why) {
        toast('Please write a reason', true);

        return;
    }

    const r = db.reports.filter((x) => x.id === Number(d.id))[0];
    const u = findUser(r.uid);

    apiAction('POST', `/api/reports/${Number(d.id)}/suspend`, { dur: Number(d.dur), why }, () => {
        toast(`${u.username} suspended`);
        render();
    });
};
