/* Home page: identity, newest item, featured cards, research-calls ticker, latest work. */
(function () {
  var S = window.Sheet, esc = S.esc;
  var $ = function (id) { return document.getElementById(id); };

  var card = UI.card; // shared card markup lives in ui.js

  // Sheet values replace the wording already in the page, only where they differ (so nothing flashes).
  function setText(el, value) { if (value && el.textContent !== value) el.textContent = value; }
  // Headline in the sheet: "Course | Main line": the course sits beside the name, the main line is the big heading.
  function renderIdentity(a) {
    var parts = (a.Headline || '').split('|').map(function (p) { return p.trim(); }).filter(Boolean);
    setText($('eyebrow'), [a.Name || 'Rahul Saxena'].concat(parts.length > 1 ? parts[0] : []).join(' · '));
    setText($('hero-name'), parts[1] || parts[0]);
    setText($('open-to'), a['Open To']);
  }

  // The newest item, as a large card whose picture sits in a browser window.
  function renderNewest(item) {
    $('hero-latest').innerHTML = item ? card(item, ' hero-card') : '';
    var shot = $('hero-latest').querySelector('.shot'), url = item ? S.safeUrl(item.row.Link) : '';
    if (shot && /^https?:/i.test(url)) shot.insertAdjacentHTML('beforebegin', '<span class="win-bar" aria-hidden="true">' + esc(url.split('/')[2]) + '</span>');
  }

  function tickerItems(calls, hidden) {
    return '<ul' + (hidden ? ' aria-hidden="true"' : '') + '>' + calls.map(function (i) {
      var r = i.row, c = S.call(r.Recommendation), up = S.fmtPct(S.upside(r)), tp = S.fmtINR(r['Target Price']);
      return '<li><a href="' + esc(i.href) + '"' + (hidden ? ' tabindex="-1"' : '') + '>' +
        '<span class="co">' + esc(r.Company || i.title) + '</span>' +
        (c ? '<span class="' + c.cls + '"><span aria-hidden="true">' + c.icon + '</span> ' + c.word + '</span>' : '') +
        (tp ? '<span class="tp">' + esc(tp) + '</span>' : '') +
        (up ? '<span class="' + (c ? c.cls : '') + '">' + esc(up) + '</span>' : '') +
        '</a></li>';
    }).join('') + '</ul>';
  }

  function renderTicker(items) {
    var calls = items.filter(function (i) { return i.tab === 'Research'; }).sort(S.byFeatured).slice(0, 12);
    var box = $('ticker');
    if (calls.length < 5) { box.hidden = true; return; }
    var track = box.querySelector('.ticker-track');
    track.innerHTML = tickerItems(calls) + tickerItems(calls, true);
    track.style.setProperty('--dur', calls.length * 6 + 's');
    var btn = box.querySelector('.ticker-toggle');
    if (btn.dataset.ready) { box.hidden = false; return; } // redraw with fresh data: the button already works
    btn.dataset.ready = '1';
    btn.addEventListener('click', function () {
      var paused = box.querySelector('.ticker').classList.toggle('paused');
      btn.textContent = paused ? 'Play' : 'Pause';
      btn.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' research calls ticker');
    });
    box.hidden = false;
  }

  // One section per kind of work, each with its three newest items and a link to the full filtered list.
  // Kinds with no items are left out.
  var TYPE_SECTIONS = [['research', 'Research reports'], ['models', 'Models'], ['dashboards', 'Dashboards'],
                       ['articles', 'Articles'], ['other', 'Other work']];
  function renderByType(items) {
    $('by-type').innerHTML = TYPE_SECTIONS.map(function (t) {
      var list = items.filter(function (i) { return S.filterType(i) === t[0]; }).sort(S.byNewest);
      if (!list.length) return '';
      return '<section class="wrap section" aria-labelledby="type-' + t[0] + '-h">' +
        '<div class="section-head"><h2 id="type-' + t[0] + '-h">' + t[1] + ' <span class="label type-count">' + list.length + '</span></h2>' +
        '<a class="text-link" href="projects.html?type=' + t[0] + '">See all ' + list.length + ' →</a></div>' +
        '<div class="grid-3">' + list.slice(0, 3).map(function (i) { return card(i, ' reveal'); }).join('') + '</div>' +
        '</section>';
    }).join('');
  }

  S.watch(['Research', 'Projects', 'Articles', 'About'], function (d) {
    renderIdentity(S.aboutMap(d.About));

    var all = S.workItems(d).sort(S.byNewest), newest = all[0], latest = all.slice(1, 4);
    renderNewest(newest);
    // Latest work is strictly by Date. Featured then shows ticked items that are not already above it.
    $('latest-list').innerHTML = latest.length ? latest.map(function (i) { return card(i); }).join('')
      : newest ? '' : '<p class="panel notice">New work is being added. Please check back soon.</p>';

    renderTicker(all);

    var featured = all.filter(function (i) { return i.featured && i !== newest && latest.indexOf(i) < 0; }).sort(S.byFeatured).slice(0, 3);
    $('featured-list').innerHTML = featured.map(function (i) { return card(i, ' reveal'); }).join('');
    $('featured').hidden = !featured.length;
    renderByType(all);
    UI.reveal();
  }, function (err) {
    console.warn(err);
    $('hero-latest').innerHTML = '';
    $('latest-list').innerHTML = '<p class="panel notice">Content is loading slowly. Please refresh.</p>';
    UI.reveal();
  });
})();
