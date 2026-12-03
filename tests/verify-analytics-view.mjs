/* Analytics > All Metrics > View (Tony's "Main dashboard RFI", Dec 2 2026).
 *
 * Production mode (no ?demo=1), a full office session, every server call
 * answered inside this test; nothing leaves the machine. Runs in WebKit and,
 * when it is installed, real Google Chrome.
 *
 * 1. Every View button in All Metrics opens a panel with a title.
 * 2. The panel lists the records that row counted: the number of rows in the
 *    panel equals the Current number for every count row, and the narrow rows
 *    (Aerial lift, Forklift, one form type, Total on record) list only theirs.
 * 3. The jobsite and date filters carry into the panel.
 * 4. A row with nothing behind it opens a clear "nothing" message that names
 *    the jobsite and dates, not an empty table.
 *
 * Needs PLAYWRIGHT_NODE_MODULES (playwright-webkit, playwright-core).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const req = createRequire(path.join(process.env.PLAYWRIGHT_NODE_MODULES || ROOT, 'noop.js'));
let webkit, chromium = null;
try { ({ webkit } = req('playwright-webkit')); } catch {
  console.log('Analytics View verification skipped (set PLAYWRIGHT_NODE_MODULES).'); process.exit(0);
}
try { ({ chromium } = req('playwright-core')); } catch { /* WebKit only */ }
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = process.env.SCREENSHOT_DIR || null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.webmanifest': 'application/json' };
const server = http.createServer((rq, rs) => {
  const p = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end(); }
  rs.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rs);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const SKEY = 'cs_session_greiner';

/* ---- real-shaped production data (made-up people) ----------------------- */
const IU = 'job-iu', PUR = 'job-purdue';
const now = new Date();
const atToday = (h) => { const d = new Date(now); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return isoLocal(d); };
const BUNDLE = {
  company: { id: 'co', name: 'Greiner Brothers' },
  jobs: [{ id: IU, job_number: 'C799-2025', name: 'IU Health Plaza G Med. Gas', status: 'active' },
         { id: PUR, job_number: 'C800-2025', name: 'Purdue Academic Bldg.', status: 'active' }],
  reports: [{ id: 'r1', job_id: PUR, imported: true, report_type: 'Safety Observation', report_date: daysAgo(20),
    inspector_name: 'Safety', defect_count: 2, s101: [{ title: 'Ladders', items: [
      { q: 'Ladder in good condition', result: 'FAIL' }, { q: 'Three points of contact', result: 'FAIL' },
      { q: 'Tied off', result: 'PASS' }] }] }],
  certs: [], workers: [], stats: [], docs: [], equipment: [], gc_templates: []
};
const FIELD = [
  { id: 'f1', form_type: 'jha', form_title: 'JHA (Task / Hazard / Control)', job_id: IU, job_name: 'IU Health Plaza G Med. Gas', job_number: 'C799-2025', inspector_name: 'Foreman A', submitted_at: atToday(7), has_defects: false, defect_count: 0 },
  { id: 'f2', form_type: 'hot_work_permit', form_title: 'Hot Work Permit', job_id: IU, job_name: 'IU Health Plaza G Med. Gas', job_number: 'C799-2025', inspector_name: 'Foreman A', submitted_at: atToday(8), has_defects: false, defect_count: 0 },
  { id: 'f3', form_type: 'hot_work_permit', form_title: 'Hot Work Permit', job_id: IU, job_name: 'IU Health Plaza G Med. Gas', job_number: 'C799-2025', inspector_name: 'Foreman B', submitted_at: atToday(9), has_defects: false, defect_count: 0 },
  { id: 'f4', form_type: 'aerial_platform', form_title: 'Aerial Platform Inspection', job_id: PUR, job_name: 'Purdue Academic Bldg.', job_number: 'C800-2025', inspector_name: 'Operator', submitted_at: atToday(7), has_defects: true, defect_count: 1, asset_id: 'SL-7' },
];
const FINDING_ACTIONS = { 'rf|r1|s101|0-1': { status: 'closed', action: 'Retrained the crew', closed_by: 'Tony', updated_at: now.toISOString() } };
const FIELD_USERS = { [IU]: [{ id: 'u1', name: 'Foreman A', role: 'field', form_keys: ['jha', 'hotwork', 'aerial', 'forklift'] }],
                      [PUR]: [{ id: 'u2', name: 'Operator', role: 'field', form_keys: ['hotwork', 'aerial'] }] };
