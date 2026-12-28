/* Comments on the project page: shows the approved ones and sends new ones to the Google script
   in comments/Code.gs (CONFIG.COMMENTS_URL). Rahul approves each one in his private sheet first. */
(function () {
  var S = window.Sheet, esc = S.esc;
  var $ = function (id) { return document.getElementById(id); };
  var url = String((window.CONFIG || {}).COMMENTS_URL || '').trim();
  var on = /^https?:\/\//i.test(url);
  var item = null, box = $('comment-box');

  var fields = {
    comment: { el: $('c-comment'), check: function (v) { return v ? '' : 'Please write a comment.'; } },
    name: { el: $('c-name'), check: function (v) { return v ? '' : 'Please enter your name.'; } },
    email: { el: $('c-email'), check: function (v) {
      return !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Please enter a valid email address, or leave this empty.';
    } }
  };
  function value(key) { return fields[key].el.value.trim(); }

  // Checks one field, shows or clears its message, returns true if it is fine.
  function checkField(key) {
    var f = fields[key], msg = f.check(value(key)), err = $(f.el.id + '-error');
    err.textContent = msg;
    err.hidden = !msg;
    if (msg) f.el.setAttribute('aria-invalid', 'true'); else f.el.removeAttribute('aria-invalid');
    return !msg;
  }

  // The script's answer as an object; gives up after 15 seconds.
  function ask(address, options) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(address, Object.assign({ signal: ctl.signal }, options))
      .then(function (res) { return res.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  function load() {
    ask(url + '?id=' + encodeURIComponent(item.id)).then(function (d) {
      $('comments-list').innerHTML = d.comments.map(function (c) {
        return '<li class="comment"><p class="comment-text">' + esc(c.comment) + '</p>' +
          '<button class="comment-more" type="button" aria-expanded="false" hidden>Read more</button>' +
          '<p class="comment-by">' + window.avatarSvg(c.avatar) + '<strong>' + esc(c.name) + '</strong> <span class="label">' + esc(S.fmtDate(c.date)) + '</span></p></li>';
      }).join('');
      $('comments').hidden = !d.comments.length;
      if (d.comments.length) stack();
    }).catch(function (err) { console.warn('Could not load comments:', err); }); // the form still shows
  }

  // The comments as cards: the current one large in the middle, the others smaller behind it on both sides.
  // Swipe, use the arrows or click a side to switch. The middle card tilts toward the mouse.
  function stack() {
    var list = $('comments-list'), cards = Array.from(list.children), n = cards.length;
    var top = 0, startX = null, dx = 0;
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --o is a card's place: 0 in the middle, minus to the left, plus to the right; two show on each side.
    // Setting cssText also clears any swipe or tilt.
    function draw() {
      list.style.cssText = '';
      cards.forEach(function (c, i) {
        var k = (i - top + n) % n, o = k > n / 2 ? k - n : k, far = Math.abs(o);
        var hidden = far > 2 || (n > 2 && far === n / 2); // with an even number, the last one has no partner on the other side
        c.style.cssText = '--o:' + Math.max(-2, Math.min(2, o)) + ';--far:' + Math.min(far, 2) + ';z-index:' + (n - far) + ';opacity:' + (hidden ? 0 : 1);
        c.inert = k > 0;
      });
      var count = (top + 1) + ' of ' + n;
      if ($('cs-count').textContent !== count) $('cs-count').textContent = count; // screen readers announce every change
    }
    function go(step) { top = (top + step + n) % n; draw(); }
    $('cs-next').addEventListener('click', function () { go(1); });
    $('cs-prev').addEventListener('click', function () { go(-1); });
    ['cs-prev', 'cs-next', 'cs-count'].forEach(function (id) { $(id).hidden = n < 2; });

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
    list.parentNode.addEventListener('click', function (e) {
      if (n < 2 || e.target !== list.parentNode) return;
      var r = list.getBoundingClientRect();
      if (e.clientY < r.bottom) go(e.clientX < r.left ? -1 : 1);
    });

    // "Read more" only on comments that are cut short at this width.
    function fit() {
      cards.forEach(function (c) {
        var text = c.querySelector('.comment-text');
        if (!text.classList.contains('is-open')) c.querySelector('.comment-more').hidden = text.scrollHeight <= text.clientHeight + 1;
      });
    }
    list.addEventListener('click', function (e) {
      var more = e.target.closest('.comment-more');
      if (!more) return;
      var open = more.parentNode.querySelector('.comment-text').classList.toggle('is-open');
      more.textContent = open ? 'Show less' : 'Read more';
      more.setAttribute('aria-expanded', open);
    });
    addEventListener('resize', fit);
    document.fonts.ready.then(fit);
    draw();
    fit();
  }

  function send(e) {
    e.preventDefault();
    var bad = Object.keys(fields).filter(function (key) { return !checkField(key); });
    if (bad.length) return fields[bad[0]].el.focus();

    var btn = $('c-send'), notice = $('c-notice');
    notice.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Posting…';
    // Sent as plain text: Google scripts cannot answer the extra check browsers make before sending JSON.
    ask(url, { method: 'POST', body: JSON.stringify({
      id: item.id, project: item.title, name: value('name'), email: value('email'), comment: value('comment'), website: $('c-website').value
    }) }).then(function (d) {
      if (!d.ok) throw new Error('The comment was refused');
      $('comment-form').hidden = true;
      $('c-done').hidden = false;
      $('c-done').focus();
    }).catch(function (err) {
      console.warn(err);
      notice.textContent = 'Sorry, that didn\'t post. Please try again.'; // what they typed stays in the form
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = 'Post comment';
    });
  }

  window.Comments = {
    on: on,
    // Called on every redraw of the page: puts the form back under the key facts, with anything typed still in it.
    start: function (it) {
      if (!on) return;
      document.querySelector('.detail-body').appendChild(box);
      if (item) return;
      item = it;
      box.hidden = false;
      $('comment-form').addEventListener('submit', send);
      Object.keys(fields).forEach(function (key) { // a field marked wrong is checked again as it is corrected
        fields[key].el.addEventListener('input', function () { if (fields[key].el.hasAttribute('aria-invalid')) checkField(key); });
      });
      load();
    }
  };
})();
