views.login = function () {
    const lr = state.p.lr || 'user';
    const ad = lr === 'admin';
    const tabs = `<div class="tabs3r">
            ${[
        ['user', 'User'],
        ['counselor', 'Counselor'],
        ['admin', 'Admin']
    ]
        .map(
            (x) =>
                `<button type="button" class="${lr === x[0] ? 'on' : ''}" data-act="lrole" data-v="${x[0]}">${x[1]}</button>`
        )
        .join('')}
        </div>`;

    return `<div class="lcard card"><button type="button" class="backl" data-act="nav" data-v="home">&larr; Back</button>
            <div class="lhead"><span class="lt sm">
                    ${icon('heart', '#1B3D7A')}
                </span>
                <h2>Welcome back</h2>
                <p class="muted" style="margin:0">Log in as ${ad ? 'an administrator' : lr === 'counselor' ? 'a counselor' : 'a user'}</p>
            </div>${tabs}${state.msg ? `<div class="banner grn">${escapeHtml(state.msg)}</div>` : ''}
            <form data-form="${ad ? 'adminlogin' : 'login'}">${field('Username or Email', 'username', 'text', 'autocomplete="username" placeholder="Your username or email" required')}
                ${field('Password', 'password', 'password', 'autocomplete="current-password" placeholder="Your password" required')}
                ${errorText()}<button class="btn" type="submit" style="margin-top:16px;width:100%">Log in</button>
            </form>
            ${ad ? '' : `<div class="lfoot">
            <button class="lnk" data-act="nav" data-v="forgot">Forgot password?</button>
            <button class="lnk" data-act="toreg" data-v="${lr}">Create account</button>
        </div>`}
        </div>`;
};

views.adminlogin = function () {
    state.p.lr = 'admin';

    return views.login();
};

actions.lrole = function (id, v) {
    state.p = { lr: v };
    state.err = '';
    state.msg = '';
    render();
};
