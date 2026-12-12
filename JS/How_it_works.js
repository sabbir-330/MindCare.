views.about = function () {
    return `<button type="button" class="backl" data-act="nav" data-v="home">&larr; Back to home</button>
        <h1>How it works</h1>
        <div class="grid">
            <div class="card"><span class="chip">Step 1</span>
                <h3 style="margin-top:8px">Sign up with a username</h3>
                <p class="muted">Use your email to sign in. Others only see your username.</p>
            </div>
            <div class="card"><span class="chip">Step 2</span>
                <h3 style="margin-top:8px">Check in daily</h3>
                <p class="muted">Log your mood in one tap and watch your trend.</p>
            </div>
            <div class="card"><span class="chip">Step 3</span>
                <h3 style="margin-top:8px">Talk to a counselor</h3>
                <p class="muted">Chat or book a session when you feel ready.</p>
            </div>
        </div>`;
};