const FULL = { ok: true, session: 'sess-full', expires_at: new Date(Date.now() + 864e5).toISOString(), user: 'Safety Manager (Test)', role: 'full', job_ids: [], company: 'Greiner Brothers' };
const RPC = {
  cs_portal_bundle: () => BUNDLE,
  cs_portal_field_inspections: () => FIELD,
  cs_portal_findings: () => FINDING_ACTIONS,
  cs_portal_incidents: () => [],
  cs_portal_job_field_users: (b) => FIELD_USERS[b.p_job_id] || [],
  cs_portal_job_docs: () => [],
  cs_portal_config: () => null,
  cs_portal_log: () => null,
};

const offMachine = [];
let checks = 0, failures = 0;
async function check(name, fn) {
  try { await fn(); checks++; console.log(`  ok  ${name}`); }
  catch (e) { failures++; console.log(`  FAIL ${name}\n       ${String(e.stack || e.message).split('\n').slice(0, 4).join('\n       ')}`); }
}
async function open(browser, url, { width = 1440, height = 900 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [SKEY, JSON.stringify(FULL)]);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route('**/*', (r) => {
    const u = r.request().url(), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const m = u.match(/supabase\.co\/rest\/v1\/rpc\/([a-z_]+)$/);
    if (m) {
      const f = RPC[m[1]];
      return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(f ? f(JSON.parse(r.request().postData() || '{}')) : []) });
    }
    if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com\/ajax\/libs\/jspdf\//.test(u)) return r.abort();
    offMachine.push(u); return r.abort();
  });
  await page.goto(BASE + url);
  return page;
}
// Tony's steps: Analytics, then All metrics.
async function allMetrics(p) {
  await p.waitForSelector('.an-grid.an-g3');
  await p.waitForFunction(() => !/Loading job assignments/.test(document.querySelector('#main').textContent));
  await p.click('[data-an="all"]');
  await p.waitForSelector('.am-g');
}
// Every row of All Metrics with a View button: group, metric, current value, index.
const viewRows = (p) => p.$$eval('#main .am-g', (gs) => {
  const out = [];
  gs.forEach((g) => g.querySelectorAll('tbody tr').forEach((tr) => {
    const b = tr.querySelector('button');
    if (!b) return;
    out.push({ group: g.querySelector('h3').textContent, metric: tr.cells[0].innerText.trim(),
               current: tr.cells[1].innerText.trim() });
  }));
  return out;
});
async function clickView(p, group, metric) {
  await p.evaluate(([g, m]) => {
    const grp = [...document.querySelectorAll('#main .am-g')].find((x) => x.querySelector('h3').textContent === g);
    const tr = [...grp.querySelectorAll('tbody tr')].find((r) => r.cells[0].innerText.trim() === m);
    tr.querySelector('button').click();
  }, [group, metric]);
  await p.waitForSelector('.drawer', { timeout: 2000 });
  return p.evaluate(() => {
    const d = document.querySelector('.drawer');
    return { title: d.querySelector('h3').textContent.trim(),
             sub: (d.querySelector('.drawer-hd .small') || {}).textContent || '',
             rows: d.querySelectorAll('.drawer-bd tbody tr').length,
             empty: (d.querySelector('.drawer-bd .empty') || {}).textContent || '',
             text: d.innerText };
  });
}
const closeDrawer = (p) => p.evaluate(() => document.querySelector('.drawer .x').click());

// Rows whose number is not a count of records (a rate, or a count of jobs, units or types).
const NOT_A_RECORD_COUNT = /^(Compliance rate|Form types used|Jobs with hot work|Units inspected)$/;
const BANNED = /demo|fixture|sample|toolbox|incident|near miss/i;

const engines = [['WebKit', () => webkit.launch()]];
if (chromium && fs.existsSync(CHROME)) engines.push(['Chrome', () => chromium.launch({ executablePath: CHROME })]);

