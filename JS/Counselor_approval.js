// Earlier deleted accounts that used the same email
function deletionNote(c) {
    const em = String(c.email || '').toLowerCase();
    const past = (db.history || []).filter((h) => em && h.email === em);

    if (!past.length) {
        return '';
    }

    const byAdmin = past.filter((h) => h.by === 'admin').length;
    const bySelf = past.length - byAdmin;
    const who = [byAdmin ? `${byAdmin} by admin` : '', bySelf ? `${bySelf} by themselves` : '']
        .filter(Boolean)
        .join(', ');

    return `<div class="banner red hist">This email had a counselor account before. Deleted ${past.length} time${past.length === 1 ? '' : 's'} (${who}).${past.length >= 1 && c.status === 'pending' ? ' This is their last chance: if you reject, this email cannot apply again.' : ''}</div>`;
}

function counselorDetail(c) {
    const ap = db.appts.filter((a) => a.cid === c.id).length;
    const fs = freeSlots(c.id).length;

    return (
        deletionNote(c) +
        `<div class="cvh">
                <span class="ccav">
                    ${escapeHtml((c.name || 'C').slice(0, 2).toUpperCase())}
                </span>
                <div>
                    <h3 style="margin:0 0 4px">${escapeHtml(c.name)}</h3>
                    <div class="chips"><span class="chip">${c.status}</span><span class="chip gray">${escapeHtml(c.spec)}</span></div>
                </div>
            </div>` +
        `<div class="kv">
                <span>Username</span>
                <b>${escapeHtml(c.username)}</b>
            </div>
            <div class="kv">
                <span>Email</span>
                <b>${escapeHtml(c.email || 'Not given')}</b>
            </div>
            <div class="kv">
                <span>Specialty</span>
                <b>${escapeHtml(c.spec)}</b>
            </div>
            <div class="kv">
                <span>Qualification</span>
                <b>${escapeHtml(c.qual || 'Not given')}</b>
            </div>
            <div class="kv">
                <span>Experience</span>
                <b>${c.exp === undefined || c.exp === '' ? 'Not given' : escapeHtml(c.exp) + (+c.exp === 1 ? ' year' : ' years')}</b>
            </div>
            <div class="kv">
                <span>Account ID</span>
                <b>#${c.id}</b>
            </div>${
                c.status === 'active'
                    ? `<div class="kv">
                        <span>Sessions</span>
                        <b>${ap}</b>
                    </div>
                    <div class="kv">
                        <span>Free slots</span>
                        <b>${fs}</b>
                    </div>`
                    : ''
            }
            <p class="small" style="margin:12px 0 4px;font-weight:700">Short bio</p>
            <p class="muted" style="margin:0">${escapeHtml(c.bio || 'No bio yet.')}</p>${
                c.status === 'pending'
                    ? `<p class="small" style="margin:16px 0 0;font-weight:700">Verification</p>
                    <label class="vchk"><input type="checkbox" id="vq1"> Degree and qualification checked</label>
                    <label class="vchk"><input type="checkbox" id="vq2"> Identity and email checked</label>
                    <div class="row" style="margin-top:16px">
                        <button class="btn ok" data-act="approve" data-id="${c.id}">Approve</button>
                        <button class="btn danger" data-act="reject" data-id="${c.id}">Reject</button>
                    </div>`
                    : ''
            }`
    );
}

