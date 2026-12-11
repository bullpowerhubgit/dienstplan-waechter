const { chromium } = require(process.env.PW || 'playwright');
const { LIZ_SCRIPT } = require('./liz-helfer.cjs'); const OUT = require('node:path').join(require('node:os').tmpdir(),'dw-tests/');
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await require('./liz-helfer.cjs').testLizenz(c);
  const p = await c.newPage(); const f = []; p.on('pageerror', e => f.push(e.message));
  await p.goto('http://127.0.0.1:8792/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.evaluate(() => { proSchnellstart(false); document.getElementById('proSN').value = 'Anna, Ben, Carla, Dario, Eva'; document.getElementById('proSM').value = 'zwei'; proSchnellstartLos(); modalSchliessen(); state.team.forEach((m, i) => mProW(m).lohn = 16 + i); speichernLokal(); });
  const res = [];
  for (const [n, js] of [['werkzeuge', "document.getElementById('werkzeuge').scrollIntoView()"], ['lohn', 'proLohn()'], ['tausch', 'proTausch()'], ['schnellstart', 'proSchnellstart(false)'], ['mitarbeiter', 'proMitarbeiter(state.team[0].id)'], ['urlaub', 'proUrlaubsplaner()'], ['cockpit', 'modalSchliessen(); cpOeffnen()'], ['assistent', 'cpAssistent()']]) {
    await p.evaluate(js); await p.waitForTimeout(250);
    const w = await p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
    const mw = await p.evaluate(() => { const m = document.querySelector('#modal.offen .box, #modal.offen > div'); return m ? Math.round(m.getBoundingClientRect().right) : 0; });
    res.push(`${n}: Seitenbreite ${w}, Fensterrand ${mw}`); await p.screenshot({ path: OUT + 'v4-handy-' + n + '.png' }); }
  console.log(res.join('\n')); console.log('Fehler:', f.join(' | ') || 'keine'); await b.close(); })();
