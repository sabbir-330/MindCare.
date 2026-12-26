function roleName(u) {
    return u ? (u.role === 'counselor' ? 'Counselor' : 'User') : '';
}

function personName(u, fallback) {
    return u ? u.name || u.username : fallback;
}

function reportCard(r) {
    const u = findUser(r.uid);
    const by = findUser(r.by);
    const fakes = by && by.fakeSuspends ? by.fakeSuspends : 0;
    const review =
        r.review === 'valid'
            ? '<span class="chip grn">Valid</span>'
            : r.review === 'fake'
              ? '<span class="chip red">Fake report</span>'
              : '';

    return `<div class="card rpt${r.status === 'open' ? ' open' : ''}">
            <div class="rpt-h">
                <div><b>${escapeHtml(personName(u, 'deleted account'))}</b> <span class="chip gray">${roleName(u)}</span> <span class="chip">${r.status === 'open' ? 'pending' : r.status}</span>${u && u.status === 'suspended' ? ' <span class="chip">suspended</span>' : ''} ${review}
                    <div class="small">Reported by ${escapeHtml(personName(by, 'deleted account'))}${by ? ` (${roleName(by)})` : ''} on ${formatTime(r.t)}</div>${
                        fakes
                            ? `<div class="small rfake">This sender was suspended ${fakes} time${fakes === 1 ? '' : 's'} before for fake reports.</div>`
                            : ''
                    }
                </div>
                <span class="rreason">${escapeHtml(r.reason)}</span>
            </div>${r.details ? `<p class="rdet">${escapeHtml(r.details)}</p>` : ''}
            <div class="rev">
                <span class="small">Evidence (last messages)</span>${r.evidence.length ? r.evidence.map((m) => `<div class="rmsg ${m.from === 'counselor' ? 'c' : 'u'}"><b>${m.from === 'counselor' ? 'Counselor' : 'User'}:</b> ${escapeHtml(m.text)}</div>`).join('') : '<p class="small">No messages.</p>'}
            </div>${
                !r.review && by
                    ? `<div class="rreview">
                    <span class="small">Step 1: Is this report true?</span>
                    <div class="row">
                        <button class="btn sm grnbtn" data-act="rvalid" data-id="${r.id}">Valid</button>
                        <button class="btn sm danger" data-act="rfake" data-id="${r.id}">Fake</button>
                    </div>
                </div>`
                    : ''
            }${
                r.status === 'open'
                    ? `<span class="small rstep">Step 2: Action on ${escapeHtml(personName(u, 'the account'))}</span><form data-form="rsuspend" class="ract"><input type="hidden" name="id" value="${r.id}"><select class="in" name="dur" aria-label="Suspend for"><option value="7">Suspend 7 days</option><option value="30">Suspend 30 days</option><option value="0">Suspend permanently</option></select>
                    <input class="in" name="why" aria-label="Reason" placeholder="Reason shown to the account" value="${escapeHtml(r.reason)}" required><button class="btn danger sm" type="submit">Suspend</button><button class="btn sec sm" type="button" data-act="rwarn" data-id="${r.id}">Warn</button><button class="btn sec sm" type="button" data-act="rdismiss" data-id="${r.id}">Dismiss</button>
                </form>`
                    : r.action
                      ? `<p class="small" style="margin-top:8px">Action: ${escapeHtml(r.action)}</p>`
                      : ''
            }
        </div>`;
}

actions.rvalid = function (id) {
    apiAction('POST', `/api/reports/${id}/valid`, undefined, () => {
        toast('Marked valid. The sender was thanked.');
        render();
    });
};

actions.rfake = function (id) {
    const r = db.reports.filter((x) => x.id === id)[0];
    const by = r ? findUser(r.by) : null;
    const fakes = by && by.fakeSuspends ? by.fakeSuspends : 0;

    state.modal = {
        title: 'Fake report',
        body: `<p>The report was sent by <b>${escapeHtml(personName(by, 'a deleted account'))}</b>${by ? ` (${roleName(by)})` : ''}. What should happen to this account?</p>
            <p class="small">${fakes ? `Suspended ${fakes} time${fakes === 1 ? '' : 's'} before for fake reports.` : 'No earlier fake reports.'}</p>`,
        actions: [
            { label: 'Suspend 7 days', act: 'rfakesus', cls: 'warn', id },
            { label: 'Delete account', act: 'rfakedel', cls: 'danger', id },
            { label: 'Cancel', act: 'closemodal', cls: 'sec' }
        ]
    };
    render();
};

actions.rfakesus = function (id) {
    apiAction('POST', `/api/reports/${id}/fake`, { act: 'suspend' }, () => {
        state.modal = null;
        toast('Sender suspended for 7 days');
        render();
    });
};

actions.rfakedel = function (id) {
    apiAction('POST', `/api/reports/${id}/fake`, { act: 'delete' }, () => {
        state.modal = null;
        toast('Sender account deleted');
        render();
    });
};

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

        return `<h1>Users</h1>${tabs}${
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
