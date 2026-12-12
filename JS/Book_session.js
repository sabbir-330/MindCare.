views.book = function () {
    const c = findUser(state.p.cid);
    const sl = freeSlots(c.id);

    return `<h1>Book a session</h1>
        <div class="steps">
            <span class="step done">1 Choose counselor</span>
            <span class="step on">2 Pick slot</span>
            <span class="step">3 Confirm</span>
        </div>
        <div class="split">
            <div class="card"><span class="chip">${escapeHtml(c.spec)}</span>
                <h2 style="margin-top:8px">${escapeHtml(c.name)}</h2>
                <p class="muted">${escapeHtml(c.bio)}</p>${
                    c.qual
                        ? `<div class="kv">
            <span>Qualification</span>
            <b>${escapeHtml(c.qual)}</b>
        </div>`
                        : ''
                }${
                    c.exp !== undefined && c.exp !== ''
                        ? `<div class="kv">
            <span>Experience</span>
            <b>${escapeHtml(c.exp)} years</b>
        </div>`
                        : ''
                }
                <div class="kv">
                    <span>Format</span>
                    <b>1-to-1, private chat</b>
                </div>
                <div class="kv">
                    <span>Free slots</span>
                    <b>${sl.length}</b>
                </div>
                <div class="kv">
                    <span>Cost</span>
                    <b>Free for users</b>
                </div>
            </div>
            <form class="card" data-form="book">
                <h2>Pick a slot</h2>
                <div class="row">
                    ${sl.length ? sl.map((s) => `<label class="pill"><input type="radio" name="slot" value="${s.id}"><span>${formatDate(s.date)}, ${s.time}</span></label>`).join('') : '<p class="muted">No free slots right now.</p>'}
                </div>
                <label class="l" for="f_topic">What would you like to talk about?</label>
                <input class="in" id="f_topic" name="topic" placeholder="Example: exam stress">
                ${errorText()}<button class="btn" type="submit" style="margin-top:12px">Request appointment</button>
            </form>
        </div>`;
};

forms.book = function (d) {
    if (!d.slot) {
        state.err = 'Pick a slot first.';

        return render();
    }

    apiForm(
        'POST',
        '/api/appointments',
        { slot: Number(d.slot), topic: (d.topic || '').trim() },
        () => {
            toast('Request sent. Waiting for confirmation.');
            go('appts');
        }
    );
};
