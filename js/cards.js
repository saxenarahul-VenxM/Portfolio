/* Cards that switch: the current one large in the middle, the others smaller behind it on both sides.
   cardStack(box, cards, noun) draws them in box: comments on project pages, and the testimonials on every page. */
(function () {
  var S = window.Sheet, esc = S.esc;

  // cards: [{ text, name, avatar, detail, link, date }], plain text from a sheet. noun names one card for screen readers.
  // Swipe, use the arrows or click a side to switch. The middle card tilts toward the mouse.
  window.cardStack = function (box, cards, noun) {
    function arrow(cls, word, sign) {
      return '<button class="btn btn-gold btn-sign ' + cls + '" type="button" aria-label="' + word + ' ' + noun + '" title="' + word + '"><span aria-hidden="true">' + sign + '</span></button>';
    }
    box.innerHTML = '<div class="stack">' + arrow('stack-prev', 'Previous', '←') + '<ul class="stack-list">' + cards.map(function (c) {
      var name = esc(c.name), url = S.safeUrl(c.link);
      if (name && /^https?:/i.test(url)) name = '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" draggable="false">' + name + '</a>';
      return '<li class="stack-card"><p class="stack-text">' + esc(c.text) + '</p>' +
        '<button class="stack-more" type="button" aria-expanded="false" hidden>Read more</button>' +
        '<div class="stack-by">' + window.avatarSvg(c.avatar) + '<p><strong>' + name + '</strong>' + (c.detail ? '<span>' + esc(c.detail) + '</span>' : '') + '</p>' +
        (c.date ? '<span class="label">' + esc(c.date) + '</span>' : '') + '</div></li>';
    }).join('') + '</ul>' + arrow('stack-next', 'Next', '→') + '<p class="stack-count label" aria-live="polite"></p></div>';
    var stack = box.firstChild, list = stack.querySelector('ul');
    var prev = stack.querySelector('.stack-prev'), next = stack.querySelector('.stack-next'), count = stack.querySelector('.stack-count');
    cards = Array.from(list.children);
    var n = cards.length;
    list.classList.toggle('can-swipe', n > 1);
    // Fewer than five cards leave gaps at the sides: empty boxes fill them, behind the real cards.
    if (n < 5) list.insertAdjacentHTML('beforeend', [-2, -1, 1, 2].map(function (o) {
      return '<li class="stack-card" aria-hidden="true" style="--o:' + o + ';--far:' + Math.abs(o) + ';z-index:' + (2 - Math.abs(o)) + '"></li>';
    }).join(''));
    var top = 0, startX = null, dx = 0;
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --o is a card's place: 0 in the middle, minus to the left, plus to the right; two show on each side.
    // Setting cssText also clears any swipe or tilt.
    function draw() {
      list.style.cssText = '';
      cards.forEach(function (c, i) {
        var k = (i - top + n) % n, o = k > n / 2 ? k - n : k, far = Math.abs(o);
        var hidden = far > 2 || (n > 2 && far === n / 2); // with an even number, the last one has no partner on the other side
        c.style.cssText = '--o:' + Math.max(-2, Math.min(2, o)) + ';--far:' + Math.min(far, 2) + ';z-index:' + (n - far + 2) + ';opacity:' + (hidden ? 0 : 1);
        c.inert = k > 0;
      });
      var text = (top + 1) + ' of ' + n;
      if (count.textContent !== text) count.textContent = text; // screen readers announce every change
    }
    function go(step) { top = (top + step + n) % n; draw(); }
    next.addEventListener('click', function () { go(1); });
    prev.addEventListener('click', function () { go(-1); });
    [prev, next, count].forEach(function (el) { el.hidden = n < 2; });

    list.addEventListener('pointerdown', function (e) { dx = 0; if (n > 1 && e.button === 0) startX = e.clientX; });
    list.addEventListener('pointermove', function (e) {
      var s = cards[top].style;
      if (startX !== null) {
        dx = e.clientX - startX;
        if (Math.abs(dx) < 6) return; // still a click, on "Read more" for example
        list.setPointerCapture(e.pointerId);
        list.classList.add('is-dragging');
        list.style.setProperty('--x', dx / 2 + 'px'); // all the cards follow
        if (!calm) s.setProperty('--ry', Math.max(-20, Math.min(20, dx / 10)) + 'deg');
      } else if (e.pointerType === 'mouse' && !calm) {
        var r = list.getBoundingClientRect();
        s.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 16 + 'deg');
        s.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 12 + 'deg');
      }
    });
    function release(e) {
      list.classList.remove('is-dragging');
      var swiped = startX !== null && e.type === 'pointerup' && Math.abs(dx) > 60;
      startX = null;
      if (swiped) go(dx < 0 ? 1 : -1);
      else if (e.type !== 'pointerup' || dx) draw();
    }
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { list.addEventListener(t, release); });

    // A click on the cards at either side brings the next one from there to the middle.
    stack.addEventListener('click', function (e) {
      if (n < 2 || e.target !== stack) return;
      var r = list.getBoundingClientRect();
      if (e.clientY < r.bottom) go(e.clientX < r.left ? -1 : 1);
    });

    // "Read more" only on cards whose text is cut short at this width.
    function fit() {
      cards.forEach(function (c) {
        var text = c.querySelector('.stack-text');
        if (!text.classList.contains('is-open')) c.querySelector('.stack-more').hidden = text.scrollHeight <= text.clientHeight + 1;
      });
    }
    list.addEventListener('click', function (e) {
      var more = e.target.closest('.stack-more');
      if (!more) return;
      var open = more.parentNode.querySelector('.stack-text').classList.toggle('is-open');
      more.textContent = open ? 'Show less' : 'Read more';
      more.setAttribute('aria-expanded', open);
    });
    addEventListener('resize', fit);
    document.fonts.ready.then(fit);
    draw();
    fit();
  };

  /* ---------- Testimonials ("What people say"): above the footer on every page (on Home, above "Want the full story?"), from the sheet's
     Testimonials tab, then the project comments marked Everywhere in the comments sheet ---------- */
  var section = document.createElement('section');
  section.id = 'testimonials';
  section.className = 'wrap section';
  section.setAttribute('aria-labelledby', 'testimonials-title');
  section.hidden = true;
  section.innerHTML = '<div class="section-head"><h2 id="testimonials-title">What people say</h2></div><div></div>';
  (document.getElementById('full-story') || document.querySelector('.site-footer')).before(section);

  function order(r) { var o = S.num(r.Order); return o === null ? Infinity : o; }
  var quotes = [], comments = [];
  function draw() {
    var cards = quotes.concat(comments);
    section.hidden = !cards.length;
    if (cards.length) window.cardStack(section.lastChild, cards, 'testimonial');
  }
  S.watch(['Testimonials'], function (d) {
    quotes = d.Testimonials.filter(function (r) { return S.isYes(r.Show) && r.Quote; })
      .sort(function (a, b) { return order(a) === order(b) ? 0 : order(a) - order(b); })
      .map(function (r) {
        return { text: r.Quote, name: r.Name, link: r.Link, avatar: r.Avatar, detail: [r['Role / Relationship'], r.Organization].filter(Boolean).join(', ') };
      });
    draw();
  }, function (err) { console.warn(err); });

  var url = String((window.CONFIG || {}).COMMENTS_URL || '').trim();
  var here = new URLSearchParams(location.search).get('id'); // this project's own comments are already on its page
  if (/^https?:/i.test(url)) fetch(url).then(function (res) { return res.json(); }).then(function (d) {
    comments = d.comments.filter(function (c) { return c.id !== here; }).map(function (c) {
      return { text: c.comment, name: c.name, avatar: c.avatar, detail: 'Comment on ' + c.project };
    });
    if (comments.length) draw();
  }).catch(function (err) { console.warn('Could not load comments:', err); }); // the testimonials still show
})();
