views.alerts = function () {
    const u = currentUser();
    const al = db.alerts.filter((a) => a.cid === u.id).sort((a, b) => b.t - a.t);

    return `<h1>Crisis alerts</h1>
        <div class="card">${
            al.length
                ? al
                      .map(
                          (a) => `<div class="li">
            <span><strong>${escapeHtml(findUser(a.uid) ? findUser(a.uid).username : 'deleted user')}</strong> <span class="chip ${a.status === 'new' ? 'red' : 'gray'}">${a.status}</span><br><span class="muted">${escapeHtml(a.text)}</span><br>
                <span class="small">${formatTime(a.t)}</span></span>
            <span class="row">
                <button class="btn sm" data-act="startchat" data-id="${a.uid}">Open chat</button>
                ${a.status === 'new' ? `<button class="btn sec sm" data-act="ack" data-id="${a.id}">Mark handled</button>` : ''}
            </span>
        </div>`
                      )
                      .join('')
                : '<p class="muted">No alerts.</p>'
        }</div>`;
};

actions.ack = function (id) {
    apiAction('PUT', `/api/alerts/${id}/ack`);
};
