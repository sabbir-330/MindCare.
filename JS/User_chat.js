views.cchat = function () {
    const u = currentUser();
    const ids = [];

    db.chats
        .slice()
        .sort((a, b) => b.t - a.t)
        .forEach((m) => {
            const p = m.thread.split('-');

            if (Number(p[1]) === u.id && ids.indexOf(Number(p[0])) < 0) {
                ids.push(Number(p[0]));
            }
        });

    const sid = state.p.sid || ids[0];

    state.role_view = 'counselor';

    if (!sid) {
        return `<h1>Chat</h1><p class="muted">No user chats yet.</p>`;
    }

    state.p.sid = sid;

    const su = findUser(sid);
    const info = (db.chatInfo || {})[sid] || { state: 'none' };
    const live = ['one', 'locked', 'open', 'hold', 'busy'].indexOf(info.state) > -1;
    const cname = u.name || 'The counselor';
    const sbtns = live
        ? `<div class="sbtns">${
              info.state === 'busy'
                  ? `<button class="btn sm unbusybtn" data-act="unbusy" data-id="${sid}">Unbusy</button>`
                  : `<button class="btn sm busybtn" data-act="busy" data-id="${sid}">Busy</button>`
          }${info.started ? `<button class="btn sm donebtn" data-act="askdone" data-id="${info.appt}">Completed</button>` : ''}</div>`
        : '';

    setTimeout(() => markSeen(sid, 'counselor'), 0);

    return `<h1>Chat</h1>
        <div class="row" style="margin-bottom:12px">
            ${ids
                .map(
                    (
                        i
                    ) => `<button class="btn sm ${i === sid ? '' : 'sec'}" data-act="startchat" data-id="${i}">
            ${escapeHtml(findUser(i).username)}
        </button>`
                )
                .join('')}
        </div>
        <div class="card">
            <div class="chead${live ? ' insess' : ''}">
                <span class="chav">
                    ${escapeHtml((su ? su.username : '?').slice(0, 2).toUpperCase())}
                </span>
                <div class="g"><b>${escapeHtml(su ? su.username : 'deleted user')}</b>${su && su.status === 'suspended' ? ' <span class="chip">suspended</span>' : ''}</div>
${
                    (db.locks || []).indexOf(sid) > -1
                        ? '<span class="chip red">Reported</span>'
                        : `<button class="btn danger sm" data-act="reportuser" data-id="${sid}">
                    ${buttonIcon('flag')}Report
                </button>`
                }
${sbtns}
            </div>${info.date ? `<p class="sessinfo">Session: ${escapeHtml(sessionText(info.date, info.time))}</p>` : ''}${msgs(thread(sid, u.id))}
${
                info.state === 'reported'
                    ? `<div class="clock" role="status">${icon('lock', '#c4343a')}<span>This chat is locked because a report was made. You can no longer send messages here.</span></div>`
                    : info.state === 'none' || info.state === 'pending'
                      ? `<div class="wait" role="status">${icon('clock', '#285ABA')}<div><b>No confirmed session with this user right now.</b><span class="small">You can chat during a confirmed booking, until you mark it completed.</span></div></div>`
                      : info.state === 'completed'
                        ? glassCard(
                              'check',
                              'Session completed',
                              'Thank you for your time, care and mental support today. Listening the way you do can change the course of someone&#39;s week. Take a moment to rest too, you deserve it.',
                              'This chat is closed until the user books and you confirm a new session.'
                          )
                        : info.state === 'busy' && info.busy === 'in'
                          ? pausedCard(cname)
                          : info.state === 'busy'
                            ? `<div class="wait" role="status">${icon('clock', '#285ABA')}<div><b>You set Busy.</b>The user waits until you press Unbusy and write, or until the session time.<span class="small">Session: <span class="when">${escapeHtml(sessionText(info.date, info.time))}</span></span></div></div>`
                            : `${info.state === 'hold' ? pausedCard(cname) : ''}<form data-form="creply" class="row sendrow">
                <input class="in" name="text" placeholder="Reply" aria-label="Reply" autocomplete="off" required>
                <button class="sendbtn" type="submit" aria-label="Send">${PLANE}</button>
            </form>`
            }
        </div>`;
};

actions.reportuser = function (id) {
    const u = findUser(id);

    state.modal = {
        title: `Report ${u ? u.username : 'user'}`,
        body: `<form data-form="report" class="stack" style="gap:6px">
                <input type="hidden" name="uid" value="${id}">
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

forms.creply = function (d) {
    const t = d.text.trim();

    if (!t) {
        return;
    }

    apiAction('POST', '/api/replies', { sid: state.p.sid, text: t });
};

actions.busy = function (id) {
    apiAction('POST', '/api/chats/busy', { sid: id }, () => {
        toast('Busy set. The chat is paused for both of you.');
        render();
    });
};

actions.unbusy = function (id) {
    apiAction('POST', '/api/chats/unbusy', { sid: id }, () => {
        toast('You can write again. The user opens when you send a message.');
        render();
    });
};

actions.askdone = function (id) {
    state.modal = {
        title: 'Mark this session completed?',
        body: '<p>The chat will close for both of you until the user books a new session and you confirm it.</p>',
        actions: [
            { label: 'Cancel', act: 'closemodal', cls: 'sec' },
            { label: 'Completed', act: 'complete', id }
        ]
    };
    render();
};
