// End-to-End-Test Dienstplan-Wächter – echte Klicks im Browser
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs');
const URL_APP = process.argv[2] || 'http://127.0.0.1:8791/Dienstplan-Waechter.html';
const OUT = require('node:path').join(require('node:os').tmpdir(),'dw-tests');
fs.mkdirSync(OUT, { recursive: true });

const ergebnisse = []; const fehlerKonsole = [];
async function schritt(name, fn) {
  try { const info = await fn(); ergebnisse.push(['OK', name, info ?? '']); }
  catch (e) { ergebnisse.push(['FEHLER', name, String(e.message || e).split('\n')[0]]); }
}
const pruef = (bed, text) => { if (!bed) throw new Error(text); };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => fehlerKonsole.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/manifest|icon-|404|Failed to load resource|bad HTTP response/.test(m.text())) fehlerKonsole.push('console: ' + m.text()); });
  page.on('dialog', d => { console.log('✘ BROWSER-DIALOG: ' + d.message()); d.accept(); });
  await page.addInitScript(() => { window.print = () => { window.__gedruckt = (window.__gedruckt || 0) + 1; }; });

  await page.goto(URL_APP); await page.evaluate(() => localStorage.clear()); await page.reload();
  const modalOffen = () => page.evaluate(() => document.getElementById('modal').classList.contains('offen'));
  const modalZu = async () => { if (await modalOffen()) await page.evaluate(() => modalSchliessen()); };
  const jaFallsGefragt = async () => { const ja = page.locator('#modal.offen button', { hasText: /^Ja, / }); if (await ja.count()) await ja.first().click(); };

  await schritt('Start ohne Daten', async () => { pruef(await page.locator('.planleiste').isVisible(), 'Planleiste fehlt'); return await page.locator('#status').textContent(); });

  await schritt('Beispiel laden (Klick)', async () => {
    await page.click('text=▶︎ Beispiel laden (fiktiv)'); await jaFallsGefragt(); await modalZu();
    const n = await page.locator('#gridBody tr[data-id]').count(); pruef(n >= 3, 'zu wenig Zeilen: ' + n); return n + ' Mitarbeiter im Raster';
  });

  await schritt('Plan prüfen', async () => {
    await page.click('#ergebnis >> xpath=..//button[contains(.,"Plan prüfen")]').catch(() => page.locator('button', { hasText: '🛡️ Plan prüfen' }).first().click());
    const t = await page.locator('#ergebnis').textContent(); pruef(t.trim().length > 10, 'kein Ergebnis'); return t.trim().slice(0, 90);
  });

  await schritt('Auto-Plan vervollständigen', async () => {
    const vorher = await page.locator('#gridBody td.offen').count();
    await page.locator('button', { hasText: 'Plan automatisch vervollständigen' }).first().click(); await jaFallsGefragt();
    await page.waitForTimeout(500); await modalZu();
    const nachher = await page.locator('#gridBody td.offen').count(); return `offene Pflichtdienste ${vorher} → ${nachher}`;
  });

  await schritt('Anderer Vorschlag', async () => {
    await page.locator('button', { hasText: 'Anderer Vorschlag' }).first().click(); await jaFallsGefragt(); await page.waitForTimeout(500);
    const t = await page.locator('#modal').textContent().catch(() => ''); await modalZu(); return t.replace(/\s+/g, ' ').trim().slice(0, 90);
  });

  await schritt('Krankmeldung / Einspringen', async () => {
    await page.fill('#einsTag', '10'); await page.locator('button', { hasText: 'Vorschläge anzeigen' }).click();
    const t = await page.locator('#einsErg').textContent(); pruef(t.trim().length > 10, 'leer'); return t.replace(/\s+/g, ' ').trim().slice(0, 90);
  });

  await schritt('Zellen-Menü: Dienst eintragen', async () => {
    const td = page.locator('#gridBody td.cell').nth(20); await td.click();
    pruef(await page.locator('#zellMenu').isVisible(), 'Menü nicht sichtbar');
    await page.locator('#zellMenu .zmItem', { hasText: 'Frei' }).first().click();
    const txt = (await td.textContent()).trim(); return 'Zelle jetzt: ' + txt;
  });

  await schritt('Pinsel-Palette', async () => {
    const b = page.locator('#palette button').first(); const kz = (await b.textContent()).trim(); await b.click();
    const td = page.locator('#gridBody tr[data-id]').first().locator('td.cell').nth(27); await td.click();
    const txt = (await td.textContent()).trim(); await page.locator('#palette button', { hasText: 'Pinsel aus' }).click();
    pruef(txt.startsWith(kz.split(' ')[0]) || txt.length > 0, 'nicht gesetzt'); return `${kz} → ${txt}`;
  });

  await schritt('Personen-Info', async () => { await page.locator('#gridBody td.pname').first().click(); pruef(await modalOffen(), 'kein Fenster'); const t = await page.locator('#modal').textContent(); await modalZu(); pruef(/Soll/.test(t), 'kein Soll'); return 'ok'; });

  await schritt('Team: Mitarbeiter + Urlaub = 8 h', async () => {
    await page.locator('button', { hasText: '+ Mitarbeiter' }).click();
    const zeile = page.locator('#teamBody tr').last(); const inp = zeile.locator('input');
    await inp.nth(0).fill('Testperson Urlaub'); await inp.nth(2).fill('100'); await inp.nth(2).dispatchEvent('change'); await inp.nth(6).fill('5, 6');
    const ist = await page.evaluate(() => { const m = state.team.find(x => x.name === 'Testperson Urlaub'); return istStundenMonat(m.id); });
    pruef(ist === 16, 'Ist = ' + ist); return 'Ist ' + ist + ' h';
  });

  await schritt('Neuer Plan + Name + Team', async () => {
    await page.locator('button', { hasText: '➕ Neuer Plan' }).click();
    await page.fill('#planName', 'Patient B'); await page.locator('#planName').dispatchEvent('input');
    const sel = await page.locator('#planWahl option').allTextContents(); pruef(sel.includes('Patient B'), 'Auswahl: ' + sel);
    const ersterName = await page.evaluate(() => JSON.parse(localStorage.getItem(planSchluessel(plaene.liste[0].id))).team.find(t => t.name).name);
    const zeile = page.locator('#teamBody tr').first(); await zeile.locator('input').nth(0).fill(ersterName);
    return 'Plan 2 mit ' + ersterName + '; Auswahl: ' + sel.join(' / ');
  });

  await schritt('Planübergreifender Konflikt (Klick in Gesamtansicht + aktivem Plan)', async () => {
    // Dienst von Person im Plan 1 suchen und im Plan 2 am selben Tag denselben Dienst setzen
    const info = await page.evaluate(() => { const s1 = JSON.parse(localStorage.getItem(planSchluessel(plaene.liste[0].id))); const m1 = s1.team.find(t => t.name); const p = s1.plan[m1.id] || {}; const tag = Object.keys(p).find(k => s1.schichtarten.some(x => x.id === p[k] && x.arbeit !== false)); return { tag, art: p[tag], mid: state.team[0].id, gibt: state.schichtarten.some(x => x.id === p[tag]) }; });
    pruef(info.tag && info.gibt, 'kein passender Dienst ' + JSON.stringify(info));
    await page.locator(`#gridBody td.cell[data-id="${info.mid}"][data-iso="${info.tag}"]`).click();
    await page.locator('#zellMenu .zmItem').filter({ hasText: new RegExp('^\\s*' + await page.evaluate(a => kuerzel(a), info.art) + ' ·') }).first().click();
    const rot = await page.locator(`#gridBody td.cell[data-iso="${info.tag}"].fremdkonflikt`).count();
    const rotOben = await page.locator('.planblock td.fremdkonflikt').count();
    await page.locator('button', { hasText: '🛡️ Plan prüfen' }).first().click();
    const t = await page.locator('#ergebnis').textContent();
    pruef(rot === 1 && rotOben >= 1 && /Planübergreifend/.test(t), `rot=${rot} oben=${rotOben}`); return `rot hier ${rot}, im anderen Plan ${rotOben}, Prüfung meldet es`;
  });

  await schritt('Gesamtansicht: Zelle im anderen Plan bearbeiten', async () => {
    const blk = page.locator('.planblock').first(); pruef(await blk.count(), 'keine Gesamtansicht');
    const td = blk.locator('td.cell').nth(15); const iso = await td.getAttribute('data-iso'); const mid = await td.getAttribute('data-id'); const pid = await td.getAttribute('data-plan');
    await td.click(); pruef(await page.locator('#zellMenu').isVisible(), 'Menü fehlt');
    await page.locator('#zellMenu .zmItem', { hasText: 'Wunschfrei' }).first().click();
    const wert = await page.evaluate(([pid, mid, iso]) => JSON.parse(localStorage.getItem(planSchluessel(pid))).plan[mid][iso], [pid, mid, iso]);
    pruef(wert === 'WUNSCHFREI', 'Wert ' + wert); return 'gespeichert im richtigen Plan, aktiv jetzt: ' + await page.evaluate(() => aktiverPlan().name);
  });

  await schritt('Auto-Plan respektiert anderen Plan', async () => {
    await page.selectOption('#planWahl', { label: 'Patient B' });
    await page.evaluate(() => { state.plan = {}; speichernLokal(); renderGrid(); });
    await page.locator('button', { hasText: 'Plan automatisch vervollständigen' }).first().click(); await jaFallsGefragt(); await page.waitForTimeout(400); await modalZu();
    const g = await page.evaluate(() => pruefeAlles().filter(x => /Planübergreifend/.test(x.text) && x.schwere === 'GESETZ').length);
    pruef(g === 0, g + ' Verstöße'); return '0 planübergreifende Verstöße';
  });

  await schritt('Plan kopieren + Wechseln + Löschen', async () => {
    const vor = await page.locator('#planWahl option').count();
    await page.locator('button', { hasText: '⧉ Plan kopieren' }).click();
    const n1 = await page.locator('#planWahl option').count();
    await page.locator('button', { hasText: '🗑 Plan löschen' }).click(); await jaFallsGefragt();
    const n2 = await page.locator('#planWahl option').count(); pruef(n1 === vor + 1 && n2 === vor, `${vor}/${n1}/${n2}`); return `${vor} → ${n1} → ${n2}`;
  });

  await schritt('Sicherungsdatei (einzeln) speichern + laden', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Sicherungsdatei speichern' }).click()]);
    const p = OUT + '/einzeln.json'; await dl.saveAs(p);
    await page.setInputFiles('#datei', p); await page.waitForTimeout(300);
    return dl.suggestedFilename();
  });

  await schritt('Alle Pläne sichern + laden', async () => {
    const vor = await page.locator('#planWahl option').count();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Alle Pläne sichern' }).click()]);
    const p = OUT + '/alle.json'; await dl.saveAs(p); const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    await page.locator('label', { hasText: 'Alle Pläne laden' }).locator('input').setInputFiles(p); await page.waitForTimeout(300);
    const nach = await page.locator('#planWahl option').count(); pruef(nach === vor + j.plaene.length, `${vor}+${j.plaene.length}≠${nach}`);
    // wieder aufräumen
    for (let i = 0; i < j.plaene.length; i++) { await page.selectOption('#planWahl', { index: nach - 1 - i }); await page.locator('button', { hasText: '🗑 Plan löschen' }).click(); await jaFallsGefragt(); }
    return `${j.plaene.length} Pläne in Datei, geladen, wieder entfernt`;
  });

  await schritt('CSV-Export', async () => { const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Plan als CSV' }).click()]); return dl.suggestedFilename(); });
  await schritt('Drucken', async () => { await page.locator('button', { hasText: 'Dienstplan drucken' }).first().click(); await page.waitForTimeout(300); const n = await page.evaluate(() => window.__gedruckt || 0); await modalZu(); pruef(n >= 1, 'print nicht aufgerufen'); return 'print() aufgerufen'; });
  await schritt('Protokoll & Freigabe', async () => { await page.locator('button', { hasText: 'Protokoll' }).first().click(); pruef(await modalOffen(), 'kein Fenster'); await modalZu(); return 'ok'; });
  await schritt('Handbuch', async () => { await page.locator('button', { hasText: 'Handbuch' }).first().click(); pruef(await modalOffen(), 'kein Fenster'); const t = await page.locator('#modal').textContent(); await modalZu(); return /Dienstpl|Plan/.test(t) ? 'ok' : 'Inhalt?'; });
  await schritt('Einrichtungs-Assistent', async () => { await page.locator('button', { hasText: 'Einrichtungs-Assistent' }).first().click(); pruef(await modalOffen(), 'kein Fenster'); await modalZu(); return 'ok'; });

  await schritt('Lizenz (Klick, Tippfehler O statt 0)', async () => {
    await page.locator('button', { hasText: 'Lizenzschlüssel eingeben' }).click();
    await page.fill('#lizF', 'Timea Sarkany'); await page.fill('#lizK', 'dpw oeadt 3c14d'); await page.locator('button', { hasText: 'Freischalten' }).click();
    const t = await page.locator('#lizStreifen').textContent(); pruef(/Lizenziert für Timea Sarkany/.test(t), t); return t.trim().slice(0, 60);
  });

  await schritt('Monat wechseln', async () => { await page.fill('#monat', '2027-01'); await page.locator('#monat').dispatchEvent('change'); const m = await page.evaluate(() => state.monat.join('-')); return m; });

  await schritt('Neu laden: Daten + Pläne bleiben', async () => {
    const vor = await page.evaluate(() => ({ n: plaene.liste.length, aktiv: aktiverPlan().name }));
    await page.reload(); const nach = await page.evaluate(() => ({ n: plaene.liste.length, aktiv: aktiverPlan().name, liz: lizAktiv() }));
    pruef(vor.n === nach.n && vor.aktiv === nach.aktiv && nach.liz, JSON.stringify([vor, nach])); return JSON.stringify(nach);
  });

  for (const sp of ['sr', 'hu', 'de']) {
    await schritt('Sprache ' + sp, async () => {
      const opts = await page.locator('#sprachWahl option').evaluateAll(o => o.map(x => x.value)); pruef(opts.includes(sp), 'Optionen ' + opts);
      await page.selectOption('#sprachWahl', sp); await page.waitForTimeout(300);
      await page.locator('#ergebnis').scrollIntoViewIfNeeded();
      return (await page.locator('.planleiste').textContent()).replace(/\s+/g, ' ').trim().slice(0, 70);
    });
  }

  await schritt('Handy-Ansicht 390 px', async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
    const breit = await page.evaluate(() => document.documentElement.scrollWidth); await page.screenshot({ path: OUT + '/handy.png', fullPage: false });
    await page.locator('.planleiste').screenshot({ path: OUT + '/handy-leiste.png' });
    pruef(breit <= 400, 'Seite breiter als Bildschirm: ' + breit); return 'scrollWidth ' + breit;
  });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.locator('.planleiste').screenshot({ path: OUT + '/leiste.png' });
  await page.locator('#allePlaene').screenshot({ path: OUT + '/alle.png' }).catch(() => {});

  await schritt('Alles leeren', async () => { await page.locator('button', { hasText: 'Alles leeren' }).click(); await jaFallsGefragt(); await modalZu(); return await page.locator('#status').textContent(); });

  await browser.close();
  for (const [s, n, i] of ergebnisse) console.log(`${s === 'OK' ? '✔' : '✘'} ${n}${i ? ' — ' + i : ''}`);
  console.log('\nKonsolenfehler: ' + (fehlerKonsole.length ? '\n  ' + [...new Set(fehlerKonsole)].join('\n  ') : 'keine'));
})();
