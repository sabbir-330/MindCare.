views.adminres = function () {
    return `<h1>Resources</h1>
        <div class="stack">
            <form class="card" data-form="resadd">
                <h2>Add resource</h2>
                ${field('Title', 'title', 'text', 'required')}
                ${field('Category', 'cat', 'text', 'required')}
                <label class="l" for="f_body">Content</label>
                <textarea class="in" id="f_body" name="body" required></textarea>
                <button class="btn" type="submit" style="margin-top:12px">Publish</button>
            </form>
            <div class="card">
                <h2>All resources</h2>${db.resources
                    .map(
                        (r) => `<div class="li">
            <span><strong>${escapeHtml(r.title)}</strong> <span class="chip gray">${escapeHtml(r.cat)}</span></span>
            <button class="btn danger sm" data-act="delres" data-id="${r.id}">Delete</button>
        </div>`
                    )
                    .join('')}
            </div>
        </div>`;
};

actions.delres = function (id) {
    apiAction('DELETE', `/api/resources/${id}`, undefined, () => {
        toast('Resource deleted');
        render();
    });
};

forms.resadd = function (d) {
    apiAction('POST', '/api/resources', { title: d.title, cat: d.cat, body: d.body }, () => {
        toast('Resource published');
        render();
    });
};
