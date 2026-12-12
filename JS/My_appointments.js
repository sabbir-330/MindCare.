function appointmentCard(a, role) {
    const who =
        role === 'counselor'
            ? escapeHtml(findUser(a.sid).username)
            : escapeHtml(findUser(a.cid).name);
    let act = '';

    if (role === 'counselor') {
        if (a.status === 'pending') {
            act = `<button class="btn ok sm" data-act="accept" data-id="${a.id}">
                    ${buttonIcon('check')}Accept
                </button><button class="btn danger sm" data-act="decline" data-id="${a.id}">
                    ${buttonIcon('x')}Decline
                </button>`;
        } else if (a.status === 'confirmed') {
            act = `<button class="btn sec sm" data-act="startchat" data-id="${a.sid}">Chat</button><button class="btn sm" data-act="complete" data-id="${a.id}">Complete</button>`;
        }
    } else {
        if (a.status === 'pending' || a.status === 'confirmed') {
            act = `<div class="acol">
                    <button class="btn sm" data-act="chatwith" data-id="${a.cid}">
                        ${buttonIcon('chat')}Chat
                    </button>
                    <button class="btn sec sm" data-act="resched" data-id="${a.id}">
                        ${buttonIcon('cal')}Reschedule
                    </button>
                    <button class="btn danger sm" data-act="cancelappt" data-id="${a.id}">
                        ${buttonIcon('x')}Cancel
                    </button>
                </div>`;
        }
    }

    let extra = '';

    if (role === 'counselor' && a.status === 'confirmed') {
        extra = `<details class="nt">
                <summary>Private notes</summary>
                <form data-form="notes" class="stack" style="gap:8px;margin-top:8px">
                    <input type="hidden" name="id" value="${a.id}">
                    <textarea class="in" name="notes" aria-label="Private session notes">${escapeHtml(a.notes)}</textarea>
                    <button class="btn sec sm" type="submit" style="align-self:flex-start">Save notes</button>
                </form>
            </details>`;
    }

    if (role === 'student' && a.status === 'completed' && !a.rating) {
        extra = `<form data-form="rate" class="row" style="margin-top:8px">
                <input type="hidden" name="id" value="${a.id}">
                <select class="in" name="rating" style="width:110px" aria-label="Rating"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select>
                <button class="btn sm" type="submit">Rate</button>
            </form>`;
    }

    return `<div class="kc">
            <div class="kt">
                <b>${who}</b>
                ${a.rating ? `<span class="chip">${a.rating}/5</span>` : ''}
            </div>
            <div class="km">${formatDate(a.date)} &middot; ${a.time}</div>${a.topic ? `<div class="km">${escapeHtml(a.topic)}</div>` : ''}${
                act
                    ? `<div class="row" style="margin-top:10px;gap:8px">
            ${act}
        </div>`
                    : ''
            }${extra}
        </div>`;
}

function board(list, role) {
    const cols = [
        ['pending', 'Pending', '#E0A100'],
        ['confirmed', 'Confirmed', '#22C55E'],
        ['completed', 'Completed', '#15803D'],
        ['closed', 'Cancelled or declined', '#C62828']
    ];

    if (state.p.tab === 'list') {
        return `<div class="card">${
            list.length
                ? list
                      .map(
                          (a) => `<div class="li">
                <span><strong>${formatDate(a.date)}, ${a.time}</strong><br><span class="muted">${role === 'counselor' ? escapeHtml(findUser(a.sid).username) : escapeHtml(findUser(a.cid).name)}${a.topic ? ` &middot; ${escapeHtml(a.topic)}` : ''}</span></span>
                <span class="chip ${a.status === 'confirmed' || a.status === 'completed' ? '' : 'gray'}">${a.status}</span>
            </div>`
                      )
                      .join('')
                : '<p class="muted">Nothing here yet.</p>'
        }</div>`;
    }

    return `<div class="board">
            ${cols
                .map((c) => {
                    const items = list.filter((a) =>
                        c[0] === 'closed'
                            ? a.status === 'cancelled' ||
                              a.status === 'declined' ||
                              a.status === 'rejected'
                            : a.status === c[0]
                    );

                    return `<div class="bcol">
                    <div class="bh">
                        <i style="background:${c[2]}"></i>
                        ${c[1]}
                        <span class="cnt">${items.length}</span>
                    </div>${items.length ? items.map((a) => appointmentCard(a, role)).join('') : '<div class="empty">Nothing here</div>'}
                </div>`;
                })
                .join('')}
        </div>`;
}

function boardTabs() {
    const l = state.p.tab === 'list';

    return `<div class="tabs3">
            <button data-act="tab" data-v="board" class="${l ? '' : 'on'}">Board</button>
            <button data-act="tab" data-v="list" class="${l ? 'on' : ''}">List</button>
        </div>`;
}

views.appts = function () {
    const u = currentUser();
    const ap = db.appts
        .filter((a) => a.sid === u.id)
        .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));

    return `<h1>My appointments</h1>${boardTabs()}${board(ap, 'student')}`;
};

actions.tab = function (id, v) {
    state.p.tab = v;
    render();
};

actions.cancelappt = function (id) {
    apiAction('POST', `/api/appointments/${id}/cancel`, undefined, () => {
        toast('Appointment cancelled');
        render();
    });
};

actions.resched = function (id) {
    apiAction('POST', `/api/appointments/${id}/cancel`, undefined, (res) => {
        toast('Old session cancelled. Pick a new time.');
        go('book', { cid: res.cid });
    });
};

forms.rate = function (d) {
    apiAction(
        'POST',
        `/api/appointments/${Number(d.id)}/rate`,
        { rating: Number(d.rating) },
        () => {
            toast('Thanks for your feedback');
            render();
        }
    );
};
