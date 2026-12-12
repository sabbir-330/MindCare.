views.reports = function () {
    const rg = +(state.p.range || 30);
    const days = dayList(rg);
    const mood = days.map((d) => db.moods.filter((m) => m.date === d).length);
    const sess = days.map(
        (d) =>
            db.appts.filter(
                (a) => a.date === d && a.status !== 'cancelled' && a.status !== 'declined'
            ).length
    );
    const inr = db.moods.filter((m) => days.indexOf(m.date) > -1);
    const avg = inr.length ? (inr.reduce((a, b) => a + b.val, 0) / inr.length).toFixed(1) : '--';
    const rated = db.appts.filter((a) => a.rating);
    const ra = rated.length
        ? (rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(1)
        : 'n/a';
    const done = db.appts.filter((a) => a.status === 'completed').length;
    const c = [0, 0, 0, 0, 0, 0];

    inr.forEach((m) => {
        c[m.val]++;
    });

    const tot = inr.length || 1;

    const al = db.alerts.length;
    const cs = days.map(
        (d) => db.alerts.filter((a) => new Date(a.t).toISOString().slice(0, 10) === d).length
    );

    return (
        `<h1>Reports</h1>
            <div class="r2e">
                <div class="kpi">
                    <div class="kh">
                        <span>Mood logs</span>
                    </div>
                    <div class="kv2">${inr.length}</div>
                    <div class="ks">Last ${rg} days</div>` +
        `</div>
            <div class="kpi">
                <div class="kh">
                    <span>Average mood</span>
                </div>
                <div class="kv2">${avg}</div>
                <div class="ks">Out of 5, all users</div>` +
        `</div>
            <div class="kpi">
                <div class="kh">
                    <span>Sessions completed</span>
                </div>
                <div class="kv2">${done}</div>
                <div class="ks">Average rating ${ra}</div>` +
        `</div>
            <div class="kpi">
                <div class="kh">
                    <span>Crisis alerts</span>
                </div>
                <div class="kv2">${al}</div>
                <div class="ks">${db.alerts.filter((a) => a.status === 'new').length} open</div>` +
        `</div></div>` +
        `<div class="r2" style="margin-top:20px">
                <div class="card">
                    <div class="ch">
                        <h2>Mood distribution</h2>
                    </div>
                    ${horizontalBars([5, 4, 3, 2, 1].map((v) => ({ l: MOODS[v], n: c[v], c: MOOD_COLORS[v] })))}
                </div>
                <div class="card">
                    <div class="ch">
                        <h2>Sessions per day</h2>
                        <span class="chip gray">Last ${Math.min(rg, 14)} days</span>
                    </div>
                    ${horizontalBars(sess.slice(-14).map((n, i) => ({ l: formatDate(days.slice(-14)[i]).split(' ').slice(0, 2).join(' '), n })))}
                </div>
            </div>`
    );
};
