// wizard-os#2017: a link from the agent's tools opens exactly that title, on a phone and on a desktop.
//   PLAYWRIGHT_MODULE=<node_modules/playwright> node tests/item_links_browser.cjs
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {spawn} = require('node:child_process');
const port = Number(process.env.PORT || 8917), base = `http://127.0.0.1:${port}`, data = fs.mkdtempSync(path.join(os.tmpdir(), 'movies-links-'));
const pause = ms => new Promise(r => setTimeout(r, ms));
const tool = async (name, args) => JSON.parse((await (await fetch(base + '/mcp', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name, arguments: args}})})).json()).result.content[0].text);
const add = async text => { const m = (await tool('cinequeue_add', {text})).added[0]; return {id: m.id, place: new URL(m.link, base).searchParams.get('page')}; };
(async () => {
  const srv = spawn('python3', ['-m', 'cinequeue'], {cwd: path.resolve(__dirname, '..'), env: {...process.env, CINEQUEUE_DATA: data, CINEQUEUE_PORT: String(port), CINEQUEUE_BASE_PATH: '', PORT: String(port), PYTHONDONTWRITEBYTECODE: '1'}, stdio: 'ignore'});
  const browser = await chromium.launch();
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/')).ok) break; } catch { await pause(100); } }
    const stalker = await add('Stalker 1979'), heat = await add('Heat 1995');
    for (const [name, viewport, late] of [['phone', {width: 412, height: 860}, 'Ran 1985'], ['desktop', {width: 1440, height: 900}, 'Alien 1979']]) {
      const context = await browser.newContext({viewport}), page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
      const tap = place => page.evaluate(p => { location.hash = p; }, place);
      const opened = title => page.waitForFunction(t => !document.querySelector('#detail').classList.contains('hidden') && document.querySelector('#detail').innerText.includes(t), title, {timeout: 6000});
      const listed = () => page.waitForFunction(() => document.querySelector('#detail').classList.contains('hidden'), null, {timeout: 6000});
      await page.goto(base + '/?cold' + stalker.place); await opened('Stalker'); assert.equal(await page.evaluate(() => location.hash), '');
      await tap(heat.place); await opened('Heat'); await page.evaluate(() => history.back()); await listed(); // Back: the list, not the title before
      await tap((await add(late)).place); await opened(late.slice(0, -5)); // added after the page read its list
      await tap('#movie=nope'); await page.locator('#undoBar.visible', {hasText: 'not in Movies any more'}).waitFor(); await listed();
      assert.ok(!(await page.locator('#undoButton').isVisible())); assert.equal(await page.evaluate(() => location.pathname), '/');
      await page.route('**/api/movies', r => r.abort()); await tap('#movie=other'); await page.locator('#undoBar.visible', {hasText: 'could not look that title up'}).waitFor();
      assert.deepEqual(errors, []); await context.close(); console.log('PASS ' + name);
    }
  } finally { await browser.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
