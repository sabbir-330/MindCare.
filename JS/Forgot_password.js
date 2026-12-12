views.forgot = function () {
    if (state.p.fstep === 2) {
        const m = state.p.femail.replace(/^(.{2}).*(@.*)$/, '$1***$2');

        return `<div class="lcard card"><button type="button" class="backl" data-act="nav" data-v="forgot">&larr; Back</button>
                <h2>Check your email</h2>
                <p class="muted">We sent a 6-digit code to ${escapeHtml(m)}.</p>
                <form data-form="forgot2">
                    ${field('6-digit code', 'code', 'text', 'inputmode="numeric" maxlength="6" placeholder="6-digit code" autocomplete="one-time-code" required')}
                    ${field('New password', 'password', 'password', 'minlength="6" placeholder="At least 6 characters" autocomplete="new-password" required')}
                    ${errorText()}<button class="btn" type="submit" style="margin-top:16px;width:100%">Reset password</button>
                </form>
            </div>`;
    }

    return `<div class="lcard card">
            <h2>Reset password</h2>
            <p class="muted">Enter the email you used to sign up. We will send you a code.</p>
            <form data-form="forgot">
                ${field('Email', 'email', 'email', 'placeholder="you@gmail.com" autocomplete="email" required')}
                ${errorText()}<button class="btn" type="submit" style="margin-top:16px;width:100%">Send code</button>
            </form>
            <p class="small" style="text-align:center;margin-top:12px"><button class="lnk" style="padding:0;text-decoration:underline" data-act="tologin" data-v="user">Back to log in</button></p>
        </div>`;
};

forms.forgot = function (d) {
    const email = (d.email || '').trim().toLowerCase();

    apiForm('POST', '/api/forgot', { email }, (res) => {
        state.p = { fstep: 2, femail: email };
        render();
    });
};

forms.forgot2 = function (d) {
    apiForm(
        'POST',
        '/api/reset-password',
        { email: state.p.femail, code: String(d.code || '').trim(), password: d.password },
        (res) => {
            state.view = 'login';
            state.p = { lr: res.role === 'counselor' ? 'counselor' : 'user' };
            state.msg = 'Password updated. Please log in.';
            render();
        }
    );
};
