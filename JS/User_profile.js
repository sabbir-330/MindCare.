views.profile = function () {
    const u = currentUser();
    const m = myMoods(u.id);
    const ap = db.appts.filter((a) => a.sid === u.id).length;

    return `<h1>My Profile</h1>
        <div class="split">
            <div class="card" style="text-align:center">
                <div class="avt" style="width:84px;height:84px;font-size:28px;margin:0 auto 10px">
                    ${escapeHtml((u.username || 'U').slice(0, 2).toUpperCase())}
                </div>
                <h2>${escapeHtml(u.username)}</h2>
                <span class="chip">Anonymous user</span>
                <p class="muted" style="margin-top:10px">No real name, phone or email is stored.</p>
            </div>
            <div class="card">
                <h2>Account details</h2>
                <div class="kv">
                    <span>Username</span>
                    <b>${escapeHtml(u.username)}</b>
                </div>
                <div class="kv">
                    <span>User ID</span>
                    <b>#${u.id}</b>
                </div>
                <div class="kv">
                    <span>Role</span>
                    <b>User</b>
                </div>
                <div class="kv">
                    <span>Mood logs</span>
                    <b>${m.length}</b>
                </div>
                <div class="kv">
                    <span>Appointments</span>
                    <b>${ap}</b>
                </div>
                <div class="row" style="margin-top:12px">
                    <button class="btn sec" data-act="nav" data-v="settings">Privacy and settings</button>
                </div>
            </div>
        </div>`;
};
