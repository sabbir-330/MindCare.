views.aprofile = function () {
    const u = currentUser();

    return `<h1>My Profile</h1>
        <div class="card" style="max-width:520px">
            <h2>Administrator</h2>
            <div class="kv">
                <span>Username</span>
                <b>${escapeHtml(u.username)}</b>
            </div>
            <div class="kv">
                <span>User ID</span>
                <b>${u.id}</b>
            </div>
            <div class="kv">
                <span>Role</span>
                <b>Admin</b>
            </div>
            <div class="kv">
                <span>Chat access</span>
                <b>None (privacy)</b>
            </div>
        </div>
        <div style="max-width:520px;margin-top:16px">
            ${passwordCard()}
        </div>`;
};