views.approvals = function () {
    const l = db.users.filter((u) => u.role === 'counselor');
    const order = { pending: 0, active: 1, suspended: 2, rejected: 3 };

    l.sort(
        (a, b) =>
            (a.status in order ? order[a.status] : 9) - (b.status in order ? order[b.status] : 9)
    );

    const pend = l.filter((c) => c.status === 'pending').length;

    return `<h1>Counselor approval</h1>
        <div class="card">
            <div class="row between" style="margin-bottom:6px">
                <h2 style="margin:0">Applications</h2>
                <span class="chip ${pend ? 'amb' : ''}">${pend} pending</span>
            </div>
            <p class="muted" style="margin:0 0 8px">Click a counselor to see the full profile, then approve or reject.</p>${l
                .map(
                    (c) =>
                        `<div class="apr" data-act="cview" data-id="${c.id}" role="button" tabindex="0">
                        <span class="ccav">
                            ${escapeHtml(
                                (c.name || 'C')
                                    .replace(/^Dr\.?\s*/, '')
                                    .slice(0, 2)
                                    .toUpperCase()
                            )}
                        </span>
                        <div class="g"><div class="aline"><b>${escapeHtml(c.name)}</b><span class="chip">${c.status}</span></div>
                            <div class="muted">${escapeHtml(c.spec)}${qualificationLine(c) ? ` | ${qualificationLine(c)}` : ''}</div>${
                                (db.history || []).some((h) => h.email === String(c.email || '').toLowerCase())
                                    ? '<div class="small histtag">Had a deleted account before</div>'
                                    : ''
                            }${
                                c.status === 'suspended'
                                    ? `<div class="small histtag">Suspended${c.suspendedUntil ? ` until ${escapeHtml(c.suspendedUntil)}` : ''}: ${escapeHtml(c.suspendReason || '')}</div>`
                                    : ''
                            }
                        </div>
                        <div class="aprbtns">
                            <button class="btn sm ${c.status === 'pending' ? '' : 'sec'}" data-act="cview" data-id="${c.id}">
                                ${c.status === 'pending' ? 'Review' : 'View details'}
                            </button>${
                                c.status === 'suspended'
                                    ? `<button class="btn sm" data-act="unsuspendc" data-id="${c.id}">Unsuspend</button>`
                                    : ''
                            }${
                                c.status === 'pending'
                                    ? ''
                                    : `<button class="btn sm danger" data-act="askremovec" data-id="${c.id}">Remove</button>`
                            }
                        </div>
                    </div>`
                )
                .join('')}
        </div>`;
};

actions.approve = function (id) {
    const a = document.getElementById('vq1');
    const b = document.getElementById('vq2');

    if (a && b && !(a.checked && b.checked)) {
        toast('Please tick both verification checks first', true);

        return;
    }

    const c = findUser(id);

    apiAction('POST', `/api/counselors/${id}/approve`, undefined, () => {
        state.modal = null;
        toast(`${c.name} approved`);
        render();
    });
};

actions.reject = function (id) {
    const c = findUser(id);

    apiAction('POST', `/api/counselors/${id}/reject`, undefined, () => {
        state.modal = null;
        toast(`${c.name} rejected`, true);
        render();
    });
};

actions.cview = function (id) {
    const c = findUser(id);

    if (!c) {
        return;
    }

    state.modal = {
        title: 'Counselor profile',
        body: counselorDetail(c),
        actions: [{ label: 'Close', act: 'closemodal', cls: 'sec' }]
    };
    render();
};

actions.askremovec = function (id) {
    const c = findUser(id);

    if (!c) {
        return;
    }

    state.modal = {
        title: `Remove ${c.name || c.username}?`,
        body: `<p>This permanently removes the counselor account. Their free slots are deleted, open bookings are cancelled and those users get a notice. Their chats are deleted too. It cannot be undone.</p>`,
        actions: [
            { label: 'Yes, remove', act: 'doremovec', cls: 'warn', id: c.id },
            { label: 'Cancel', act: 'closemodal', cls: 'sec' }
        ]
    };
    render();
};

actions.doremovec = function (id) {
    apiAction('DELETE', `/api/counselors/${id}`, undefined, () => {
        state.modal = null;
        render();
        toast('Counselor removed');
    });
};

actions.unsuspendc = function (id) {
    const c = findUser(id);

    apiAction('POST', `/api/users/${id}/suspend`, undefined, () => {
        toast(`${c ? c.name || c.username : 'Counselor'} is active again`);
        render();
    });
};
