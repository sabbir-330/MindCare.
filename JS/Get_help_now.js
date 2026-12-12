views.helpline = function () {
    return `<button type="button" class="backl" data-act="nav" data-v="home">&larr; Back to home</button>
        <h1>Get help now</h1>
        <div class="banner red"><strong>Immediate danger?</strong> Call 999 now.</div>
        <div class="card" style="margin-top:16px">
            <h3>Helpline</h3>
            <p>${escapeHtml(db.settings.helpline)}</p>
            <p class="muted">If you are not in danger but feel overwhelmed, you can chat with a counselor after creating an account.</p>
        </div>`;
};
