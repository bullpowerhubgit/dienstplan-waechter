// 60-h-Woche innerhalb EINES Plans: Handeintrag wird als GESETZ gemeldet, Auto-Plan hält sie ein (mehrere Zufallsläufe)
const { chromium } = require(process.env.PW || 'playwright');
const U = (process.argv[2] || 'http://127.0.0.1:8792/index.html');
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const p = await b.newPage(); const f = []; p.on('pageerror', e => f.push(e.message));
  const ok = (c, m) => console.log((c ? '✔ ' : '✘ ') + m);
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=🏥 Pflege-Vorlage laden'); const ja = p.locator('#modal.offen button', { hasText: 'Ja' }); if (await ja.count()) await ja.first().click();
  const r = await p.evaluate(() => { state.monat = [2027, 2]; state.team = ['Quinn', 'Rosa', 'Sven', 'Gabi', 'Kira'].map(n => Object.assign(neuerMitarbeiter(), { name: n, soll_stunden: 160 })); state.plan = {}; aufbauen();
    const zw = state.schichtarten.filter(s => s.arbeit !== false && +s.dauer >= 12); const a = zw[0].id, q = state.team[0].id;
    for (const t of ['01', '02', '03', '05', '06', '07']) setZelle(q, '2027-02-' + t, a);
    const v = pruefeAlles().filter(x => x.schwere === 'GESETZ' && /über 60 h pro Woche/.test(x.text));
    return { schicht: zw[0].name + ' ' + zw[0].dauer + ' h', v: v.map(x => x.mitarbeiter + ': ' + x.text) }; });
  ok(r.v.length === 1 && r.v[0].startsWith('Quinn: 72 h in der Woche ab 01.02.2027'), 'Handeintrag 6 × ' + r.schicht + ' gemeldet: ' + r.v.join(' | '));
  const r2 = await p.evaluate(() => { const q = state.team[0].id; setZelle(q, '2027-02-07', ''); return pruefeAlles().filter(x => /über 60 h pro Woche/.test(x.text)).length; });
  ok(r2 === 0, 'Nach Entfernen eines Dienstes (60 h) keine Meldung');
  let schlimmste = 0, offenSumme = 0;
  for (let i = 0; i < 12; i++) {
    const x = await p.evaluate(() => { state.plan = {}; autoFuellen(true, true);
      let max = 0; for (const m of state.team) { const w = {}; for (const [t, a] of dienste(m.id)) if (istArbeit(a)) { const k = wocheMontag(t); w[k] = (w[k] || 0) + dauer(a); } max = Math.max(max, ...Object.values(w), 0); }
      return { max, offen: pruefeLueckenListe().reduce((a, y) => a + y.fehlt, 0), gesetz: pruefeAlles().filter(y => y.schwere === 'GESETZ').length }; });
    schlimmste = Math.max(schlimmste, x.max); offenSumme += x.offen; if (x.gesetz) console.log('   Lauf ' + i + ': ' + x.gesetz + ' GESETZ-Meldungen');
  }
  ok(schlimmste <= 60, 'Auto-Plan 12 Zufallsläufe: höchste Woche ' + schlimmste + ' h (offene Dienste gesamt ' + offenSumme + ')');
  ok(!f.length, 'Seitenfehler: ' + (f.join(' | ') || 'keine')); await b.close(); })();
