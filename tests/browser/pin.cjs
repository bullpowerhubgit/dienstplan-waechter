// App-Sperre: PBKDF2 für neue PINs, alte SHA-256-PINs gelten weiter, Wartezeit nach 3 Fehlversuchen
const { chromium } = require(process.env.PW || 'playwright');
const { testLizenz } = require('./liz-helfer.cjs');
const U = process.argv[2] || 'http://127.0.0.1:8792/index.html';
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const c = await b.newContext(); await testLizenz(c);
  const p = await c.newPage(); const f = []; p.on('pageerror', e => f.push(e.message)); p.on('dialog', d => d.dismiss());
  let n = 0, k = 0; const ok = (cnd, m) => { n++; if (cnd) k++; console.log((cnd ? '✔ ' : '✘ ') + m); };
  await p.goto(U); await p.evaluate(() => localStorage.removeItem('dw-pin')); await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => proPinDialog()); await p.fill('#proPin1', '4711'); await p.fill('#proPin2', '4711'); await p.click('#modal.offen button:has-text("Sperre einschalten")'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => proPinDaten().hash.startsWith('pbkdf2:') && proPinDaten().hash.length > 60), 'Neue PIN wird mit PBKDF2 (200.000 Runden, Salt) gespeichert');
  await p.evaluate(() => proSperren()); await p.waitForTimeout(200);
  const falsch = async () => { await p.fill('#proPinEin', '0000'); await p.evaluate(() => proEntsperren()); await p.waitForTimeout(300); return p.textContent('#proSperrInfo'); };
  await falsch(); await falsch(); await falsch();
  await p.fill('#proPinEin', '4711'); await p.evaluate(() => proEntsperren()); await p.waitForTimeout(300);
  ok((await p.textContent('#proSperrInfo')).includes('warten') && await p.evaluate(() => document.getElementById('proSperre').classList.contains('offen')), 'Nach 3 Fehlversuchen: Wartezeit, auch die richtige PIN wird erst danach angenommen');
  await p.reload(); await p.waitForTimeout(400);
  await p.fill('#proPinEin', '4711').catch(() => {}); await p.evaluate(() => proEntsperren()).catch(() => {}); await p.waitForTimeout(300);
  ok((await p.textContent('#proSperrInfo').catch(() => '')).includes('warten'), 'Wartezeit übersteht Neuladen');
  await p.evaluate(() => { const fe = JSON.parse(localStorage.getItem('dw-pin-fehl')); fe.bis = 0; localStorage.setItem('dw-pin-fehl', JSON.stringify(fe)); });
  await p.fill('#proPinEin', '4711'); await p.evaluate(() => proEntsperren()); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.getElementById('proSperre').classList.contains('offen'))) && !(await p.evaluate(() => localStorage.getItem('dw-pin-fehl'))), 'Nach Ablauf: richtige PIN entsperrt, Zähler zurückgesetzt');
  // alte PIN (SHA-256 aus v4) gilt weiter
  await p.evaluate(async () => { const salt = 'abc'; const h = await proPinHash('1234', salt, 'sha256'); localStorage.setItem('dw-pin', JSON.stringify({ hash: h, salt, minuten: 0 })); });
  ok(await p.evaluate(async () => (await proPinPruefen('1234')) && !(await proPinPruefen('1235')) && proPinDaten().hash.startsWith('sha256:')), 'Alte SHA-256-PIN aus der Vorversion gilt weiter');
  await p.evaluate(() => localStorage.removeItem('dw-pin'));
  ok(!f.length, 'Seitenfehler: ' + (f.join(' | ') || 'keine'));
  console.log(`${k}/${n} ok`); await b.close(); process.exit(k === n ? 0 : 1); })();
