// James, 28 Oct 2026 (again 7 Dec 2026, movies#28): a panel that floats over content and carries text is never
// see-through. Nothing behind the Add sheet, the row ⋯ menu, the undo snackbar, the back hint or the sticky header
// may show through it, in any skin, hosted in Wizard (transparent canvas) or standalone.
// Proof (model: humanitylabs-org/wizard-messenger tests/opaque_overlays_browser.cjs): paint each panel twice, once
// over loud text and once over nothing, and require identical pixels inside it.
// "hosted" is what Wizard's app client really hands Movies: only its TOKENS list, set inline on <html>
// (wizard-ux web/core/app-client.js applyTheme), plus data-wz-hosted. Movies loads no kit tokens file, so --wz-panel
// never arrives, --wz-canvas is transparent and --wz-surface is near-transparent ink.
// Run: node tests/opaque_overlays_browser.cjs   Env: PLAYWRIGHT_MODULE (path to the playwright package),
//      TOKENS_CSS (wizard-ux web/kit/wizard-tokens.css: all its skins, also checked with the kit file loaded;
//      without it the Nebula, Grove and a light skin's tokens below are used).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const web = path.join(__dirname, '..', 'web');
const css = ['styles.css', 'movies-skin.css'].map(f => fs.readFileSync(path.join(web, f), 'utf8')).join('\n');
const kit = process.env.TOKENS_CSS ? fs.readFileSync(process.env.TOKENS_CSS, 'utf8') : '';
// The app client's token list (wizard-ux web/core/app-client.js TOKENS).
const TOKENS = ['canvas', 'base', 'chrome', 'overlay', 'surface', 'surface-raised', 'text', 'text-secondary', 'text-muted', 'border', 'accent', 'accent-soft', 'on-accent', 'reader-surface'];
// What the shell's appearance host (wizard-ux web/core/appearance-host.js tokens()) sends for these skins.
const host = (base, ink, ink2, ink3, line, accent, light) => ({canvas: 'transparent', base, chrome: 'rgba(12,8,26,.82)', overlay: 'rgba(28,19,58,.72)',
  surface: `color-mix(in srgb, ${ink} 6%, transparent)`, 'surface-raised': `color-mix(in srgb, ${ink} 10%, transparent)`,
  text: ink, 'text-secondary': ink2, 'text-muted': ink3, border: line, accent, 'accent-soft': `color-mix(in srgb, ${accent} 16%, transparent)`,
  'on-accent': light ? '#fffdf8' : base, 'reader-surface': 'transparent'});
const FALLBACK = {
  nebula: host('#05030c', '#f3efff', '#b9b0d8', '#7d74a3', 'rgba(205,190,255,.24)', '#b99bff', false),
  grove: host('#050b07', '#eef5e9', '#b5cbb9', '#7f9a86', 'rgba(207,232,200,.26)', '#e6c66b', false),
  light: host('#f6f3ec', '#1d1b17', '#4a463e', '#7a7468', 'rgba(29,27,23,.16)', '#7a5cff', true),
};
const loud = Array.from({length: 40}, (_, i) => `<p style="margin:0;font:700 28px sans-serif;color:${i % 2 ? '#fff' : '#ff0'}">BEHIND TEXT ${i} WWWWWWWWWWWWWW</p>`).join('');
const inline = tokens => Object.entries(tokens).map(([k, v]) => `--wz-${k}:${v}`).join(';');
const root = (mode, skin, tokens, friendly) => (friendly ? 'data-mv-friendly="" ' : '') + (mode === 'standalone' ? '' :
  mode === 'hosted' ? `data-skin="${skin}" data-wz-hosted="" style="${inline(tokens)}"` : `data-skin="${skin}" data-wz-hosted=""`);
