views.asettings = function () {
    return `<h1>System settings</h1>
        <form class="card" data-form="sets">
            <label class="l" for="f_kw">Crisis keywords (comma separated)</label>
            <textarea class="in" id="f_kw" name="kw">${escapeHtml(db.settings.keywords.join(', '))}</textarea>
            ${field('Helpline text', 'helpline', 'text', `value="${escapeHtml(db.settings.helpline)}"`)}
            <button class="btn" type="submit" style="margin-top:12px">Save settings</button>
        </form>`;
};

forms.sets = function (d) {
    apiAction('PUT', '/api/settings', { keywords: d.kw, helpline: d.helpline }, () => {
        toast('Settings saved');
    });
};
