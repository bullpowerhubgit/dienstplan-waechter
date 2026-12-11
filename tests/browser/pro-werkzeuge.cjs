// End-to-End-Test Version 4: Schnellstart, Autopilot ohne Team, Cockpit-Vorschau, Handbuch/Assistent, alle Werkzeuge, PIN, Zellmenü
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs');
const U = process.argv[2] || 'http://127.0.0.1:8792/index.html';
const OUT = require('node:path').join(require('node:os').tmpdir(),'dw-tests/'); fs.mkdirSync(OUT, { recursive: true });
const { LIZ_SCRIPT } = require('./liz-helfer.cjs');
const r = []; const ok = (b, t) => r.push((b ? '✔ ' : '✘ ') + t);
const modal = p => p.locator('#modal.offen');
const mBtn = (p, t) => p.locator('#modal.offen button', { hasText: t }).first();
const offen = p => p.evaluate(() => pruefeLueckenListe().reduce((a, x) => a + x.fehlt, 0));
const dienste = p => p.evaluate(() => Object.values(state.plan).reduce((a, pl) => a + Object.values(pl).filter(c => istArbeit(c)).length, 0));

async function neu(b, liz) {
  const c = await b.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
  if (liz) await require('./liz-helfer.cjs').testLizenz(c); else await c.addInitScript(() => { try { sessionStorage.setItem('keinTestLiz', '1'); } catch (e) {} });
  const p = await c.newPage(); const f = [];
  p.on('pageerror', e => f.push(e.message)); p.on('console', m => { if (m.type() === 'error') f.push(m.text()); });
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  return { c, p, f };
}

