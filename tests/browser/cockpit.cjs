const { chromium } = require(process.env.PW || 'playwright');
const U = (process.argv[2] || 'http://127.0.0.1:8792/index.html'); const OUT = require('node:path').join(require('node:os').tmpdir(),'dw-tests/');
const r = []; const ok = (b, t) => r.push((b ? '✔ ' : '✘ ') + t);
// Unabhängige Gesetzesprüfung direkt aus localStorage (nicht mit App-Funktionen): Überschneidung, Ruhe < 11 h, Woche > 60 h
const unabhaengig = p => p.evaluate(() => {
  const L = JSON.parse(localStorage.getItem(SPEICHER + '-plaene')), alle = [];
  for (const pl of L.liste) { const s = JSON.parse(localStorage.getItem(pl.id === 'haupt' ? SPEICHER : SPEICHER + '@' + pl.id));
    for (const m of s.team) for (const [t, c] of Object.entries(s.plan[m.id] || {})) { const d = s.schichtarten.find(x => x.id === c); if (!d || d.arbeit === false) continue;
      const [y, mo, dd] = t.split('-').map(Number), [h, mi] = d.start.split(':').map(Number), st = new Date(y, mo - 1, dd, h, mi).getTime(); alle.push({ wer: m.name.toLowerCase(), plan: pl.name, t, st, en: st + d.dauer * 3600e3, h: +d.dauer }); } }
  let ueber = 0, ruhe = 0, woche = 0; const pp = {};
  for (const x of alle) (pp[x.wer] = pp[x.wer] || []).push(x);
  for (const l of Object.values(pp)) { l.sort((a, b) => a.st - b.st); for (let i = 1; i < l.length; i++) { if (l[i].st < l[i - 1].en) ueber++; else if ((l[i].st - l[i - 1].en) / 3600e3 < 11) ruhe++; }
    const w = {}; for (const x of l) { const d = new Date(x.st); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); w[d.getTime()] = (w[d.getTime()] || 0) + x.h; }
    woche += Object.values(w).filter(h => h > 60).length; }
  return { dienste: alle.length, ueber, ruhe, woche };
});
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const f = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true }); await require('./liz-helfer.cjs').testLizenz(c); const p = await c.newPage();
  p.on('pageerror', e => f.push(e.message)); p.on('console', m => { if (m.type() === 'error') f.push(m.text()); });
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=🏥 Pflege-Vorlage laden'); const ja = p.locator('#modal.offen button', { hasText: 'Ja' }); if (await ja.count()) await ja.first().click();
  await p.evaluate(() => { state.monat = [2027, 2]; state.team = ['Anna', 'Ben', 'Carla', 'Dario', 'Eva', 'Femi'].map(n => Object.assign(neuerMitarbeiter(), { name: n, soll_stunden: 160 }));
    state.plan = {}; aktiverPlan().name = 'Patient A'; plaeneSpeichern(); speichernLokal(); aufbauen(); renderPlanLeiste(); });
  // Handeintrag, der stehen bleiben muss
  await p.evaluate(() => { const a = state.team[0]; setZelle(a.id, '2027-02-10', 'T'); });
  await p.locator('button', { hasText: 'Mehrere Pläne anlegen' }).click();
  const zeilen = [['Patient B', 'Anna, Ben, Gabi, Hans, Ida, Jonas'], ['Patient C', 'Kira, Lea, Max, Nora, Olga, Paul'], ['Patient D', 'Gabi, Kira, Quinn, Rosa, Sven']];
  await p.locator('#modal.offen button', { hasText: 'weitere Zeile' }).click();
  for (let i = 0; i < zeilen.length; i++) { await p.locator('#mpZeilen .mpName').nth(i).fill(zeilen[i][0]); await p.locator('#mpZeilen .mpTeam').nth(i).fill(zeilen[i][1]); }
  await p.locator('#modal.offen button', { hasText: 'Anlegen' }).click();
  ok(await p.evaluate(() => plaene.liste.length) === 4, '4 Pläne angelegt');
  // Cockpit öffnen → Autopilot läuft automatisch
  const t0 = Date.now(); await p.locator('button', { hasText: 'Regionalleitungs-Cockpit' }).first().click(); await p.waitForSelector('#cockpit.offen .cp-kpi');
  const dauer = Date.now() - t0;
  const schritte = await p.locator('#cockpit .cp-schritt').allTextContents();
  ok(schritte.length === 4, 'Autopilot beim Öffnen (' + dauer + ' ms): ' + schritte.map(s => s.replace(/\s+/g, ' ').trim()).join(' | '));
  const kz = await p.evaluate(() => cpKennzahlen(__cp.daten));
  ok(kz.offen === 0 && kz.besetzung === 100, 'Besetzung ' + kz.besetzung + ' %, offen ' + kz.offen);
  ok(kz.gesetz === 0, 'Gesetzesverstöße laut App: ' + kz.gesetz);
  let u = await unabhaengig(p); ok(u.ueber === 0 && u.ruhe === 0 && u.woche === 0, 'Unabhängig geprüft: ' + JSON.stringify(u));
  ok(await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(SPEICHER)); const a = s.team.find(t => t.name === 'Anna'); return s.plan[a.id]['2027-02-10'] === 'T'; }), 'Handeintrag Anna 10.02. T unverändert');
  ok(kz.pruefung === 4, 'alle 4 Pläne automatisch „Zur Prüfung“: ' + kz.pruefung);
  ok(await p.locator('#cockpit .cp-hn').count() === 4 && await p.locator('#cockpit .cp-hz.ok').count() === 4 * 28, 'Heatmap 4 × 28 Tage grün');
  ok(await p.locator('#cockpit .cp-auf').count() >= 4, 'Aufgaben: ' + (await p.locator('#cockpit .cp-auf .tx').allTextContents()).slice(0, 6).map(x => x.replace(/\s+/g, ' ')).join(' / '));
  await p.screenshot({ path: OUT + 'cockpit-oben.png' });
  // Personendetail
  await p.locator('#cpPersonen tr.cp-pz', { hasText: 'Gabi' }).click();
  ok(await p.locator('#cpPersonen .cp-detail .cp-dk').count() === 2, 'Gabi: Details mit 2 Plänen');
  // Suche
  await p.fill('#cpSuche', 'ki'); await p.waitForTimeout(100); ok(await p.locator('#cpPersonen tr.cp-pz').count() === 1, 'Suche „ki“ → nur Kira');
  await p.fill('#cpSuche', ''); await p.waitForTimeout(100);
  // Krankmeldung Anna 3 Tage (arbeitet in A und B)
  const annaVor = await p.evaluate(() => { const o = []; for (const pl of plaene.liste) { const s = pl.id === plaene.aktiv ? state : planZustandLesen(pl.id); const a = s.team.find(t => t.name === 'Anna'); if (a) for (const [t, c] of Object.entries(s.plan[a.id] || {})) if (t >= '2027-02-08' && t <= '2027-02-12' && c !== 'URLAUB') o.push(pl.name + ' ' + t + ' ' + c); } return o; });
  await p.locator('#cockpit button', { hasText: '🤒 Krankmeldung' }).click();
  await p.selectOption('#cpAbwName', 'Anna'); await p.fill('#cpAbwVon', '2027-02-08'); await p.fill('#cpAbwBis', '2027-02-12');
  await p.locator('#modal.offen button', { hasText: 'Krank melden' }).click();
  const krankTab = await p.locator('#cpAbwErg tbody tr').allTextContents(), krankKopf = await p.locator('#cpAbwErg p').first().textContent();
  ok(krankTab.length === annaVor.filter(x => !/KRANK|FREI|WUNSCH/.test(x)).length, 'Krankmeldung Anna: ' + krankTab.length + ' Dienste betroffen (vorher ' + annaVor.join(', ') + ') – ' + krankKopf.trim());
  ok(krankTab.every(z => !/OFFEN/.test(z)), 'alle Dienste von Anna vertreten: ' + krankTab.join(' | '));
  const annaK = await p.evaluate(() => { let n = 0; for (const pl of plaene.liste) { const s = pl.id === plaene.aktiv ? state : planZustandLesen(pl.id); const a = s.team.find(t => t.name === 'Anna'); if (a) for (const t of ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12']) if (s.plan[a.id][t] === 'KRANK') n++; } return n; });
  ok(annaK === 10, 'Anna in beiden Plänen 5 Tage Krank: ' + annaK + '/10');
  u = await unabhaengig(p); ok(u.ueber === 0 && u.ruhe === 0 && u.woche === 0, 'nach Krankmeldung unabhängig: ' + JSON.stringify(u));
  await p.locator('#modal.offen button', { hasText: 'Schließen' }).click();
  // Urlaub Ben 15.–19.02. erst prüfen, dann eintragen; 8 h je Tag
  const benVor = await p.evaluate(() => __cp.daten.personen.find(x => x.name === 'Ben'));
  await p.locator('#cockpit button', { hasText: '🏖️ Urlaub eintragen' }).first().click();
  await p.selectOption('#cpAbwName', 'Ben'); await p.fill('#cpAbwVon', '2027-02-15'); await p.fill('#cpAbwBis', '2027-02-19');
  await p.locator('#modal.offen button', { hasText: 'Erst prüfen' }).click();
  const pruefKopf = await p.locator('#cpAbwErg p').first().textContent();
  const benNachPruefen = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(SPEICHER)); const b = s.team.find(t => t.name === 'Ben'); return Object.entries(s.plan[b.id]).filter(([t, c]) => c === 'URLAUB').length; });
  ok(benNachPruefen === 0, '„Erst prüfen“ ändert nichts (' + pruefKopf.trim().slice(0, 70) + ')');
  await p.locator('#modal.offen button', { hasText: 'Urlaub eintragen' }).click();
  await p.locator('#modal.offen button', { hasText: 'Schließen' }).click();
  const benNach = await p.evaluate(() => __cp.daten.personen.find(x => x.name === 'Ben'));
  ok(benNach.urlaubTage === 5 && benNach.urlStd === 40 && benNach.ist === benNach.std + 40, 'Ben Urlaub 5 Tage × 8 h = ' + benNach.urlStd + ' h, Ist ' + benNach.ist + ' = Dienst ' + benNach.std + ' + 40');
  u = await unabhaengig(p); ok(u.ueber === 0 && u.ruhe === 0 && u.woche === 0, 'nach Urlaub unabhängig: ' + JSON.stringify(u));
  // Autopilot nochmal (manuell), dann alle freigeben
  await p.locator('#cockpit button.cp-auto').click(); await p.waitForTimeout(200);
  const kz2 = await p.evaluate(() => cpKennzahlen(__cp.daten)); ok(kz2.offen === 0 && kz2.gesetz === 0, 'nach Krank+Urlaub: offen ' + kz2.offen + ', Verstöße ' + kz2.gesetz);
  await p.locator('#cockpit button', { hasText: 'Alle fehlerfreien Pläne freigeben' }).click();
  const kz3 = await p.evaluate(() => cpKennzahlen(__cp.daten)); ok(kz3.freigegeben === 4, 'Alle 4 freigegeben: ' + kz3.freigegeben);
  // Freigegebener Plan wird vom Autopilot nicht verändert
  const vorF = await p.evaluate(() => JSON.stringify(plaene.liste.map(pl => (pl.id === plaene.aktiv ? state : planZustandLesen(pl.id)).plan)));
  await p.locator('#cockpit button.cp-auto').click(); await p.waitForTimeout(200);
  ok(vorF === await p.evaluate(() => JSON.stringify(plaene.liste.map(pl => (pl.id === plaene.aktiv ? state : planZustandLesen(pl.id)).plan))), 'Autopilot lässt freigegebene Pläne unverändert');
  // CSV
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#cockpit button', { hasText: 'Bericht als CSV' }).click()]);
  const pf = OUT + 'cockpit.csv'; await dl.saveAs(pf); const csv = require('fs').readFileSync(pf, 'utf8');
  ok(/Urlaub h \(8 h\/Tag\)/.test(csv) && csv.includes('"Ben"') && csv.includes('Patient D'), 'CSV-Bericht ' + csv.split('\n').length + ' Zeilen');
  // Drucken öffnet Berichtsfenster
  const [pop] = await Promise.all([c.waitForEvent('page'), p.locator('#cockpit button', { hasText: 'Bericht drucken' }).click()]);
  await pop.waitForLoadState(); ok((await pop.locator('table').count()) === 2, 'Druckbericht mit 2 Tabellen'); await pop.close();
  // Nächster Monat für alle
  await p.locator('#cockpit button', { hasText: 'Nächsten Monat für alle planen' }).click(); await p.waitForTimeout(300);
  const kz4 = await p.evaluate(() => ({ k: cpKennzahlen(__cp.daten), m: __cp.daten.hauptMonat, mon: __cp.daten.monate }));
  ok(kz4.m[0] === 2027 && kz4.m[1] === 3 && kz4.mon.length === 1 && kz4.k.offen === 0 && kz4.k.gesetz === 0, 'März 2027 für alle, automatisch geplant: offen ' + kz4.k.offen + ', Verstöße ' + kz4.k.gesetz);
  u = await unabhaengig(p); ok(u.ueber === 0 && u.ruhe === 0 && u.woche === 0, 'Feb+März unabhängig: ' + JSON.stringify(u));
  await p.locator('#cockpit').evaluate(e => e.scrollTo(0, 0)); await p.screenshot({ path: OUT + 'cockpit-maerz.png' });
  await p.locator('#cockpit').evaluate(e => e.scrollTo(0, 900)); await p.screenshot({ path: OUT + 'cockpit-unten.png' });
  // Schließen + Neuladen
  await p.locator('#cockpit button', { hasText: 'Schließen' }).first().click(); ok(!(await p.locator('#cockpit.offen').count()), 'Cockpit schließt');
  await p.reload(); ok(await p.evaluate(() => plaene.liste.length) === 4 && await p.evaluate(() => cpLogLesen().length) >= 3, 'nach Neuladen: 4 Pläne, Protokoll ' + await p.evaluate(() => cpLogLesen().length) + ' Einträge');
  // Handy
  await p.setViewportSize({ width: 390, height: 844 }); await p.locator('button', { hasText: 'Regionalleitungs-Cockpit' }).first().click(); await p.waitForSelector('#cockpit.offen .cp-kpi');
  const breit = await p.evaluate(() => [document.getElementById('cockpit').scrollWidth, document.getElementById('cockpit').clientWidth]);
  ok(breit[0] <= breit[1] + 1, 'Handy: keine Querverschiebung (' + breit.join('/') + ')');
  await p.screenshot({ path: OUT + 'cockpit-handy.png' });
  // Esc schließt
  await p.keyboard.press('Escape'); ok(!(await p.locator('#cockpit.offen').count()), 'Esc schließt Cockpit');
  console.log(r.join('\n')); console.log('Seitenfehler:', f.length ? f : 'keine'); await b.close();
})();
