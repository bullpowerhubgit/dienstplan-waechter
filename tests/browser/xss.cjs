// Sicherheit: Namen mit HTML/Script (z. B. aus CSV-Import oder Sicherungsdatei) dürfen nirgends ausgeführt werden
const { chromium } = require(process.env.PW || 'playwright');
const { testLizenz } = require('./liz-helfer.cjs');
const U = process.argv[2] || 'http://127.0.0.1:8792/index.html';
const X = n => `<img src=x onerror="window.__xss=(window.__xss||[]).concat('${n}')">"'<b>`;
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const c = await b.newContext({ viewport: { width: 1400, height: 900 } }); await testLizenz(c, X('firma'));
  const p = await c.newPage(); const f = []; p.on('pageerror', e => f.push(e.message)); p.on('dialog', d => d.dismiss());
  let n = 0, k = 0; const ok = (cnd, m) => { n++; if (cnd) k++; console.log((cnd ? '✔ ' : '✘ ') + m); };
  await p.goto(U); await p.waitForTimeout(400);
  // Sicherungsdatei mit bösartigen Namen über den echten Lade-Weg einspielen
  const daten = await p.evaluate(XS => { const X = n => XS.replace('NAME', n); proSchnellstart(false); document.getElementById('proSN').value = 'Anna, Ben, Carla, Dario, Eva'; document.getElementById('proSM').value = 'zwei'; proSchnellstartLos(); modalSchliessen();
    const s = JSON.parse(JSON.stringify(state)); s.team.forEach((m, i) => { m.name = X('team' + i); m.quals = [X('qual')]; }); s.schichtarten[0].name = X('schicht'); s.schichtarten[0].kuerzel = '<i>';
    s.patienten = [{ id: 'p1', name: X('patient') }]; return JSON.stringify(s); }, X('NAME'));
  await p.setInputFiles('#datei', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(daten) }).catch(async () => { const inp = p.locator('input[type=file]').first(); await inp.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(daten) }); });
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => state.team.some(m => m.name.includes('onerror'))), 'Bösartige Namen sind geladen (Testvoraussetzung)');
  await p.evaluate(() => { try { plaeneUmbenennen && 0; } catch (e) {} });
  const schritte = [
    ['Prüfen', () => pruefen()], ['Vertretung', () => { document.getElementById('vtag') && (document.getElementById('vtag').value = '3'); try { vertretung(); } catch (e) {} }],
    ['Handbuch', () => handbuch()], ['Assistent', () => assistent()], ['Cockpit', () => cpOeffnen()],
  ];
  for (const [name, fn] of schritte) { await p.evaluate(fn).catch(e => f.push(name + ': ' + e.message)); await p.waitForTimeout(250); await p.evaluate(() => { try { modalSchliessen(); } catch (e) {} }); }
  await p.evaluate(() => { try { cpSchliessen(); } catch (e) {} });
  // alle Werkzeuge öffnen
  const wz = await p.locator('#werkzeuge button').count();
  for (let i = 0; i < wz; i++) { await p.locator('#werkzeuge button').nth(i).click().catch(() => {}); await p.waitForTimeout(200); await p.evaluate(() => { try { modalSchliessen(); } catch (e) {} }); }
  // Sprachen wechseln (Übersetzungs-Platzhalter mit Namen)
  for (const sp of ['en', 'hu', 'uk', 'de']) { await p.evaluate(sp => I18N.setzeSprache(sp), sp); await p.waitForTimeout(300); await p.evaluate(() => pruefen()); await p.waitForTimeout(200); }
  await p.waitForTimeout(500);
  const x = await p.evaluate(() => window.__xss || []);
  ok(!x.length, 'Kein eingeschleuster Code ausgeführt (' + wz + ' Werkzeuge, Prüfen, Vertretung, Cockpit, Handbuch, 4 Sprachen)' + (x.length ? ': ' + [...new Set(x)].join(', ') : ''));
  ok(await p.evaluate(() => document.documentElement.lang === 'de' && document.body.innerText.includes('onerror')), 'Sprachwechsel lief, Namen werden als Text angezeigt');
  await p.evaluate(XS => document.body.insertAdjacentHTML('beforeend', XS), X('kontrolle')); await p.waitForTimeout(300);
  ok((await p.evaluate(() => window.__xss || [])).includes('kontrolle'), 'Gegenprobe: absichtlich ungeschützt eingefügter Code würde erkannt');
  ok(!f.length, 'Seitenfehler: ' + (f.join(' | ') || 'keine'));
  console.log(`${k}/${n} ok`); await b.close(); process.exit(k === n ? 0 : 1); })();