// The panels as web/index.html and web/app.js build them; the add sheet sits over its scrim like in the app.
const html = (mode, skin, tokens, friendly) => `<!doctype html><html ${root(mode, skin, tokens, friendly)}><head><style>${mode === 'kit' ? kit : ''}\n${css}</style></head>
<body><div id="behind" style="position:absolute;inset:0;z-index:0;overflow:hidden">${loud}</div>
<header class="topbar"><div class="wrap topbar-inner"><a class="brand" href="./"><span class="brand-word">MOVIES</span></a><h1 style="margin:0">Movies header title</h1></div></header>
<nav class="mv-bar"><button class="add-open" type="button">Add</button></nav>
<div class="row-menu-pop" role="menu" style="left:16px;top:90px"><button type="button">Bump to top</button><button type="button">Mark watched</button><button type="button">Archive</button></div>
<div class="back-hint" style="bottom:auto;top:230px">Swipe again to go back</div>
<div class="undo-bar visible" style="bottom:auto;top:290px;transition:none"><span>Archived Some Film</span><button class="undo-button" type="button">Undo</button></div>
<div class="add-request-backdrop"></div>
<section class="add-request-panel" role="dialog"><div class="add-request-head"><div><p class="add-request-kicker">Movies</p><h2>Add a title</h2></div><button class="add-request-close" type="button">Close</button></div>
<form class="add-request-form"><p class="add-request-copy">Type a film or series.</p><textarea rows="4">Some film I heard about</textarea>
<div class="add-request-actions"><button type="submit">Request add</button></div><div class="add-request-status">Waiting</div></form></section>
</body></html>`;
const REGIONS = ['.topbar', '.row-menu-pop', '.back-hint', '.undo-bar', '.add-request-panel'];
const FRIENDLY = ['.mv-bar', '.row-menu-pop', '.back-hint', '.undo-bar', '.add-request-panel'];

async function skinTokens(page) {
  if (!kit) return FALLBACK;
  const out = {light: FALLBACK.light};
  for (const skin of ['nebula', 'grove', 'tide', 'ember', 'signal']) {
    await page.setContent(`<!doctype html><html data-skin="${skin}" data-wz-hosted=""><head><style>${kit}</style></head><body></body></html>`);
    out[skin] = await page.evaluate(list => Object.fromEntries(list.map(k => [k, getComputedStyle(document.documentElement).getPropertyValue('--wz-' + k).trim()])), TOKENS);
  }
  return out;
}

(async () => {
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  const page = await browser.newPage({viewport: {width: 412, height: 860}, deviceScaleFactor: 1});
  const cases = [];
  for (const [skin, tokens] of Object.entries(await skinTokens(page))) {
    cases.push(['hosted', skin, tokens, false], ['hosted', skin, tokens, true]);
    if (kit && skin !== 'light') cases.push(['kit', skin, null, false]);
  }
  cases.push(['standalone', 'standalone', null, false], ['standalone', 'standalone', null, true]);
  assert(new Set(cases.filter(c => c[0] === 'hosted').map(c => c[1])).size >= 3, 'at least three hosted skins, one light');
  const results = [];
  for (const [mode, skin, tokens, friendly] of cases) {
    await page.setContent(html(mode, skin, tokens, friendly));
    for (const sel of friendly ? FRIENDLY : REGIONS) {
      const el = page.locator(sel);
      // Clip inside the rounded corners so only the panel fill is compared.
      const b = await el.boundingBox(); assert(b && b.width > 20 && b.height > 10, `${sel} rendered (${mode} ${skin})`);
      const clip = {x: b.x + 12, y: b.y + 4, width: b.width - 24, height: Math.min(b.height, 860 - b.y) - 8};
      await page.evaluate(() => { document.getElementById('behind').style.visibility = 'visible'; });
      const over = await page.screenshot({clip});
      await page.evaluate(() => { document.getElementById('behind').style.visibility = 'hidden'; });
      const bare = await page.screenshot({clip});
      results.push({mode, skin, friendly, sel, opaque: over.equals(bare), bg: await el.evaluate(e => getComputedStyle(e).backgroundColor)});
    }
  }
  await browser.close();
  const bad = results.filter(r => !r.opaque);
  console.log(JSON.stringify({checked: results.length, cases: cases.map(c => `${c[0]}:${c[1]}${c[3] ? '+friendly' : ''}`), see_through: bad}, null, 1));
  assert.equal(bad.length, 0, 'floating text panels must be fully opaque');
  console.log('PASS opaque overlays');
})().catch(e => { console.error(e); process.exit(1); });
