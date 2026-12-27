views.home = function () {
    const TM = {
        'Exam stress': [
            'Exam pressure is common, and you do not have to carry it alone.',
            'Log in to chat with a counselor, track your mood and book a session from your dashboard.'
        ],
        Relationships: [
            'Relationship stress can feel heavy, and talking it through helps.',
            'Log in to chat privately with a counselor and keep a journal in your dashboard.'
        ],
        Loneliness: [
            'Feeling lonely does not mean you are alone. Many students feel this way.',
            'Log in to reach a counselor, join the chat and use the self-care tools in your dashboard.'
        ],
        'Low confidence': [
            'Confidence grows in small steps, and you can start today.',
            'Log in to log your mood daily, try the self-check and talk to a counselor when you are ready.'
        ],
        Sleep: [
            'Poor sleep affects mood and focus more than we think.',
            'Log in to track your sleep mood, read tips in Resources and book a counselor if you need.'
        ]
    };
    const sel = state.p.topic;
    const topicNote = TM[sel];

    return (
        `<section class="hero2l">
                <div class="hl">
                    <h1>Feeling low? <em>Talk to someone</em> who listens.</h1>
                    <p class="muted hsub">A calm, private space to chat, check in with your mood and book a counselor.</p>
                    <div class="row">
                        <button class="btn" data-act="tologin" data-v="user">Log in</button>
                        <button class="btn sec" data-act="toreg" data-v="user">Create account</button>
                    </div>
                </div>
            </section>` +
        `<div class="sect" style="text-align:center;margin-top:8px">What is on your mind?</div>
            <div class="row" style="justify-content:center">
                ${Object.keys(
            TM
        )
            .map(
                (t) =>
                    `<button class="topic${t === sel ? ' on' : ''}" data-act="topic" data-v="${t}" aria-pressed="${t === sel}">${t}</button>`
            )
            .join('')}
            </div>${
            topicNote
                ? `<p class="tline"><strong>${escapeHtml(topicNote[0])}</strong> ${escapeHtml(topicNote[1])}</p>`
                : ''
        }
            <div class="banner org emg"><strong>In an emergency, do not wait.</strong> Call 999 or open <button class="lnk" data-act="nav" data-v="helpline" style="text-decoration:underline;padding:0">Get help now</button>.</div>
            <p class="fnote">MindCare, a DIU student project. Not a replacement for professional treatment. In an emergency call 999.</p>`
    );
};

actions.topic = function (id, v) {
    state.p.topic = v;
    render();
};
