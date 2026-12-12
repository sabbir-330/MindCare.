function moodChart(uid, days) {
    const mm = myMoods(uid);
    const by = {};

    mm.forEach((x) => {
        by[x.date] = x.val;
    });

    let bars = '';

    let labs = '';
    let sum = 0;
    let n = 0;
    let best = null;

    for (let i = days - 1; i >= 0; i--) {
        const d = dateText(-i);
        const v = by[d];
        const p = d.split('-').map(Number);
        const dt = new Date(p[0], p[1] - 1, p[2]);

        if (v) {
            sum += v;
            n++;

            if (!best || v >= best.v) {
                best = { v, d };
            }
        }

        bars += `<div class="mch-c" title="${formatDate(d)}${v ? `: ${MOODS[v]}` : ': no log'}">
                ${
                    v
                        ? `<div class="mch-bar" style="height:${v * 20}%;background:${MOOD_COLORS[v]}">
                <span>${face(v, 18)}</span>
            </div>`
                        : '<div class="mch-empty"></div>'
                }
            </div>`;
        labs += `<div class="mch-l${i === 0 ? ' today' : ''}"><b>${dt.toLocaleDateString('en-GB', { weekday: 'narrow' })}</b><small>${p[2]}</small></div>`;
    }

    const avg = n ? sum / n : 0;

    return (
        `<div class="mch-sum">
                <div><span>Average</span><b>${n ? avg.toFixed(1) : '-'} / 5</b></div>
                <div><span>Best day</span><b>${best ? `${MOODS[best.v]}, ${formatDate(best.d).split(' ').slice(1).join(' ')}` : '-'}</b></div>
                <div><span>Logged</span><b>${n} of ${days} days</b></div>
            </div>` +
        `<div class="mch">
                <div class="mch-y">${[5, 4, 3, 2, 1].map((v) => `<span style="bottom:calc(${v * 20}% - 9px)">${face(v, 18)}</span>`).join('')}</div>
                <div class="mch-main">
                    <div class="mch-plot">
                        ${n ? `<div class="mch-avg" style="bottom:${avg * 20}%"><em>avg ${avg.toFixed(1)}</em></div>` : ''}
                        ${bars}
                    </div>
                    <div class="mch-x">
                        ${labs}
                    </div>
                </div>
            </div>`
    );
}

views.mood = function () {
    const u = currentUser();
    const m = myMoods(u.id);

    return (
        `<h1>Mood tracker</h1>
            <div class="stack">
                <form class="card" data-form="mood">
                    <h2>Log today</h2>
                    <div class="row" role="radiogroup" aria-label="Mood">
                        ${[5, 4, 3, 2, 1].map((v) => `<label class="pill"><input type="radio" name="val" value="${v}"><span>${face(v, 28)}${MOODS[v]}</span></label>`).join('')}
                    </div>
                    <label class="l" for="f_note">Note (optional)</label>
                    <textarea class="in" id="f_note" name="note" placeholder="What is on your mind?"></textarea>
                    ${errorText()}
                    <button class="btn" type="submit" style="margin-top:12px">Save mood</button>
                </form>
                ${state.p.support ? `<div class="banner pur">Thank you for being honest. A tough day is okay. A counselor is one tap away if you want to talk.</div>` : ''}
                <div class="mrow">
                    <div class="card">
                        <div class="ch">
                            <h2>Mood chart</h2>
                            <span class="chip gray">Last 14 days</span>
                        </div>${moodChart(u.id, 14)}
                    </div>
                    <div class="card">
                        <div class="ch">
                            <h2>Recent logs</h2>
                            <span class="chip gray">${Math.min(m.length, 6)} latest</span>
                        </div>${
                            m.length
                                ? m
                                      .slice(-6)
                                      .reverse()
                                      .map(
                                          (x) =>
                                              `<div class="li mlog">
                                      <span class="dvm">
                                          ${face(x.val, 26)}
                                          <span><strong>${MOODS[x.val]}</strong>
                                              <span class="small">${formatDate(x.date)}${x.note ? `, ${escapeHtml(x.note)}` : ''}</span></span>
                                      </span>
                                  </div>`
                                      )
                                      .join('')
                                : `<p class="muted">No logs yet. Log your first mood above.</p>`
                        }
                    </div>
                </div>` +
        `<form class="card" data-form="journal">
                <h2>Personal journal</h2>
                <p class="muted" style="margin:0 0 8px">Write freely. Only you can see this.</p>
                <textarea class="in" name="text" aria-label="Journal entry" placeholder="What is on your mind?" required></textarea>
                <button class="btn" type="submit" style="margin-top:12px">Save entry</button>
            </form>
            <div class="card">
                <h2>Your entries</h2>${
                    db.journal.filter((j) => j.uid === u.id).length
                        ? db.journal
                              .filter((j) => j.uid === u.id)
                              .slice()
                              .reverse()
                              .slice(0, 6)
                              .map(
                                  (j) =>
                                      `<div class="li">
                                      <span>
                                          <span class="small">${formatTime(j.t)}</span>
                                          <br>${escapeHtml(j.text)}</span>
                                      <button class="btn danger sm" data-act="deljournal" data-id="${j.id}">Delete</button>
                                  </div>`
                              )
                              .join('')
                        : '<p class="muted">No entries yet.</p>'
                }
            </div>` +
        `</div>`
    );
};

actions.deljournal = function (id) {
    apiAction('DELETE', `/api/journal/${id}`);
};

forms.journal = function (d) {
    const t = (d.text || '').trim();

    if (!t) {
        return;
    }

    apiAction('POST', '/api/journal', { text: t }, () => {
        toast('Entry saved');
        render();
    });
};

forms.mood = function (d) {
    if (!d.val) {
        state.err = 'Pick how you feel first.';

        return render();
    }

    const v = Number(d.val);

    apiForm('POST', '/api/moods', { val: v, note: (d.note || '').trim() }, (res) => {
        state.p = { support: v === 1 };
        toast('Mood saved');

        if (res.flagged) {
            toast('A counselor was notified to check on you');
        }

        render();
    });
};