(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});

  /* ---- 1. Frische App ohne Lizenz: Startmonat, Auto-Plan ohne Team → Schnellstart ---- */
  { const { c, p, f } = await neu(b, false);
    const h = new Date(), erw = h.getMonth() === 11 ? [h.getFullYear() + 1, 1] : [h.getFullYear(), h.getMonth() + 2];
    ok(JSON.stringify(await p.evaluate(() => state.monat)) === JSON.stringify(erw), 'Startmonat = nächster Monat ' + erw.join('-'));
    await p.click('text=🤖 Plan automatisch vervollständigen');
    ok(await modal(p).locator('h3', { hasText: 'Schnellstart' }).count() === 1, 'Auto-Plan ohne Team öffnet den Schnellstart');
    await p.fill('#proSN', 'Anna, Ben 120\nCarla; Dario, Eva');
    await p.selectOption('#proSM', 'zwei');
    await mBtn(p, 'Plan jetzt erstellen').click(); await p.waitForTimeout(400);
    const t = await p.evaluate(() => state.team.map(m => m.name + ':' + m.soll_stunden));
    ok(t.length === 5 && t.includes('Ben:120'), 'Schnellstart: 5 Mitarbeiter, Ben mit 120 h → ' + t.join(' '));
    ok(await offen(p) === 0 && await dienste(p) > 0, 'Plan automatisch erstellt: ' + await dienste(p) + ' Dienste, offen ' + await offen(p));
    const g = await p.evaluate(() => pruefeAlles().filter(x => x.schwere === 'GESETZ').length);
    ok(g === 0, 'Schnellstart-Plan ohne Gesetzesverstoß (' + g + ')');
    await p.screenshot({ path: OUT + 'v4-schnellstart-plan.png' });
    if (await modal(p).count()) await p.evaluate(() => modalSchliessen());
    ok(await p.locator('#werkzeuge .pro-kacheln button').count() === 11, 'Werkzeuge-Bereich mit 11 Kacheln');

    /* ---- 2. Cockpit ohne Lizenz = Vorschau mit echten Daten, Knöpfe ohne Funktion ---- */
    await p.locator('button', { hasText: 'Regionalleitungs-Cockpit' }).first().click();
    await p.waitForSelector('#cockpit.offen .cp-kpi');
    ok(await p.locator('#cockpit.cp-vorschau').count() === 1 && await p.locator('#cockpit .cp-vorschau-band').count() === 1, 'Cockpit ohne Lizenz: Vorschau mit Banner');
    ok(await p.evaluate(() => __cp.demo) === false, 'Vorschau zeigt echte Daten (Team vorhanden)');
    const vor = await dienste(p);
    await p.locator('#cockpit .cp-auto').first().click(); await p.waitForTimeout(200);
    ok(await modal(p).locator('h3', { hasText: 'Vorschau' }).count() === 1, 'Autopilot in der Vorschau → Hinweis statt Funktion');
    ok(await dienste(p) === vor, 'Vorschau ändert nichts am Plan');
    await mBtn(p, 'Weiter ansehen').click();
    const andere = await p.locator('#cockpit button:not([data-frei] button)').count();
    let geblockt = 0; const proben = Math.min(andere, 6);
    for (let i = 0; i < proben; i++) { const btn = p.locator('#cockpit button:not([data-frei] button)').nth(i); if (!(await btn.isVisible())) continue;
      await btn.click({ force: true }); await p.waitForTimeout(80); if (await modal(p).locator('h3', { hasText: 'Vorschau' }).count()) { geblockt++; await p.evaluate(() => modalSchliessen()); } }
    ok(geblockt >= 3 && await dienste(p) === vor, 'Vorschau: ' + geblockt + ' gesperrte Knöpfe getestet, Plan unverändert');
    await p.locator('#cockpit button', { hasText: '📖 Handbuch' }).first().click();
    ok(await modal(p).locator('h3', { hasText: 'Handbuch: Regionalleitungs-Cockpit' }).count() === 1, 'Cockpit-Handbuch öffnet (auch in der Vorschau)');
    await mBtn(p, 'Schließen').click();
    await p.locator('#cockpit button', { hasText: '🧭 Assistent' }).first().click();
    ok(await modal(p).locator('.pro-schritte li').count() === 8, 'Cockpit-Assistent mit 8 Schritten');
    await p.screenshot({ path: OUT + 'v4-cockpit-assistent.png' });
    await p.evaluate(() => modalSchliessen());
    await p.screenshot({ path: OUT + 'v4-cockpit-vorschau.png' });
    await p.locator('#cockpit button', { hasText: 'Schließen' }).first().click();
    ok(await p.locator('#cockpit.offen').count() === 0, 'Cockpit schließt in der Vorschau');
    ok(f.length === 0, 'keine JS-Fehler (Teil 1–2): ' + f.join(' | '));
    await c.close(); }

  /* ---- 3. Ohne Lizenz und ohne Team: Vorschau mit Beispieldaten ---- */
  { const { c, p, f } = await neu(b, false);
    await p.locator('button', { hasText: 'Regionalleitungs-Cockpit' }).first().click(); await p.waitForSelector('#cockpit.offen .cp-kpi');
    ok(await p.evaluate(() => __cp.demo) === true && (await p.locator('#cockpit .cp-vorschau-band').textContent()).includes('Beispieldaten'), 'Leere App: Vorschau mit Beispieldaten');
    ok(await p.evaluate(() => state.team.filter(m => m.name).length) === 0, 'Beispieldaten werden nicht gespeichert');
    await p.screenshot({ path: OUT + 'v4-cockpit-demo.png' });
    ok(f.length === 0, 'keine JS-Fehler (Teil 3): ' + f.join(' | ')); await c.close(); }

  /* ---- 4. Mit Lizenz, ohne Team: Autopilot → Schnellstart → Plan ---- */
  { const { c, p, f } = await neu(b, true);
    await p.locator('button', { hasText: 'Regionalleitungs-Cockpit' }).first().click(); await p.waitForSelector('#cockpit.offen .cp-kpi');
    ok(await p.locator('#cockpit.cp-vorschau').count() === 0, 'Mit Lizenz: keine Vorschau');
    await p.locator('#cockpit .cp-auto').first().click(); await p.waitForTimeout(200);
    ok(await modal(p).locator('h3', { hasText: 'Schnellstart' }).count() === 1, 'Autopilot ohne Team öffnet den Schnellstart');
    await p.fill('#proSN', 'Anna, Ben, Carla, Dario, Eva, Femi');
    await mBtn(p, 'Plan jetzt erstellen').click(); await p.waitForTimeout(600);
    ok(await offen(p) === 0 && await dienste(p) > 0, 'Autopilot hat den Plan erstellt: ' + await dienste(p) + ' Dienste, offen ' + await offen(p));
    ok(await p.locator('#cockpit .cp-schritt').count() >= 3, 'Autopilot-Ergebnis im Cockpit angezeigt');
    await p.screenshot({ path: OUT + 'v4-autopilot-schnellstart.png' });
    // Grund-Anzeige: zweiter Plan ohne Team
    await p.evaluate(() => { cpSchliessen(); });
    ok(f.length === 0, 'keine JS-Fehler (Teil 4): ' + f.join(' | '));

    /* ---- 5. Werkzeuge ---- */
    const m0 = await p.evaluate(() => state.team[0].id);
    // Mitarbeiter-Details
    ok(await p.locator('button[title^="Details: Lohn"]').count() === 6, 'Team-Liste: ⚙️-Knopf je Mitarbeiter');
    await p.locator('button[title^="Details: Lohn"]').first().click();
    await p.fill('#proLohnF', '18.5'); await p.fill('#proPnr', '4711'); await p.fill('#proTel', '0170 1234567');
    await p.selectOption('.pro-verf select[data-w="3"]', 'nein');
    await mBtn(p, 'Speichern').click();
    const pro0 = await p.evaluate(() => state.team[0].pro);
    ok(pro0.lohn === 18.5 && pro0.pnr === '4711' && pro0.verf[3] === 'nein', 'Mitarbeiter-Details gespeichert (Lohn, Personalnummer, Verfügbarkeit)');
    await p.reload(); await p.waitForTimeout(300);
    ok(await p.evaluate(() => state.team[0].pro.lohn) === 18.5, 'Mitarbeiter-Details bleiben nach Neuladen erhalten');
    await p.evaluate(() => state.team.forEach((m, i) => { mProW(m).lohn = 16 + i; })); await p.evaluate(() => speichernLokal());
    // Lohn
    await p.click('#werkzeuge button:has-text("Lohn")');
    const summe = await modal(p).locator('.pro-summe').textContent();
    ok(/€/.test(summe) && await p.evaluate(() => proKostenPlan()) > 1000, 'Lohn & Zuschläge: Personalkosten ' + await p.evaluate(() => proKostenPlan()) + ' €');
    await p.screenshot({ path: OUT + 'v4-lohn.png' });
    const [dl1] = await Promise.all([p.waitForEvent('download'), mBtn(p, 'Lohnexport').click()]);
    const csv = fs.readFileSync(await dl1.path(), 'utf8');
    ok(csv.includes('Grundlohn') && csv.includes('"1000"') && csv.split('\r\n').length > 6, 'Lohnexport-CSV: ' + (csv.split('\r\n').length - 1) + ' Zeilen, ' + dl1.suggestedFilename());
    await p.locator('#modal.offen input[type=number]').nth(2).fill('60'); await p.locator('#modal.offen input[type=number]').nth(2).dispatchEvent('change');
    ok(await p.evaluate(() => state.pro.zuschlag.sonntag) === 60, 'Zuschlagssatz änderbar (Sonntag 60 %)');
    await p.evaluate(() => modalSchliessen());
    // Stempeluhr
    await p.click('#werkzeuge button:has-text("Stempeluhr")');
    await modal(p).locator('button', { hasText: 'Kommen' }).first().click();
    ok(await p.evaluate(() => Object.keys(state.stempel).length) === 1, 'Stempeluhr: Kommen erfasst');
    await p.evaluate(() => { const k = Object.keys(state.stempel)[0]; state.stempel[k].zeit = new Date(Date.now() - 7 * 3600e3).toISOString(); });
    await modal(p).locator('button', { hasText: 'Gehen' }).first().click();
    const istE = await p.evaluate(() => Object.values(state.ist).find(x => x.stempel));
    ok(istE && istE.pause === 30, 'Stempeluhr: Gehen → Ist-Zeit mit 30 min Pause (' + JSON.stringify(istE) + ')');
    await mBtn(p, 'Soll/Ist').click();
    ok(await modal(p).locator('h3', { hasText: 'Soll/Ist' }).count() === 1, 'Soll/Ist-Übersicht öffnet');
    await p.evaluate(() => modalSchliessen());
    // Zellmenü: Notiz + Ist-Zeit
    const zelle = p.locator('td.cell').filter({ hasText: /\S/ }).first();
    const zid = await zelle.getAttribute('data-id'), ziso = await zelle.getAttribute('data-iso');
    await zelle.click();
    ok(await p.locator('#zellMenu .zmItem[data-kind="notiz"]').count() === 1 && await p.locator('#zellMenu .zmItem[data-kind="ist"]').count() === 1 && await p.locator('#zellMenu .zmItem[data-kind="tausch"]').count() === 1, 'Zellmenü: Notiz, Ist-Zeit, Tausch vorhanden');
    await p.locator('#zellMenu .zmItem[data-kind="notiz"]').click();
    await p.fill('#proNotizT', 'Übergabe: Arzttermin 10 Uhr'); await mBtn(p, 'Speichern').click();
    ok(await p.locator(`td.cell[data-id="${zid}"][data-iso="${ziso}"] .pro-mk`).count() === 1, 'Notiz gespeichert, 📝 im Raster');
    await p.locator(`td.cell[data-id="${zid}"][data-iso="${ziso}"]`).click(); await p.locator('#zellMenu .zmItem[data-kind="ist"]').click();
    await p.fill('#proVon', '06:00'); await p.fill('#proBis', '19:00'); await p.fill('#proPause', '0'); await p.locator('#proPause').dispatchEvent('input');
    ok((await p.locator('#proIstInfo').textContent()).includes('Pause zu kurz'), 'Ist-Dialog warnt vor zu kurzer Pause');
    await mBtn(p, 'Speichern').click();
    ok(await p.evaluate(() => pruefeAlles().some(x => /§ 4 ArbZG/.test(x.text))), 'Prüfung meldet Pausenverstoß aus Ist-Zeit');
    await p.evaluate(([a, t]) => { delete state.ist[a + '|' + t]; speichernLokal(); renderGrid(); }, [zid, ziso]);
    // Kalender
    await p.click('#werkzeuge button:has-text("Kalender")');
    const [dl2] = await Promise.all([p.waitForEvent('download'), mBtn(p, 'Team-Kalender').click()]);
    const ics = fs.readFileSync(await dl2.path(), 'utf8');
    const ev = (ics.match(/BEGIN:VEVENT/g) || []).length;
    ok(ics.startsWith('BEGIN:VCALENDAR') && ics.trim().endsWith('END:VCALENDAR') && ev === await dienste(p) && ics.split('\r\n').every(z => Buffer.byteLength(z) <= 75) && /DTSTART:\d{8}T\d{6}/.test(ics), 'iCal-Datei gültig: ' + ev + ' Termine, Zeilen ≤ 75 Bytes (längste ' + Math.max(...ics.split('\r\n').map(z => Buffer.byteLength(z))) + ')');
    const waUrl = await p.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x; return null; }; proSenden(state.team[0].id, 'wa'); window.open = o; return u; });
    ok(waUrl.startsWith('https://wa.me/491701234567?text=Dienstplan'), 'WhatsApp-Link mit Nummer und Text');
    await p.evaluate(() => modalSchliessen());
    // Schichttausch
    await p.click('#werkzeuge button:has-text("Schichttausch")');
    const nOpt = await modal(p).locator('button', { hasText: 'tauschen' }).count();
    if (nOpt) { const vorG = await p.evaluate(() => pruefeAlles().filter(x => x.schwere === 'GESETZ').length);
      await modal(p).locator('button', { hasText: 'tauschen' }).first().click();
      ok(await modal(p).locator('h3', { hasText: 'Getauscht' }).count() === 1 && await p.evaluate(() => pruefeAlles().filter(x => x.schwere === 'GESETZ').length) <= vorG, 'Schichttausch: ' + nOpt + ' Partner, Tausch ohne neuen Verstoß');
    } else ok(true, 'Schichttausch: keine Partner (Plan voll) – Dialog funktioniert');
    await p.evaluate(() => modalSchliessen());
    // Schichtmuster
    await p.click('#werkzeuge button:has-text("Schichtmuster")');
    await p.locator('[data-mf]').first().fill('T,T,Q'); await mBtn(p, 'Muster eintragen').click();
    ok((await p.locator('#proMuInfo').textContent()).includes('Q'), 'Schichtmuster: unbekanntes Kürzel wird gemeldet');
    await p.locator('[data-mf]').first().fill('T,T,-,-'); await p.check('#proMuUeber'); await mBtn(p, 'Muster eintragen').click();
    ok(await modal(p).locator('h3', { hasText: 'eingetragen' }).count() === 1, 'Schichtmuster eingetragen: ' + (await modal(p).locator('p').first().textContent()));
    await p.evaluate(() => modalSchliessen());
    // Urlaubsplaner
    await p.click('#werkzeuge button:has-text("Urlaubsplaner")');
    const [j, mo] = await p.evaluate(() => state.monat); const mm = String(mo).padStart(2, '0');
    await p.fill('#proUV', `${j}-${mm}-20`); await p.fill('#proUB', `${j}-${mm}-24`); await mBtn(p, 'Eintragen').click(); await p.waitForTimeout(100);
    ok((await p.evaluate(() => state.team[0].urlaub)).length >= 5, 'Urlaubsplaner: Zeitraum eingetragen (5 Tage)');
    await p.screenshot({ path: OUT + 'v4-urlaubsplaner.png' });
    await p.evaluate(() => modalSchliessen());
    // Auswertung
    await p.click('#werkzeuge button:has-text("Auswertung")');
    ok(await modal(p).locator('.pro-bar').count() >= 6, 'Auswertung mit Fairness-Balken');
    await mBtn(p, 'Jahr').click();
    const [dl3] = await Promise.all([p.waitForEvent('download'), mBtn(p, 'CSV').click()]);
    ok(fs.readFileSync(await dl3.path(), 'utf8').includes('Nächte'), 'Auswertung als CSV (Jahr): ' + dl3.suggestedFilename());
    await p.evaluate(() => modalSchliessen());
    await p.click('#werkzeuge button:has-text("Notizen")');
    ok(await modal(p).locator('text=Arzttermin').count() === 1, 'Notizen-Übersicht zeigt die Notiz');
    await p.evaluate(() => modalSchliessen());
    // Handbuch
    await p.click('.intro button:has-text("Handbuch")');
    const hb = await modal(p).textContent();
    ok(!hb.includes('besetzt keine Dienste automatisch') && hb.includes('Werkzeuge') && hb.includes('Mutterschutz'), 'Handbuch aktualisiert (Werkzeuge, Regeln, kein veralteter Satz)');
    await p.evaluate(() => modalSchliessen());
    ok(f.length === 0, 'keine JS-Fehler (Werkzeuge): ' + f.join(' | '));

    /* ---- 6. PIN-Sperre ---- */
    await p.click('#werkzeuge button:has-text("App-Sperre")');
    await p.fill('#proPin1', '1234'); await p.fill('#proPin2', '1243'); await mBtn(p, 'Sperre einschalten').click();
    ok((await p.locator('#proPinInfo').textContent()).includes('nicht überein'), 'PIN: Abweichende Wiederholung abgelehnt');
    await p.fill('#proPin2', '1234'); await mBtn(p, 'Sperre einschalten').click(); await p.waitForTimeout(200);
    await p.reload(); await p.waitForTimeout(400);
    ok(await p.locator('#proSperre.offen').count() === 1, 'Nach Neuladen gesperrt');
    await p.fill('#proPinEin', '0000'); await p.click('#proSperre button:has-text("Entsperren")'); await p.waitForTimeout(200);
    ok(await p.locator('#proSperre.offen').count() === 1 && (await p.locator('#proSperrInfo').textContent()).includes('falsch'), 'Falsche PIN bleibt gesperrt');
    await p.screenshot({ path: OUT + 'v4-pin.png' });
    await p.fill('#proPinEin', '1234'); await p.press('#proPinEin', 'Enter'); await p.waitForTimeout(300);
    ok(await p.locator('#proSperre.offen').count() === 0, 'Richtige PIN entsperrt');
    ok(!(await p.evaluate(() => localStorage.getItem('dw-pin'))).includes('1234'), 'PIN nur als Hash gespeichert');
    await p.click('#werkzeuge button:has-text("App-Sperre")'); await p.fill('#proPinAlt', '1234'); await mBtn(p, 'Sperre aufheben').click(); await p.waitForTimeout(200);
    ok(await p.evaluate(() => localStorage.getItem('dw-pin')) === null, 'Sperre aufgehoben');
    ok(f.length === 0, 'keine JS-Fehler (PIN): ' + f.join(' | '));
    await c.close(); }

  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter(x => x[0] === '✔').length}/${r.length} ok`);
})();
