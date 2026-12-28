/**
 * Project comments and Contact page messages. This runs in Google, inside the private comments sheet (Extensions > Apps Script).
 * The copy in this repo is for reference: after changing it, paste it there and deploy a new version (DEPLOY.md, "Comments").
 * Comments go in the first tab, messages in the "Messages" tab.
 * The line below limits the script to this one sheet.
 * @OnlyCurrentDoc
 */
var HEADINGS = ['Time', 'Project', 'Project ID', 'Name', 'Email', 'Comment', 'Show', 'Avatar'];
var MAX = { id: 300, project: 300, name: 60, email: 254, comment: 1000 };
var MESSAGE_MAX = { name: 100, email: 254, message: 2000 };

// The site sends a comment: check it, save it as hidden, email the owner.
// shortcut: no limit on how many comments one visitor sends, add one if spam gets past the hidden field
function doPost(e) {
  if (e.parameter.form === 'contact') return answer({ ok: saveMessage(e.parameter) });
  var c;
  try { c = JSON.parse(e.postData.contents); } catch (err) { return answer({ ok: false }); }
  if (c && c.website) return answer({ ok: true }); // hidden field filled in: a spam bot
  c = check(c, MAX);
  if (!c) return answer({ ok: false });

  var sheet = commentsSheet();
  if (!sheet.getLastRow()) sheet.appendRow(HEADINGS);
  // The apostrophe makes Sheets keep a cell as text, so "=..." cannot run as a formula.
  sheet.appendRow([new Date()].concat([c.project, c.id, c.name, c.email, c.comment].map(function (v) { return v && "'" + v; }), 'No'));

  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: 'New comment on ' + c.project,
      body: 'Name: ' + c.name + '\nEmail: ' + (c.email || 'Not given') + '\n\n' + c.comment +
        '\n\nTo show it on the site, set Show to Yes (project page only) or Everywhere (every page):\n' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
    });
  } catch (err) { console.error(err); } // the comment is already saved
  return answer({ ok: true });
}

// A message from the Contact page: save it, email the owner. It is never shown on the site.
function saveMessage(p) {
  if (p.website) return true; // hidden field filled in: a spam bot
  var m = check(p, MESSAGE_MAX);
  if (!m || !m.email) return false;

  var book = SpreadsheetApp.getActiveSpreadsheet(), sheet = book.getSheetByName('Messages');
  if (!sheet) sheet = book.insertSheet('Messages', book.getSheets().length); // last: comments stay the first tab
  if (!sheet.getLastRow()) sheet.appendRow(['Time', 'Name', 'Email', 'Message']);
  sheet.appendRow([new Date(), "'" + m.name, "'" + m.email, "'" + m.message]);

  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      replyTo: m.email,
      subject: 'Portfolio message from ' + m.name,
      body: m.message + '\n\nFrom: ' + m.name + ' (' + m.email + ')\nReply to this email to answer them.'
    });
  } catch (err) { console.error(err); } // the message is already saved
  return true;
}

// The site asks for one project's comments (Show is Yes or Everywhere) or, without an id, for the ones
// that go on every page (Show is Everywhere). Newest first, never the email.
function doGet(e) {
  var id = e.parameter.id;
  var list = commentsSheet().getDataRange().getValues().slice(1).filter(function (r) {
    var show = String(r[6]).trim().toLowerCase();
    return show === 'everywhere' ? !id || String(r[2]) === id : show === 'yes' && String(r[2]) === id;
  }).reverse().map(function (r) {
    return { id: String(r[2]), project: String(r[1]), name: String(r[3]), date: Utilities.formatDate(new Date(r[0]), 'Asia/Kolkata', 'yyyy-MM-dd'), comment: String(r[5]), avatar: String(r[7] || '') };
  });
  return answer({ comments: list });
}

// Trimmed values, or null if anything is missing, too long or not text.
function check(c, max) {
  if (!c) return null;
  var out = {};
  for (var key in max) {
    var v = c[key] == null ? '' : c[key];
    if (typeof v !== 'string') return null;
    v = v.trim();
    if (key !== 'comment' && key !== 'message') v = v.replace(/\s+/g, ' ');
    if (v.length > max[key] || (!v && key !== 'email')) return null;
    out[key] = v;
  }
  return !out.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email) ? out : null;
}

function commentsSheet() { return SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]; }

function answer(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
