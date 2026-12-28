// Checks comments/Code.gs with a stand-in for Google's services. Run: node comments/test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let rows, mails, mailFails, messages;
const sheet = {
  getLastRow: () => rows.length,
  // Like Google: a leading apostrophe means "keep as text" and is not part of the value.
  appendRow: (r) => rows.push(Array.from(r, (v) => (typeof v === 'string' && v[0] === "'" ? v.slice(1) : v))),
  getDataRange: () => ({ getValues: () => rows })
};
const messageSheet = { getLastRow: () => messages.length, appendRow: (r) => messages.push(Array.from(r)) };
const book = {
  getSheets: () => (messages ? [sheet, messageSheet] : [sheet]),
  getSheetByName: (n) => (n === 'Messages' && messages ? messageSheet : null),
  insertSheet: (n, at) => { assert.deepEqual([n, at], ['Messages', 1]); messages = []; return messageSheet; },
  getUrl: () => 'https://sheet'
};
const g = {
  SpreadsheetApp: { getActiveSpreadsheet: () => book },
  MailApp: { sendEmail: (m) => { if (mailFails) throw new Error('quota'); mails.push(m); } },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
  Utilities: { formatDate: (d) => d.toISOString().slice(0, 10) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
  console: { error() {} }
};
vm.runInNewContext(fs.readFileSync(new URL('./Code.gs', import.meta.url), 'utf8'), g);

const reset = () => { rows = []; messages = null; mails = []; mailFails = false; };
const raw = (contents) => JSON.parse(g.doPost({ parameter: {}, postData: { contents } }));
const good = { id: 'projects-a', project: 'A', name: 'Visitor', email: 'v@example.com', comment: 'Nice work' };
const post = (c) => raw(JSON.stringify({ ...good, ...c }));
const get = (id) => JSON.parse(g.doGet({ parameter: { id } })).comments;

// A good comment is saved as hidden and Rahul is told.
reset();
assert.deepEqual(post({}), { ok: true });
assert.deepEqual(rows[0], ['Time', 'Project', 'Project ID', 'Name', 'Email', 'Comment', 'Show', 'Avatar']);
assert.deepEqual(rows[1].slice(1), ['A', 'projects-a', 'Visitor', 'v@example.com', 'Nice work', 'No']);
assert.equal(mails.length, 1);
assert.deepEqual(get('projects-a'), []);

// Approved: only this project's, newest first, and never the email.
rows[1][6] = ' yes ';
rows[1][0] = new Date('2026-12-01T10:00:00Z');
post({ name: 'Second', comment: 'Later' });
rows[2][6] = 'Yes';
rows[2][7] = 'Beard';
rows[2][0] = new Date('2026-12-02T10:00:00Z');
assert.deepEqual(get('projects-a'), [
  { id: 'projects-a', project: 'A', name: 'Second', date: '2026-12-02', comment: 'Later', avatar: 'Beard' },
  { id: 'projects-a', project: 'A', name: 'Visitor', date: '2026-12-01', comment: 'Nice work', avatar: '' }
]);
assert.deepEqual(get('projects-b'), []);
assert.deepEqual(get(undefined), []);

// Everywhere: on its own project page and in the list for every page, but not on another project's page.
post({ id: 'projects-b', project: 'B', name: 'Third' });
rows[3][6] = 'Everywhere';
const names = (id) => get(id).map((c) => c.name);
assert.deepEqual(names('projects-a'), ['Second', 'Visitor']);
assert.deepEqual(names('projects-b'), ['Third']);
assert.deepEqual(names(undefined), ['Third']);
assert.equal(JSON.stringify(get(undefined)).includes('@'), false);

// Refused: nothing is saved.
reset();
for (const bad of [{ comment: '  ' }, { name: '' }, { id: '' }, { project: '' }, { email: 'nope' }, { comment: 'x'.repeat(1001) }, { name: 'x'.repeat(61) }, { comment: { a: 1 } }]) {
  assert.deepEqual(post(bad), { ok: false }, JSON.stringify(bad).slice(0, 60));
}
assert.deepEqual(raw('not json'), { ok: false });
assert.deepEqual(raw('null'), { ok: false });
assert.equal(rows.length, 0);

// Email is optional; 1000 characters is allowed.
assert.deepEqual(post({ email: '', comment: 'x'.repeat(1000) }), { ok: true });

// Spam bot filled the hidden field: looks fine, saves nothing.
reset();
assert.deepEqual(post({ website: 'spam' }), { ok: true });
assert.equal(rows.length, 0);

// Text that looks like a formula or a number is stored as text.
reset();
const seen = [];
const plain = sheet.appendRow;
sheet.appendRow = (r) => { seen.push(r); plain(r); };
post({ name: '007', comment: '=IMPORTXML("https://x")' });
sheet.appendRow = plain;
assert.equal(seen[1][3], "'007");
assert.equal(seen[1][5], '\'=IMPORTXML("https://x")');

// The email service fails: the comment is still saved.
reset();
mailFails = true;
assert.deepEqual(post({}), { ok: true });
assert.equal(rows.length, 2);

// A Contact page message: its own tab, an email that can be answered directly, never on the site.
reset();
const hello = { form: 'contact', name: 'Asha', email: 'asha@example.com', message: '=1+1\nSecond line' };
const send = (m) => JSON.parse(g.doPost({ parameter: { ...hello, ...m }, postData: { contents: 'form=contact' } }));
assert.deepEqual(send({}), { ok: true });
assert.deepEqual(messages[0], ['Time', 'Name', 'Email', 'Message']);
assert.deepEqual(messages[1].slice(1), ["'Asha", "'asha@example.com", "'=1+1\nSecond line"]);
assert.equal(mails[0].replyTo, 'asha@example.com');
assert.equal(rows.length, 0);
send({ message: 'x'.repeat(2000) });
assert.equal(messages.length, 3);
for (const bad of [{ name: ' ' }, { email: '' }, { email: 'nope' }, { message: '' }, { message: 'x'.repeat(2001) }]) assert.deepEqual(send(bad), { ok: false }, JSON.stringify(bad).slice(0, 60));
assert.deepEqual(send({ website: 'spam' }), { ok: true });
assert.equal(messages.length, 3);
mailFails = true;
assert.deepEqual(send({}), { ok: true });
assert.equal(messages.length, 4);

console.log('comments/Code.gs: all checks passed');
