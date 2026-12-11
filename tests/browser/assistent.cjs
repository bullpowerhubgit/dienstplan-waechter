// End-to-End: Einrichtungs-Assistent → Schichtmodell → Team & Plan; Wechsel mit vorhandenem Plan ohne Browser-Dialog
const { chromium } = require(process.env.PW || 'playwright');
const U = process.argv[2] || 'http://127.0.0.1:8792/index.html';
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const p = await b.newPage({ viewport: { width: 1300, height: 900 } }); const f = [];
  p.on('pageerror', e => f.push(e.message)); p.on('dialog', d => { f.push('BROWSER-DIALOG: ' + d.message()); d.dismiss(); });
  let n = 0, k = 0; const ok = (c, m) => { n++; if (c) k++; console.log((c ? '✔ ' : '✘ ') + m); };
  const S = () => p.evaluate(() => state.schichtarten.map(s => s.kuerzel + '×' + (+s.minBesetzung || 0)).join(' '));
  const offen = () => p.evaluate(() => pruefeLueckenListe().reduce((a, x) => a + x.fehlt, 0));
  const dienste = () => p.evaluate(() => Object.values(state.plan).reduce((a, x) => a + Object.values(x).filter(c => istArbeit(c)).length, 0));
  const status = () => p.locator('#assiststatus').textContent();
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('.intro button:has-text("Einrichtungs-Assistent")');
  ok(await p.locator('#modal.offen h3', { hasText: 'Einrichtungs-Assistent' }).count() === 1, 'Assistent öffnet');
  await p.click('#modal.offen button:has-text("2-Schicht")');
  ok(await S() === 'T×1 N×1' && (await status()).includes('2-Schicht'), '2-Schicht: T und N täglich besetzt → ' + await S());
  await p.click('#modal.offen button:has-text("3-Schicht")');
  ok(await S() === 'F×1 S×1 N×1', '3-Schicht: F, S, N täglich besetzt → ' + await S());
  await p.click('#modal.offen button:has-text("2-Schicht")');
  await p.click('#modal.offen button:has-text("11 h (Gesetz)")'); ok(await p.evaluate(() => state.min_ruhe_h) === 11, 'Ruhezeit 11 h');
  await p.click('#modal.offen button:has-text("Alle Prüfungen aktivieren")'); ok(await p.evaluate(() => state.einstellungen.nachtfair.an && state.einstellungen.folge.an), 'Alle Prüfungen aktiv');
  ok((await p.locator('#modal.offen').textContent()).includes('gesetzlichen Prüfungen laufen immer'), 'Hinweis zu Pflicht-Prüfungen aktualisiert');
  await p.click('#modal.offen button:has-text("Team eintragen & Plan erstellen")');
  ok(await p.locator('#modal.offen h3', { hasText: 'Schnellstart' }).count() === 1, 'Schritt 4 öffnet den Schnellstart');
  ok(await p.inputValue('#proSM') === 'aktuell' && (await p.locator('#proSM option').first().textContent()).includes('T, N'), 'Schnellstart übernimmt das Modell aus dem Assistenten: ' + await p.locator('#proSM option').first().textContent());
  await p.fill('#proSN', 'Anna, Ben, Carla, Dario, Eva'); await p.click('#modal.offen button:has-text("Plan jetzt erstellen")'); await p.waitForTimeout(500);
  ok(await dienste() > 0 && await offen() === 0, 'Plan erstellt: ' + await dienste() + ' Dienste, offen ' + await offen());
  ok(await p.evaluate(() => pruefeAlles().filter(x => x.schwere === 'GESETZ').length) === 0, 'Plan ohne Gesetzesverstoß');
  await p.evaluate(() => modalSchliessen());
  // Wechsel bei vorhandenem Plan: eigene Rückfrage statt Browser-Dialog
  await p.click('.intro button:has-text("Einrichtungs-Assistent")'); await p.click('#modal.offen button:has-text("3-Schicht")');
  ok(await p.locator('#modal.offen h3', { hasText: 'Schichtmodell wechseln' }).count() === 1, 'Vorhandener Plan: Rückfrage in der App');
  await p.click('#modal.offen button:has-text("Abbrechen")');
  ok(await S() === 'T×1 N×1' && (await status()).includes('Abgebrochen'), 'Abbrechen: nichts geändert, zurück im Assistenten');
  await p.click('#modal.offen button:has-text("3-Schicht")'); await p.click('#modal.offen button:has-text("Ja, wechseln")'); await p.waitForTimeout(200);
  ok(await S() === 'F×1 S×1 N×1' && (await status()).includes('3-Schicht'), 'Ja: gewechselt, zurück im Assistenten mit Status: ' + (await status()).slice(0, 80));
  ok(await p.evaluate(() => autoListe().some(x => x.grund === 'vor „Schichtmodell wechseln“')), 'Sicherung „vor Schichtmodell wechseln“ angelegt');
  await p.evaluate(() => modalSchliessen()); await p.click('text=🤖 Plan automatisch vervollständigen'); await p.waitForTimeout(500);
  const ja = p.locator('#modal.offen button', { hasText: /neu verteilen|Ja/ }); if (await ja.count()) { await ja.first().click(); await p.waitForTimeout(500); }
  ok(await offen() === 0 && await dienste() > 0, 'Nach Wechsel auf 3-Schicht: Auto-Plan füllt alles (' + await dienste() + ' Dienste, offen ' + await offen() + ')');
  await p.evaluate(() => modalSchliessen());
  // Intensivpflege-Vorlage aus dem Assistenten
  await p.click('.intro button:has-text("Einrichtungs-Assistent")'); await p.click('#modal.offen button:has-text("Intensivpflege-Dienste")'); await p.click('#modal.offen button:has-text("Ja, überschreiben")'); await p.waitForTimeout(200);
  ok(await p.locator('#modal.offen h3', { hasText: 'Einrichtungs-Assistent' }).count() === 1 && (await status()).includes('Pflege-Vorlage'), 'IHM-Vorlage: zurück im Assistenten mit Status');
  ok(!f.length, 'keine Fehler / keine Browser-Dialoge: ' + (f.join(' | ') || 'keine'));
  console.log(`\n${k}/${n} ok`); await b.close(); })();