for (const [engine, launch] of engines) {
  console.log(`${engine}:`);
  const browser = await launch();
  try {
    await check(`${engine}: every View in All Metrics opens the records that row counted`, async () => {
      const p = await open(browser, 'office.html#analytics');
      await allMetrics(p);
      const rows = await viewRows(p);
      assert.ok(rows.length >= 15, `expected the live View buttons, found ${rows.length}`);
      for (const r of rows) {
        const d = await clickView(p, r.group, r.metric);
        assert.ok(d.title.length > 0, `${r.group} > ${r.metric}: the panel has a title`);
        assert.ok(!BANNED.test(d.text), `${r.group} > ${r.metric}: panel says "${(d.text.match(BANNED) || [])[0]}"`);
        if (!NOT_A_RECORD_COUNT.test(r.metric) && /^\d+$/.test(r.current)) {
          assert.equal(d.rows, Number(r.current), `${r.group} > ${r.metric}: panel rows = Current (${r.current})`);
          if (Number(r.current) === 0) assert.ok(d.empty, `${r.group} > ${r.metric}: zero shows a message`);
        }
        await closeDrawer(p);
        assert.equal(await p.$('.drawer'), null, 'panel closes');
      }
      console.log(`       tested ${rows.length} View buttons: ${rows.map((r) => r.metric).join(', ')}`);
      assert.deepEqual(p.errors, []);
      await p.context().close();
    });

    await check(`${engine}: narrow rows list only their own records`, async () => {
      const p = await open(browser, 'office.html#analytics');
      await allMetrics(p);
      let d = await clickView(p, 'Hot Work', 'Permits submitted');
      assert.equal(d.rows, 2); assert.match(d.title, /Hot work permits/);
      assert.ok(!/Aerial|JHA/.test(d.text), 'hot work only');
      await closeDrawer(p);
      d = await clickView(p, 'Lift Inspections', 'Aerial lift');
      assert.equal(d.rows, 1); assert.match(d.text, /SL-7/);
      await closeDrawer(p);
      d = await clickView(p, 'Field Submissions', 'Hot Work Permit');
      assert.equal(d.rows, 2); assert.ok(!/Aerial|JHA \(/.test(d.text), 'that form type only');
      assert.match(d.text, /These are the records behind this number\./, 'row footer wording');
      await closeDrawer(p);
      // A rate opens every required day, each marked Completed or Missed.
      const req = (await viewRows(p)).find((r) => r.metric === 'Required submissions');
      d = await clickView(p, 'Daily Compliance', 'Compliance rate');
      assert.match(d.title, /Required daily submissions/);
      assert.equal(d.rows, Number(req.current), 'Compliance rate lists every required day');
      await closeDrawer(p);
      d = await clickView(p, 'Corrective Actions', 'Total on record');
      assert.equal(d.rows, 3, 'open and closed together');
      assert.match(d.text, /Closed/);
      await closeDrawer(p);
      if (SHOTS) {
        await clickView(p, 'Hot Work', 'Permits submitted');
        await p.screenshot({ path: path.join(SHOTS, `${engine}-view-hot-work.png`) });
      }
      assert.deepEqual(p.errors, []);
      await p.context().close();
    });

    await check(`${engine}: the jobsite and date filters carry into View; nothing to show says so plainly`, async () => {
      const p = await open(browser, 'office.html#analytics');
      await allMetrics(p);
      // Forklift: nothing this week on any job.
      let d = await clickView(p, 'Lift Inspections', 'Forklift');
      assert.equal(d.rows, 0);
      assert.match(d.empty, /^No forklift inspections at any jobsite this week\.$/, d.empty);
      await closeDrawer(p);
      // Purdue only: its aerial is there, IU's hot work is not.
      await p.selectOption('#an-job', PUR);
      await p.waitForSelector('.am-g');
      d = await clickView(p, 'Lift Inspections', 'Aerial lift');
      assert.equal(d.rows, 1);
      await closeDrawer(p);
      d = await clickView(p, 'Hot Work', 'Permits submitted');
      assert.equal(d.rows, 0);
      assert.match(d.empty, /^No hot work permits at Purdue Academic Bldg\. this week\.$/, d.empty);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${engine}-view-empty.png`) });
      await closeDrawer(p);
      // Last week: the records are all from today, so every count row is 0.
      await p.selectOption('#an-job', '');
      await p.selectOption('#an-range', 'last');
      await p.waitForSelector('.am-g');
      d = await clickView(p, 'Field Submissions', 'Total submissions');
      assert.equal(d.rows, 0);
      assert.match(d.empty, /^No field submissions at any jobsite last week\.$/, d.empty);
      await closeDrawer(p);
      assert.deepEqual(p.errors, []);
      await p.context().close();
    });

    await check(`${engine}: the Visual Dashboard cards still open their records`, async () => {
      const p = await open(browser, 'office.html#analytics');
      await p.waitForSelector('.an-grid.an-g3');
      await p.waitForFunction(() => !/Loading job assignments/.test(document.querySelector('#main').textContent));
      await p.click('.an-c[data-an-go="hot"], .an-c[data-an-go="hot-all"]');
      await p.waitForSelector('.drawer', { timeout: 2000 });
      assert.match(await p.innerText('.drawer'), /Hot work permits/);
      assert.deepEqual(p.errors, []);
      await p.context().close();
    });
  } finally {
    await browser.close();
  }
}
await check('Nothing left the machine', async () => { assert.deepEqual(offMachine, []); });
server.close();
if (failures) { console.log(`Analytics View verification FAILED (${failures} failing, ${checks} passing).`); process.exit(1); }
console.log(`Analytics View verification passed (${checks} checks, ${engines.map((e) => e[0]).join(' + ')}, no network).`);
