const { chromium } = require(process.env.PW || 'playwright');
const U = (process.argv[2] || 'http://127.0.0.1:8792/index.html');
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const f = [];
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); p.on('pageerror', e => f.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload();
  // Pflege-Vorlage (T/N je 12 h, Mind. 1) + 7 Mitarbeiter im ersten Plan
  await p.click('text=🏥 Pflege-Vorlage laden'); const ja = p.locator('#modal.offen button', { hasText: 'Ja' }); if (await ja.count()) await ja.first().click();
  await p.evaluate(() => { state.monat = [2027, 1]; const namen = ['Anna', 'Ben', 'Carla', 'Dario', 'Eva', 'Femi', 'Gabi', 'Hans', 'Ida', 'Jonas', 'Kira', 'Lea'];
    state.team = namen.map(n => Object.assign(neuerMitarbeiter(), { name: n, soll_stunden: 160 })); state.plan = {}; speichernLokal(); aufbauen(); });
  await p.fill('#planName', 'Patient A'); await p.locator('#planName').dispatchEvent('input');
  // Mehrere Pläne per Klick anlegen
  await p.locator('button', { hasText: 'Mehrere Pläne anlegen' }).click();
  await p.locator('#mpZeilen .mpName').nth(0).fill('Patient B'); await p.locator('#mpZeilen .mpName').nth(1).fill('Patient C'); await p.locator('#modal.offen button', { hasText: 'Anlegen' }).click();
  const plaeneNamen = await p.locator('#planWahl option').allTextContents();
  const status1 = await p.locator('#status').textContent();
  // Alle gemeinsam erstellen
  const t0 = Date.now(); await p.locator('button', { hasText: 'Alle Dienstpläne gemeinsam erstellen' }).click(); const dauer = Date.now() - t0;
  const tabelle = await p.locator('#modal.offen tbody tr').allTextContents();
  const fazit = await p.locator('#modal.offen').textContent();
  await p.locator('#modal.offen button', { hasText: 'OK' }).click();
  // Unabhängige Prüfung: dieselbe Person darf sich zeitlich nirgends überschneiden, Ruhe >= 11 h
  const pruef = await p.evaluate(() => {
    const alle = []; for (const pl of plaene.liste) { const s = pl.id === plaene.aktiv ? state : JSON.parse(localStorage.getItem(planSchluessel(pl.id)));
      for (const m of s.team) for (const [tag, c] of Object.entries(s.plan[m.id] || {})) { const d = s.schichtarten.find(x => x.id === c); if (!d || d.arbeit === false) continue;
        const [y, mo, dd] = tag.split('-').map(Number), [h, mi] = d.start.split(':').map(Number), st = new Date(y, mo - 1, dd, h, mi).getTime(); alle.push({ wer: m.name, plan: pl.name, st, en: st + d.dauer * 3600e3 }); } }
    let ueber = 0, ruhe = 0; const proPerson = {};
    for (const x of alle) (proPerson[x.wer] = proPerson[x.wer] || []).push(x);
    for (const l of Object.values(proPerson)) { l.sort((a, b) => a.st - b.st); for (let i = 1; i < l.length; i++) { if (l[i].st < l[i - 1].en) ueber++; else if ((l[i].st - l[i - 1].en) / 3600e3 < 11) ruhe++; } }
    const plaeneProPerson = Object.fromEntries(Object.entries(proPerson).map(([k, l]) => [k, [...new Set(l.map(x => x.plan))].length]));
    return { dienste: alle.length, ueberschneidungen: ueber, ruheUnter11: ruhe, plaeneProPerson };
  });
  const bloecke = await p.locator('.planblock').count();
  await p.locator('.planleiste').screenshot({ path: require('node:os').tmpdir()+'/leiste-neu.png' });
  await p.setViewportSize({ width: 390, height: 844 }); await p.locator('.planleiste').screenshot({ path: require('node:os').tmpdir()+'/leiste-handy.png' });
  const breit = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log('Pläne:', plaeneNamen.join(' | ')); console.log('Status:', status1);
  console.log('Ergebnis-Tabelle (' + dauer + ' ms):'); tabelle.forEach(t => console.log('   ' + t)); console.log('Fazit:', /Alle Pläne vollständig besetzt/.test(fazit) ? 'alle besetzt, keine Konflikte' : fazit.slice(-160));
  console.log('Unabhängige Prüfung:', JSON.stringify(pruef)); console.log('Gesamtansicht-Blöcke:', bloecke, '· Handy-Breite:', breit);
  console.log('Fehler:', f.length ? f : 'keine'); await b.close();
})();
