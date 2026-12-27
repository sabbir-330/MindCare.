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

    const info = (db.chatInfo || {})[cid] || { state: 'none' };
    const cname = (findUser(cid) || {}).name || 'The counselor';

    setTimeout(() => markSeen(cid, 'student'), 0);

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
            <div class="chead">
                <span class="chav">${escapeHtml(((findUser(cid) || {}).name || 'C').replace(/^Dr\.?\s*/, '').slice(0, 2).toUpperCase())}</span>
                <div class="g"><b>${escapeHtml((findUser(cid) || {}).name || 'Counselor')}</b></div>
${
                    (db.locks || []).indexOf(cid) > -1
                        ? '<span class="chip red">Reported</span>'
                        : `<button class="btn danger sm" data-act="reportcounselor" data-id="${cid}">
                    ${buttonIcon('flag')}Report
                </button>`
                }
            </div>
            ${info.date ? `<p class="sessinfo">Session: ${escapeHtml(sessionText(info.date, info.time))}</p>` : ''}
            ${msgs(thread(u.id, cid))}
            ${userChatBottom(info, cname, cid)}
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

actions.reportcounselor = function (id) {
    const c = findUser(id);

    state.modal = {
        title: `Report ${c ? c.name || c.username : 'counselor'}`,
        body: `<form data-form="creport" class="stack" style="gap:6px">
                <input type="hidden" name="cid" value="${id}">
                <p class="small" style="margin:0 0 6px">The admin will see your reason and the last 5 messages of this chat.</p>
                <div class="banner red rwarn">Only report real problems. A false report without a valid reason can get your account suspended for 7 days or deleted.</div>
                <label class="l" for="r_reason">Reason</label>
                <select class="in" id="r_reason" name="reason" required><option value="">Choose a reason</option><option>Abusive language</option><option>Threat</option><option>Spam</option><option>Inappropriate content</option><option>Other</option></select>
                <label class="l" for="r_det">What happened?</label>
                <textarea class="in" id="r_det" name="details" placeholder="Short description" maxlength="300"></textarea>
                <button class="btn danger" type="submit" style="margin-top:10px">
                    ${buttonIcon('flag')}Send report
                </button>
            </form>`,
        actions: [{ label: 'Cancel', act: 'closemodal', cls: 'sec' }]
    };
    render();
};

forms.creport = function (d) {
    const reason = (d.reason || '').trim();

    if (!reason) {
        toast('Please choose a reason', true);

        return;
    }

    apiAction('POST', '/api/creports', { cid: Number(d.cid), reason, details: (d.details || '').trim() }, () => {
        state.modal = null;
        toast('Thanks for helping keep MindCare safe. Your report is under review.');
        render();
    });
};

// What the user sees under the messages, depending on the booking
function userChatBottom(info, cname, cid) {
    const when = info.date ? sessionText(info.date, info.time) : '';
    const clockIcon = icon('clock', '#285ABA');

    if (info.state === 'reported') {
        return `<div class="clock" role="status">${icon('lock', '#c4343a')}<span>This chat is locked because a report was made. You can no longer send messages here.</span></div>`;
    }

    if (info.state === 'none') {
        return `<div class="wait" role="status">${clockIcon}<div><b>Book a session to chat with ${escapeHtml(cname)}.</b><span class="small">You can message a counselor only during a confirmed booking.</span><button class="btn sm" data-act="nav" data-v="counselors" style="margin-top:10px">Book a session</button></div></div>`;
    }

    if (info.state === 'pending') {
        return `<div class="wait" role="status">${clockIcon}<div><b>Waiting for ${escapeHtml(cname)} to confirm your booking.</b>Requested: <span class="when">${escapeHtml(when)}</span><span class="small">You can chat once the booking is confirmed.</span></div></div>`;
    }

    if (info.state === 'completed') {
        return glassCard(
            'heart',
            'Your session is complete',
            'Thank you for opening up today. That took real courage. Healing is not a straight line, so be gentle with yourself and take it one small step at a time. Brighter days are ahead of you, and you never have to face them alone.',
            'This chat is closed now. Book a new session whenever you need to talk again.',
            '<button class="btn sm" data-act="nav" data-v="counselors">Book a session</button>'
        );
    }

    if (info.state === 'hold' || (info.state === 'busy' && info.busy === 'in')) {
        return pausedCard(cname);
    }

    if (info.state === 'locked' || info.state === 'busy') {
        return `<div class="wait" role="status">${clockIcon}<div><b>${escapeHtml(cname)} is not available right now.</b>Your session: <span class="when">${escapeHtml(when)}</span><span class="small">You can chat again when the counselor replies, or at the session time.</span></div></div>`;
    }

    return `<form data-form="send" class="row sendrow">
                <input class="in" name="text" placeholder="Type a message" aria-label="Message" autocomplete="off" required>
                <button class="sendbtn" type="submit" aria-label="Send">${PLANE}</button>
            </form>`;
}
