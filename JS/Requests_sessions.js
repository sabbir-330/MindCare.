views.requests = function () {
    const u = currentUser();
    const ap = db.appts.filter((a) => a.cid === u.id);
    const t0 = dateText(0);

    function mins(t) {
        const m = /(\d+):(\d+)\s*(AM|PM)/i.exec(t || '');

        if (!m) {
            return 0;
        }

        return ((Number(m[1]) % 12) + (/pm/i.test(m[3]) ? 12 : 0)) * 60 + Number(m[2]);
    }

    function srt(a, b) {
        return a.date === b.date ? mins(a.time) - mins(b.time) : a.date < b.date ? -1 : 1;
    }

    const pend = ap.filter((a) => a.status === 'pending').sort(srt);
    const conf = ap.filter((a) => a.status === 'confirmed' && a.date >= t0).sort(srt);
    const past = ap
        .filter(
            (a) =>
                a.status === 'completed' ||
                a.status === 'cancelled' ||
                a.status === 'declined' ||
                a.status === 'rejected' ||
                (a.status === 'confirmed' && a.date < t0)
        )
        .sort(srt)
        .reverse();
    const nx = conf[0];
    const later = conf.slice(1);
    let h = '';
    const who = function (a) {
        return findUser(a.sid) ? escapeHtml(findUser(a.sid).username) : 'deleted user';
    };

    h += `<div class="kpis k3" style="margin-bottom:16px">
            ${kpi('Pending replies', pend.length, pend.length ? 'Needs your reply' : 'All caught up', null, true)}
            ${kpi('Upcoming sessions', conf.length, nx ? `Next: ${formatDate(nx.date)}, ${nx.time}` : 'None yet', null)}
            ${kpi('Completed sessions', ap.filter((a) => a.status === 'completed').length, 'All time', null)}
        </div>`;
    h += '<div class="tf-top">';

    if (nx) {
        h += `<div class="tf-up">
                <div class="k">UP NEXT &middot; ${nx.date === t0 ? 'TODAY' : escapeHtml(formatDate(nx.date)).toUpperCase()} ${escapeHtml(nx.time)}</div>
                <div class="nm">${who(nx)}</div>
                <div class="tp">${nx.topic ? escapeHtml(nx.topic) : 'No topic given'}</div>
                <div class="row">
                    <button class="btn sm" data-act="startchat" data-id="${nx.sid}">
                        ${buttonIcon('chat')}Open chat
                    </button>
                    <button class="btn sec sm" data-act="complete" data-id="${nx.id}">
                        ${buttonIcon('check')}Mark complete
                    </button>
                </div>
                <details class="nt">
                    <summary>Private notes</summary>
                    <form data-form="notes" class="stack" style="gap:8px;margin-top:8px">
                        <input type="hidden" name="id" value="${nx.id}">
                        <textarea class="in" name="notes" aria-label="Private session notes">${escapeHtml(nx.notes)}</textarea>
                        <button class="btn sec sm" type="submit" style="align-self:flex-start">Save notes</button>
                    </form>
                </details>
            </div>`;
    } else {
        h +=
            `<div class="tf-none"><b style="font-size:16px;color:#102850">No confirmed session coming up</b>
                    <p class="muted" style="margin:6px 0 12px">Accepted requests will show here as your next session.</p>
                    <button class="btn sec sm" data-act="nav" data-v="avail">Set availability</button>
                </div>`;
    }

    h += '</div>';
    h += `<div class="card" style="margin-bottom:16px">
            <div class="row between" style="margin-bottom:6px">
                <h2 style="margin:0">Needs your reply</h2>
                <span class="chip ${pend.length ? 'amb' : ''}">${pend.length} pending</span>
            </div>${pend.length ? pend.map((a) => `<div class="tf-ri">
            <span class="av2">
                ${who(a).slice(0, 2).toUpperCase()}
            </span>
            <div class="g"><b>${who(a)}</b><span class="muted">${escapeHtml(formatDate(a.date))}, ${escapeHtml(a.time)}${a.topic ? ` &middot; ${escapeHtml(a.topic)}` : ''}</span></div>
            <div class="row">
                <button class="btn ok sm" data-act="accept" data-id="${a.id}">
                    ${buttonIcon('check')}Accept
                </button>
                <button class="btn danger sm" data-act="decline" data-id="${a.id}">Decline</button>
            </div>
        </div>`).join('') : `<p class="muted">All caught up. No requests waiting.</p>`}
        </div>`;

    if (later.length) {
        h += `<div class="card" style="margin-bottom:16px">
                <h2 style="margin:0 0 6px">Later sessions</h2>${later.map((a) => `<div class="tf-ri">
                <span class="av2">
                    ${who(a).slice(0, 2).toUpperCase()}
                </span>
                <div class="g"><b>${who(a)}</b><span class="muted">${escapeHtml(formatDate(a.date))}, ${escapeHtml(a.time)}${a.topic ? ` &middot; ${escapeHtml(a.topic)}` : ''}</span></div>
                <div class="row">
                    <button class="btn sec sm" data-act="startchat" data-id="${a.sid}">Chat</button>
                    <button class="btn sm" data-act="complete" data-id="${a.id}">Complete</button>
                </div>
            </div>`).join('')}
            </div>`;
    }

    if (past.length) {
        h += `<div class="card tf-h">
                <details>
                    <summary>History (${past.length})</summary>${past.map((a) => `<div class="tf-ri">
                <span class="av2">
                    ${who(a).slice(0, 2).toUpperCase()}
                </span>
                <div class="g"><b>${who(a)}</b><span class="muted">${escapeHtml(formatDate(a.date))}, ${escapeHtml(a.time)}${a.topic ? ` &middot; ${escapeHtml(a.topic)}` : ''}</span></div>
                <span class="chip gray">${a.status === 'confirmed' ? 'past' : a.status}</span>
            </div>`).join('')}
                </details>
            </div>`;
    }

    return `<h1>Requests and sessions</h1>${h}`;
};
