views.counselors = function () {
    const f = state.p.f || '';
    const all = activeCounselors();
    const specs = [];

    all.forEach((c) => {
        if (specs.indexOf(c.spec) < 0) {
            specs.push(c.spec);
        }
    });

    const list = all.filter((c) => !f || c.spec === f);

    return `<h1>Counselors</h1>
        <label class="l" for="flt">Filter by specialty</label>
        <select class="in" id="flt" data-filter style="max-width:300px"><option value="">All</option>${specs.map((s) => `<option ${s === f ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}</select>
        <div class="grid" style="margin-top:16px">
            ${
        list.length
            ? list
                  .map(
                      (c) =>
                          `<div class="card cc">
                                  <div class="cch">
                                      <span class="ccav">
                                          ${escapeHtml(
                              (c.name || 'C')
                                  .replace(/^Dr\.?\s*/, '')
                                  .slice(0, 2)
                                  .toUpperCase()
                          )}
                                      </span>
                                      <div>
                                          <h3>${escapeHtml(c.name)}</h3>
                                          <span class="chip">${escapeHtml(c.spec)}</span>
                                      </div>
                                  </div>${qualificationLine(c) ? `<p class="small" style="margin:8px 0 0">${qualificationLine(c)}</p>` : ''}
                                  <p class="muted" style="margin-top:8px">${escapeHtml(c.bio)}</p>
                                  <p style="margin:10px 0 14px"><span class="cslot">
                                      <i></i>
                                      ${freeSlots(c.id).length} free slots
                                  </span></p>
                                  <div class="row">
                                      <button class="btn sm" data-act="book" data-id="${c.id}">
                                          ${buttonIcon('cal')}View and book
                                      </button>
                                      <button class="btn sec sm" data-act="chatwith" data-id="${c.id}">
                                          ${buttonIcon('chat')}Chat
                                      </button>
                                  </div>
                              </div>`
                  )
                  .join('')
            : '<p class="muted">No counselors match.</p>'
    }
        </div>`;
};

actions.book = function (id) {
    go('book', { cid: id });
};
