views.register = function () {
    if (state.p.vstep === 2) {
        return verifyCard();
    }

    const c = state.p.role === 'counselor';

    return `<div style="max-width:${c ? '720' : '480'}px;margin:0 auto" class="card regc">
            <div class="rhead">
                <button type="button" class="backl" data-act="nav" data-v="login">&larr; Back</button>
                <h2>Create your account</h2>
                <span></span>
            </div>
            <div class="row">
                <button class="btn sm ${c ? 'sec' : ''}" data-act="role" data-v="student">I am a user</button>
                <button class="btn sm ${c ? '' : 'sec'}" data-act="role" data-v="counselor">I am a counselor</button>
            </div>
            <form data-form="register"><input type="hidden" name="role" value="${c ? 'counselor' : 'student'}">
                <div class="rgrid">
                    ${
                        c
                            ? `<div>
            ${field('Full name', 'name', 'text', 'placeholder="Your full name" required')}
        </div>
        <div>
            ${field('Specialty', 'spec', 'text', 'placeholder="For example Anxiety" required')}
        </div>
        <div>
            ${field('Qualification', 'qual', 'text', 'placeholder="For example MSc in Psychology" required')}
        </div>
        <div>
            ${field('Years of experience', 'exp', 'number', 'min="0" max="60" placeholder="0" required')}
        </div>`
                            : ''
                    }
                    <div>${field('Email', 'email', 'email', 'placeholder="you@gmail.com" autocomplete="email" required')}</div>
                    <div>
                        <label class="l" for="f_username">Username</label>
                        <input class="in" id="f_username" name="username" autocomplete="off" placeholder="4 to 15 letters, numbers or _" required>
                    </div>
                    <div>${field('Password', 'password', 'password', 'minlength="6" placeholder="At least 6 characters" autocomplete="new-password" required')}</div>
                </div>${errorText()}
                <button class="btn" type="submit" style="margin-top:8px;width:100%">
                    ${c ? 'Apply as counselor' : 'Create account'}
                </button>
            </form>
            ${c ? `<p class="small" style="margin-top:12px">Counselor accounts need admin approval before login.</p>` : ''}
        </div>`;
};

function verifyCard() {
    const m = String(state.p.vemail || '').replace(/^(.{2}).*(@.*)$/, '$1***$2');

    return `<div style="max-width:480px;margin:0 auto" class="card regc">
            <div class="rhead">
                <button type="button" class="backl" data-act="nav" data-v="register">&larr; Back</button>
                <h2>Check your email</h2>
                <span></span>
            </div>
            <p class="muted">We sent a 6-digit code to ${escapeHtml(m)}. Enter it to finish your account.</p>
            <form data-form="verify">
                ${field('6-digit code', 'code', 'text', 'inputmode="numeric" maxlength="6" placeholder="6-digit code" autocomplete="one-time-code" required')}
                ${errorText()}<button class="btn" type="submit" style="margin-top:16px;width:100%">Verify email</button>
            </form>
            <p class="small" style="text-align:center;margin-top:12px">Did not get it? Check spam, or
                <button class="lnk" style="padding:0;text-decoration:underline" data-act="resend">resend code</button>
            </p>
        </div>`;
}

forms.verify = function (d) {
    const code = String(d.code || '').trim();

    if (!/^\d{6}$/.test(code)) {
        state.err = 'Enter the 6-digit code from the email.';

        return render();
    }

    apiForm('POST', '/api/verify-email', { email: state.p.vemail, code }, (res) => {
        if (res.message) {
            state.view = 'login';
            state.p = { lr: 'counselor' };
            state.msg = `Email verified. ${res.message}`;
            render();

            return;
        }

        afterLogin();
    });
};

actions.resend = function () {
    apiAction('POST', '/api/resend-code', { email: state.p.vemail }, () => {
        state.err = '';
        toast('A new code was sent');
        render();
    });
};

actions.role = function (id, v) {
    state.p = { role: v };
    state.err = '';
    render();
};

forms.register = function (d) {
    const un = d.username.trim().toLowerCase();

    state.p = { role: d.role };

    if (!/^[a-z0-9_]{4,15}$/.test(un)) {
        state.err = 'Username must be 4 to 15 letters, numbers or underscore.';

        return render();
    }

    const em = (d.email || '').trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        state.err = 'Enter a valid email address.';

        return render();
    }

    if ((d.password || '').length < 6) {
        state.err = 'Password must be at least 6 characters.';

        return render();
    }

    const body = { role: d.role, username: un, email: em, password: d.password };

    if (d.role === 'counselor') {
        body.name = d.name;
        body.spec = d.spec;
        body.qual = d.qual || '';
        body.exp = d.exp;
    }

    apiForm('POST', '/api/register', body, (res) => {
        if (res.verify) {
            state.p = { role: d.role, vstep: 2, vemail: res.email };
            render();

            return;
        }

        if (d.role === 'counselor') {
            state.view = 'login';
            state.p = { lr: 'counselor' };
            state.msg = res.message;
            render();

            return;
        }

        afterLogin();
    });
};
