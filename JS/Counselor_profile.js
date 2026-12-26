views.cprofile = function () {
    const u = currentUser();

    return `<h1>My Profile</h1>
        <form class="card" data-form="profile">
            ${field('Display name', 'name', 'text', `required value="${escapeHtml(u.name)}"`)}
            ${field('Specialty', 'spec', 'text', `required value="${escapeHtml(u.spec)}"`)}
            ${field('Qualification', 'qual', 'text', `value="${escapeHtml(u.qual || '')}"`)}
            ${field('Years of experience', 'exp', 'number', `min="0" max="60" value="${escapeHtml(u.exp === undefined ? '' : u.exp)}"`)}
            <label class="l" for="f_bio">Short bio</label>
            <textarea class="in" id="f_bio" name="bio">${escapeHtml(u.bio || '')}</textarea>
            ${errorText('profile')}
            <button class="btn" type="submit" style="margin-top:12px">Save profile</button>
        </form>
        <div style="margin-top:16px">
            ${passwordCard()}
        </div>
        <div class="card" style="margin-top:16px">
            <h2>Delete account</h2>
            <p class="muted">Permanently remove your counselor account, your slots, bookings and chats.</p>
            <button class="btn danger" data-act="askdelcounselor">Delete my account</button>
        </div>`;
};

actions.askdelcounselor = function () {
    state.modal = {
        title: 'Delete your counselor account?',
        body: `<div class="banner red">Warning: this cannot be undone.</div>
            <p>Your account, free slots and chats will be deleted. Open bookings will be cancelled and those users will get a notice.</p>`,
        actions: [
            { label: 'Cancel', act: 'closemodal', cls: 'sec' },
            { label: 'Delete', act: 'dodelcounselor', cls: 'warn' }
        ]
    };
    render();
};

actions.dodelcounselor = function () {
    apiAction('DELETE', '/api/counselor-account', undefined, () => {
        setToken('');
        state.uid = null;
        state.modal = null;
        state.hist = [];
        go('home');
        toast('Your account was deleted');
    });
};

forms.profile = function (d) {
    apiForm(
        'PUT',
        '/api/profile',
        { name: d.name, spec: d.spec, qual: d.qual || '', exp: d.exp, bio: d.bio },
        () => {
            toast('Profile saved');
            render();
        }
    );
};
