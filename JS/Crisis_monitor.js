views.crisis = function () {
    const al = db.alerts.slice().sort((a, b) => b.t - a.t);

    return `<h1>Crisis monitor</h1>
        <div class="card">
            <p class="small">Shows who was alerted and the status. Message text is visible only to the counselor.</p>${al.length ? al.map((a) => `<div class="li">
            <span><strong>${escapeHtml(findUser(a.uid) ? findUser(a.uid).username : 'deleted user')}</strong> to ${escapeHtml(findUser(a.cid) ? findUser(a.cid).name : 'none')}<br>
                <span class="small">${formatTime(a.t)}</span></span>
            <span class="chip ${a.status === 'new' ? 'red' : 'gray'}">${a.status}</span>
        </div>`).join('') : '<p class="muted">No alerts.</p>'}
        </div>`;
};
