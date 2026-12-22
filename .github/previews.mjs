// Finds a preview picture for every shown Projects and Articles link in the sheet and writes data/previews.js.
// Uses the page's own share picture (og:image); if it has none, takes a screenshot. Run by workflows/previews.yml.
import fs from 'node:fs';
import vm from 'node:vm';

const OUT = 'data/previews.js', DIR = 'assets/previews', PREFIX = 'window.PREVIEWS = ';
const today = new Date().toISOString().slice(0, 10);
const UA = { 'user-agent': 'link-preview (like Twitterbot)' }; // Streamlit gives its share picture only to preview bots

// The site's own config and CSV reader, so both always agree on what is in the sheet.
const window = {};
vm.runInNewContext(fs.readFileSync('js/config.js', 'utf8') + '\n' + fs.readFileSync('js/sheet.js', 'utf8'), { window });
const S = window.Sheet;

const get = (url) => fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });

async function links() {
  const out = new Set();
  for (const tab of ['Projects', 'Articles']) {
    const res = await get(window.CONFIG.SHEET_URLS[tab]);
    if (!res.ok) throw new Error(tab + ' tab returned ' + res.status);
    const rows = S.toObjects(S.parseCSV(await res.text()));
    if (!rows.length || !('Link' in rows[0])) throw new Error(tab + ' tab came back empty'); // never wipe good previews
    rows.filter((r) => S.isYes(r.Show) && /^https?:/i.test(r.Link)).forEach((r) => out.add(r.Link));
  }
  return [...out];
}

async function shareImage(link, html) {
  if (!html) {
    const res = await get(link);
    if (!res.ok) return '';
    html = await res.text();
  }
  const tag = html.match(/<meta[^>]+(?:property|name)=["']og:image["'][^>]*>/i);
  const src = tag && tag[0].match(/content=["']([^"']+)["']/i);
  if (!src) return '';
  const url = new URL(src[1].replace(/&amp;/g, '&'), link).href;
  const img = await get(url);
  return img.ok && /^image\//.test(img.headers.get('content-type') || '') ? url : '';
}

// Substack refuses article pages to GitHub's servers (403), so its public feed, which lists each article's picture, is the backup.
let feeds = {};
async function feedImage(link) {
  const feed = new URL('/feed', link).href;
  const xml = await (feeds[feed] ??= get(feed).then((r) => (r.ok ? r.text() : '')));
  const item = xml.split('<item>').slice(1).find((i) => i.includes('<link>' + link.split(/[?#]/)[0] + '</link>'));
  const src = item && item.match(/<enclosure[^>]+url="([^"]+)"/);
  if (!src) return '';
  const url = src[1].replace(/&amp;/g, '&'); // full size, up to 3 MB: ask Substack's image server for a card-sized copy
  const small = 'https://substackcdn.com/image/fetch/w_1200,h_675,c_fill,f_jpg,q_auto:good,g_auto/' +
    (url.includes('/image/fetch/') ? url.slice(url.lastIndexOf('/') + 1) : encodeURIComponent(url));
  return (await get(small)).ok ? small : url;
}

// For pages a plain request can't read, or that have no share picture.
let browser;
async function fromBrowser(link) {
  browser ??= import('playwright-core').then((p) => p.chromium.launch({ channel: 'chrome' }));
  const page = await (await browser).newPage({ viewport: { width: 1280, height: 720 }, timezoneId: 'Asia/Kolkata' });
  try {
    const res = await page.goto(link, { waitUntil: 'commit', timeout: 30000 });
    if (!res || !res.ok()) throw new Error('page returned ' + (res && res.status())); // e.g. a switched-off site: don't picture its error page
    await page.waitForLoadState('load', { timeout: 25000 }).catch(() => {}); // a slow page is pictured as far as it got
    await page.waitForTimeout(5000); // let opening animations finish
    const shared = await shareImage(link, await page.content()).catch(() => '');
    if (shared) return shared;
    const file = DIR + '/' + link.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '').slice(0, 80) + '.jpg';
    fs.mkdirSync(DIR, { recursive: true });
    await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
    return file;
  } finally { await page.close(); }
}

const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8').slice(PREFIX.length).replace(/;\s*$/, '')) : {};
const age = (p) => (Date.parse(today) - Date.parse(p.at)) / 864e5;
const all = await links();
// Pictures are refreshed weekly; a link that gave none is tried again the next day.
const due = all.filter((l) => !old[l] || age(old[l]) >= (old[l].img ? 7 : 1));
const found = Object.fromEntries(await Promise.all(due.map(async (link) => {
  try { return [link, await shareImage(link).catch(() => '') || await feedImage(link).catch(() => '') || await fromBrowser(link)]; }
  catch (e) { console.warn('No new picture for ' + link + ': ' + e.message.split('\n')[0]); return [link, '']; }
})));
if (browser) await (await browser).close();

const next = {};
for (const link of all) {
  const was = old[link];
  next[link] = link in found ? { img: found[link] || (was && was.img) || '', at: today } : was; // a failed refresh keeps the old picture
  if (link in found) console.log((next[link].img || 'none') + '  <-  ' + link);
}

// Screenshots of links no longer in the sheet
const used = new Set(Object.values(next).map((p) => p.img));
Object.values(old).forEach((p) => { if (p.img.startsWith(DIR + '/') && !used.has(p.img)) fs.rmSync(p.img, { force: true }); });

fs.writeFileSync(OUT, PREFIX + JSON.stringify(next, null, 1) + ';\n');
