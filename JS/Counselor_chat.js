views.chat = function () {
    const u = currentUser();
    const cs = activeCounselors().filter(
        (c) =>
            c.id === state.p.cid ||
            db.appts.some((a) => a.sid === u.id && a.cid === c.id && a.status !== 'cancelled') ||
            thread(u.id, c.id).length
    );
    const cid = state.p.cid || (cs[0] || {}).id;

    if (!cid) {
        return `<h1>Counselor chat</h1>
            <div class="card cempty">
                <div class="ce-ico">${icon('chat', '#285ABA')}</div>
                <h2>No chats yet</h2>
                <p class="muted">Book a session or tap Chat on a counselor to start a private conversation.</p>
                <button class="btn" data-act="nav" data-v="counselors">Find a counselor</button>
            </div>`;
    }

    state.p.cid = cid;
    state.role_view = 'student';

    return `<h1>Counselor chat</h1>
        <div class="row" style="margin-bottom:12px">
            ${cs
                .map(
                    (
                        c
                    ) => `<button class="btn sm ${c.id === cid ? '' : 'sec'}" data-act="chatwith" data-id="${c.id}">
            ${escapeHtml(c.name)}
        </button>`
                )
                .join('')}
        </div>${state.p.crisis ? `<div class="banner red" role="alert" style="margin-bottom:12px"><strong>You matter, and help is available.</strong> Your counselor has been alerted. If you are in danger right now, call 999.<br>${escapeHtml(db.settings.helpline)}</div>` : ''}
        <div class="card">
            ${msgs(thread(u.id, cid))}
            <form data-form="send" class="row" style="flex-wrap:nowrap;margin-top:12px">
                <input class="in" name="text" placeholder="Type a message" aria-label="Message" autocomplete="off" required>
                <button class="btn" type="submit">Send</button>
            </form>
            <p class="small" style="margin-top:8px">Only you and this counselor can see this chat.</p>
        </div>`;
};

forms.send = function (d) {
    const t = d.text.trim();

    if (!t) {
        return;
    }

    apiAction('POST', '/api/chats', { cid: state.p.cid, text: t }, (res) => {
        if (res.crisis) {
            state.p.crisis = true;
        }

        render();
    });
};
