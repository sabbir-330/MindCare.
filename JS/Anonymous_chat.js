function aiHistory(uid) {
    return db.aichat.filter((m) => m.uid === uid);
}

const MM_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>`;
const MM_TOPICS = [
    'I feel stressed about exams',
    'I cannot sleep well',
    'I feel lonely today',
    'I just want to talk'
];

function mmAvatar(size) {
    return `<span class="mm-av${size ? ` ${size}` : ''}">
            ${MM_ICON}
        </span>`;
}

views.aichat = function () {
    const u = currentUser();
    const l = aiHistory(u.id);

    setTimeout(() => {
        const e = document.getElementById('mmMsgs');

        if (e) {
            e.scrollTop = e.scrollHeight;
        }
    }, 0);

    const msg = function (m) {
        const me2 = m.from === 'user';

        return `<div class="mm-row ${me2 ? 'me' : 'ai'}">${me2 ? '' : mmAvatar('sm')}
                <div class="mm-b">${escapeHtml(m.text)}<span class="mm-t">${new Date(m.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></div>
            </div>`;
    };

    const tick = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>`;

    return (
        `<h1>Talk to MindMate</h1>${
            state.p.crisis
                ? `<div class="banner red" role="alert" style="margin-bottom:12px"><strong>You matter, and help is available.</strong> If you are in danger right now, call 999.<br>${escapeHtml(db.settings.helpline)}</div>`
                : ''
        }
            <div class="mm-wrap">
                <section class="mm-chat card">
                    <div class="mm-head">
                        ${mmAvatar()}
                        <div class="mm-who"><b>MindMate</b><span><i></i>Online, replies in a few seconds</span></div>
                        ${
                            l.length
                                ? `<button class="ibtn mm-clear" data-act="aiclear" title="Clear chat" aria-label="Clear chat">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
            </button>`
                                : ''
                        }
                    </div>` +
        `<div class="mm-msgs" id="mmMsgs" aria-live="polite">
                ${
                    l.length
                        ? l.map(msg).join('')
                        : `<div class="mm-empty">
                ${mmAvatar('lg')}
                <h3>Hi, I am MindMate</h3>
                <p class="muted">Tell me what is on your mind. Pick a topic below or write in your own words.</p>
            </div>`
                }
                ${
                    state.p.wait
                        ? `<div class="mm-row ai">${mmAvatar('sm')}
                <div class="mm-b mm-typing"><i></i><i></i><i></i></div>
            </div>`
                        : ''
                }
            </div>${
                l.length < 4 && !state.p.wait
                    ? `<div class="mm-sug">
                        ${MM_TOPICS.map((t) => `<button class="mm-chip" data-act="aisuggest" data-v="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join('')}
                    </div>`
                    : ''
            }
            <form data-form="aisend" class="mm-bar">
                <input class="mm-in" name="text" placeholder="Write how you feel..." aria-label="Message" autocomplete="off" required>
                <button class="mm-send" type="submit" aria-label="Send">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>
                </button>
            </form>` +
        `<p class="mm-note">MindMate is an AI friend, not a counselor. In an emergency call 999.</p></section>` +
        `<aside class="mm-side">
                <div class="card mm-about">${mmAvatar('lg')}
                    <h3>About MindMate</h3>
                    <ul class="mm-list">
                        <li>${tick}No name, no judgement</li>
                        <li>${tick}Only you can see this chat</li>
                        <li>${tick}Here for you day and night</li>
                    </ul>
                </div>` +
        `<div class="card mm-human">
                <h3>Want a real person?</h3>
                <p class="muted">A verified counselor can listen and help you plan next steps.</p>
                <button class="btn" data-act="nav" data-v="counselors">Book a counselor</button>
            </div></aside></div>`
    );
};

actions.aiclear = function () {
    apiAction('DELETE', '/api/mindmate');
};

actions.aisuggest = function (id, v) {
    forms.aisend({ text: v });
};

forms.aisend = function (d) {
    const t = d.text.trim();

    if (!t || state.p.wait) {
        return;
    }

    const temp = { id: -Date.now(), uid: state.uid, from: 'user', text: t, t: Date.now() };

    db.aichat.push(temp);
    state.p.wait = true;
    render();
    api('POST', '/api/mindmate', { text: t })
        .then((res) => {
            state.p.wait = false;

            if (res.crisis) {
                state.p.crisis = true;
            }

            if (state.view === 'aichat') {
                render();
            }
        })
        .catch((e) => {
            state.p.wait = false;
            db.aichat = db.aichat.filter((m) => m !== temp);
            failed(e, false);
            render();
        });
};
