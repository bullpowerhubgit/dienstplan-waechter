// Cockpit: mehrere fertige Plan-Vorschläge – vergleichen, ansehen, übernehmen, bearbeiten, als neuen Plan, kopieren
const { chromium } = require(process.env.PW || 'playwright');
const { testLizenz } = require('./liz-helfer.cjs');
const U = process.argv[2] || 'http://127.0.0.1:8792/index.html';
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const c = await b.newContext({ viewport: { width: 1400, height: 950 }, permissions: ['clipboard-read', 'clipboard-write'] }); await testLizenz(c);
  const p = await c.newPage(); const f = []; p.on('pageerror', e => f.push(e.message)); p.on('dialog', d => { f.push('DIALOG ' + d.message()); d.dismiss(); });
  let n = 0, k = 0; const ok = (cnd, m) => { n++; if (cnd) k++; console.log((cnd ? '✔ ' : '✘ ') + m); };
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { proSchnellstart(false); document.getElementById('proSN').value = 'Anna, Ben, Carla, Dario, Eva, Fritz'; document.getElementById('proSM').value = 'zwei'; proSchnellstartLos(); modalSchliessen(); });
  // eine Hand-Eintragung, die in allen Vorschlägen bleiben muss
  const hand = await p.evaluate(() => { const [j, m] = state.monat; const d = iso(j, m, 5); const a = state.team[0].id; state.plan = {}; state.autoZellen = {}; state.plan[a] = { [d]: 'U' }; speichernLokal(); renderGrid(); return [a, d]; });
  await p.click('button.cp-auto >> nth=0'); await p.waitForTimeout(600);
  const planVorher = await p.evaluate(() => JSON.stringify(state.plan));   // Cockpit-Autopilot hat evtl. schon aufgefüllt
  ok(await p.locator('#cockpit.offen button:has-text("Plan-Vorschläge")').count() === 1, 'Cockpit hat den Knopf „🧩 Plan-Vorschläge“');
  const t0 = Date.now(); await p.click('#cockpit.offen button:has-text("Plan-Vorschläge")');
  await p.waitForSelector('#modal.offen .vors-tab', { timeout: 60000 }); const dauer = Date.now() - t0;
  const anz = await p.locator('.vors-tab thead th').count() - 1;
  ok(anz >= 2, `${anz} Vorschläge in ${(dauer / 1000).toFixed(1)} s`);
  ok(await p.evaluate(pv => JSON.stringify(state.plan) === pv, planVorher), 'Berechnen ändert den aktuellen Plan nicht');
  const L = await p.evaluate(() => __vors.liste.map(v => ({ n: v.name, k: v.k, m: v.merkmale, plan: JSON.stringify(v.plan) })));
  ok(new Set(L.map(v => v.plan)).size === L.length, 'Vorschläge sind unterschiedlich: ' + L.map(v => v.n + ' [' + v.m.join(', ') + ']').join(' | '));
  ok(L.every(v => v.k.offen === 0 && v.k.gesetz === 0), 'Alle Vorschläge vollständig besetzt, ohne Gesetzesverstoß');
  ok(await p.evaluate(h => __vors.liste.every(v => (v.plan[h[0]] || {})[h[1]] === 'U'), hand), 'Hand-Eintragung (Urlaub) bleibt in allen Vorschlägen');
  await p.click('.vors-knoepfe >> nth=1 >> button:has-text("Ansehen")'); await p.waitForTimeout(300);
  ok(await p.locator('#vorsAnsicht .vors-plan tbody tr').count() === 6 && await p.locator('#vorsAnsicht td.vors-anders').count() > 0, 'Ansehen zeigt den Plan, Unterschiede zu A markiert');
  // Kopieren
  await p.click('.vors-knoepfe >> nth=1 >> button:has-text("Als Text kopieren")'); await p.waitForTimeout(400);
  const txt = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(/Anna:/.test(txt) && await p.evaluate(pv => JSON.stringify(state.plan) === pv, planVorher), 'Als Text kopieren: Text in der Zwischenablage, Plan unverändert');
  // Als neuen Plan
  const anzPlaene = await p.evaluate(() => plaene.liste.length);
  await p.click('.vors-knoepfe >> nth=1 >> button:has-text("Als neuen Plan")'); await p.waitForTimeout(500);
  const neu = await p.evaluate(() => ({ n: plaene.liste.length, name: aktiverPlan().name, plan: JSON.stringify(state.plan) }));
  ok(neu.n === anzPlaene + 1 && /Vorschlag 2/.test(neu.name) && neu.plan === L[1].plan, 'Als neuen Plan: „' + neu.name + '“ mit Vorschlag 2');
  ok(await p.evaluate(([id, pv]) => JSON.stringify(planZustandLesen(id).plan) === pv, [await p.evaluate(() => plaene.liste[0].id), planVorher]), 'Ursprünglicher Plan bleibt unverändert');
  // zurück zum ersten Plan, Übernehmen
  await p.evaluate(() => { planWechseln(plaene.liste[0].id); }); await p.waitForTimeout(300);
  await p.evaluate(() => cpVorschlaege()); await p.waitForSelector('#modal.offen .vors-tab', { timeout: 60000 });
  const A = await p.evaluate(() => JSON.stringify(__vors.liste[0].plan));
  await p.click('.vors-knoepfe >> nth=0 >> button:has-text("✅ Übernehmen")'); await p.waitForTimeout(400);
  ok(await p.evaluate(a => JSON.stringify(state.plan) === a && pruefeLueckenListe().length === 0, A) && await p.evaluate(() => autoListe().some(x => /Plan-Vorschlag/.test(x.grund))), 'Übernehmen: Plan gesetzt, alles besetzt, vorher gesichert');
  ok(await p.locator('#cockpit.offen').count() === 1 && !(await p.isVisible('#modal.offen')), 'Nach Übernehmen zurück im Cockpit');
  // Übernehmen & bearbeiten
  await p.evaluate(() => cpVorschlaege()); await p.waitForSelector('#modal.offen .vors-tab', { timeout: 60000 });
  const lz = await p.evaluate(() => __vors.liste.length); await p.click(`.vors-knoepfe >> nth=${lz - 1} >> button:has-text("Übernehmen & bearbeiten")`); await p.waitForTimeout(500);
  ok(await p.locator('#cockpit.offen').count() === 0 && (await p.textContent('#status')).includes('übernommen'), 'Übernehmen & bearbeiten: Cockpit zu, Plan offen zum Ändern');
  await p.reload(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => pruefeLueckenListe().length === 0 && Object.keys(state.plan).length > 0), 'Nach Neuladen bleibt der übernommene Plan erhalten');
  // Englisch
  await p.evaluate(() => I18N.setzeSprache('en')); await p.evaluate(() => cpVorschlaege()); await p.waitForSelector('#modal.offen .vors-tab', { timeout: 60000 });
  console.log('  EN:', (await p.textContent('#modal.offen')).replace(/\s+/g, ' ').slice(0, 160));
  await p.evaluate(() => I18N.setzeSprache('de'));
  ok(!f.length, 'Seitenfehler/Dialoge: ' + (f.join(' | ') || 'keine'));
  console.log(`${k}/${n} ok`); await b.close(); process.exit(k === n ? 0 : 1); })();
