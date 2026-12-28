/* Comments on the project page: shows the approved ones and sends new ones to the Google script
   in comments/Code.gs (CONFIG.COMMENTS_URL). Rahul approves each one in his private sheet first. */
(function () {
  var S = window.Sheet;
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
      $('comments').hidden = !d.comments.length;
      if (d.comments.length) window.cardStack($('comments-list'), d.comments.map(function (c) {
        return { text: c.comment, name: c.name, avatar: c.avatar, date: S.fmtDate(c.date) };
      }), 'comment');
    }).catch(function (err) { console.warn('Could not load comments:', err); }); // the form still shows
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
