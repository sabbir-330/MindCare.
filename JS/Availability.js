views.avail = function () {
    const u = currentUser();
    const own = db.slots
        .filter((s) => s.cid === u.id && s.date >= dateText(0))
        .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));

    return (
        `<h1>Availability</h1>
            <div class="stack">
                <form class="card" data-form="slotadd">
                    <h2>Add a slot</h2>
                    <div class="row">` +
        `<div>
                <label class="l" for="f_date">Date</label>
                <input class="in" id="f_date" name="date" type="date" min="${dateText(0)}" value="${dateText(1)}" required>
            </div>
            <div>
                <label class="l" for="f_time">Time</label>
                <select class="in" id="f_time" name="time"><option>10:00 AM</option><option>12:00 PM</option><option>2:00 PM</option><option>4:00 PM</option><option>6:00 PM</option></select>
            </div></div>${errorText()}<button class="btn" type="submit" style="margin-top:12px">Add slot</button></form>
            <div class="card">
                <h2>Your slots</h2>${
                    own.length
                        ? own
                              .map(
                                  (s) => `<div class="li">
                <span>${formatDate(s.date)}, ${s.time} <span class="chip ${s.booked ? 'amb' : ''}">${s.booked ? 'booked' : 'free'}</span></span>
                ${s.booked ? '' : `<button class="btn danger sm" data-act="delslot" data-id="${s.id}">Remove</button>`}
            </div>`
                              )
                              .join('')
                        : '<p class="muted">No slots yet.</p>'
                }
            </div></div>`
    );
};

actions.delslot = function (id) {
    apiAction('DELETE', `/api/slots/${id}`, undefined, () => {
        toast('Slot removed');
        render();
    });
};

forms.slotadd = function (d) {
    apiForm('POST', '/api/slots', { date: d.date, time: d.time }, () => {
        toast('Slot added');
        render();
    });
};
