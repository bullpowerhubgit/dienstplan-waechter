// Prüft alle Sprachen: Hauptseite, Plan-Leiste, Dialog „Mehrere Pläne“, Cockpit, Krankmeldung.
// Meldet Texte, die in der Zielsprache noch identisch mit Deutsch sind; für uk zusätzlich Anteil kyrillischer Texte.
const { chromium } = require(process.env.PW || 'playwright');
const U = (process.argv[2] || 'http://127.0.0.1:8792/index.html'); const SPR = (process.argv[3] || 'sr,hr,hu,ro,uk').split(',');
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); await require('./liz-helfer.cjs').testLizenz(p); const f = [];
  p.on('pageerror', e => f.push(e.message));
  await p.goto(U); await p.evaluate(() => localStorage.clear()); await p.reload();
  const opts = await p.locator('#sprachWahl option').allTextContents(); console.log('Sprachwahl:', opts.join(' | '));
  await p.click('text=🏥 Pflege-Vorlage laden'); const ja = p.locator('#modal.offen button', { hasText: 'Ja' }); if (await ja.count()) await ja.first().click();
  await p.evaluate(() => { state.monat = [2027, 4]; state.team = ['Anna', 'Ben', 'Carla', 'Dario', 'Eva'].map(n => Object.assign(neuerMitarbeiter(), { name: n })); state.plan = {}; aktiverPlan().name = 'Patient A'; plaeneSpeichern(); speichernLokal(); aufbauen(); renderPlanLeiste();
    mehrerePlaeneOeffnen(); const n = document.querySelectorAll('#mpZeilen .mpName'), t = document.querySelectorAll('#mpZeilen .mpTeam'); n[0].value = 'Patient B'; t[0].value = 'Anna, Femi, Gabi, Hans'; mehrerePlaeneAnlegen(); });
  const ansichten = {
    'Hauptseite': async () => { await p.evaluate(() => { modalSchliessen(); cpSchliessen && document.getElementById('cockpit') && cpSchliessen(); pruefen(); }); },
    'Mehrere Pläne': async () => { await p.evaluate(() => mehrerePlaeneOeffnen()); },
    'Cockpit': async () => { await p.evaluate(() => { modalSchliessen(); cpOeffnen(); cpPerson(personSchluessel('Anna')); }); },
    'Krankmeldung': async () => { await p.evaluate(() => { cpAbwesenheitDialog('KRANK'); document.getElementById('cpAbwVon').value = '2027-04-06'; document.getElementById('cpAbwBis').value = '2027-04-07'; cpAbwesenheit('KRANK', true); }); },
  };
  const texte = () => p.evaluate(() => { const out = []; const roots = [document.body];
    for (const r of roots) { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const el = n.parentElement; if (!el || el.closest('script,style,textarea,[data-i18n="aus"],#sprachWahl') ) continue; if (el.closest('#cockpit') && !el.closest('#cockpit.offen')) continue;
        const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden' || !el.getClientRects().length) continue;
        const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t && /[A-Za-zÄÖÜäöüß]{3,}/.test(t)) out.push(t); } } return out; });
  const namen = /^(Patient [AB]|Anna|Ben|Carla|Dario|Eva|Femi|Gabi|Hans|Patient A, Patient B|Patient B, Patient A|Plan 1|Deutsch|Srpski|Hrvatski|Magyar|Română|Українська|AIITEC.*|Rudolf Sarkany.*|.*@.*|DPW.*|Dienstplan-Wächter|IHM|CSV|PDF|ArbZG|OK|Status)$/;
  const ergebnis = {};
  for (const [name, fn] of Object.entries(ansichten)) {
    await p.selectOption('#sprachWahl', 'de'); await p.waitForTimeout(150); await fn(); await p.waitForTimeout(250);
    const de = new Set(await texte());
    for (const sp of SPR) { await p.selectOption('#sprachWahl', sp); await p.waitForTimeout(400); const x = await texte();
      const gleich = [...new Set(x.filter(t => de.has(t) && !namen.test(t) && /[a-zäöüß]{4,}/.test(t)))];
      const e = (ergebnis[sp] = ergebnis[sp] || { gleich: new Set(), gesamt: 0, kyr: 0 });
      gleich.forEach(t => e.gleich.add(name + ': ' + t.slice(0, 90))); e.gesamt += x.length; e.kyr += x.filter(t => /[А-Яа-яІіЇїЄєҐґ]/.test(t)).length; }
    await p.selectOption('#sprachWahl', 'de'); await p.waitForTimeout(150);
  }
  for (const sp of SPR) { const e = ergebnis[sp]; console.log(`--- ${sp}: ${e.gleich.size} Texte noch wie Deutsch${sp === 'uk' ? `, kyrillisch ${Math.round(e.kyr / e.gesamt * 100)} % von ${e.gesamt}` : ''}`); [...e.gleich].slice(0, 25).forEach(t => console.log('   ' + t)); }
  console.log('html lang bei uk:', await (async () => { await p.selectOption('#sprachWahl', 'uk'); await p.waitForTimeout(200); return p.evaluate(() => document.documentElement.lang); })());
  console.log('Seitenfehler:', f.length ? f : 'keine'); await b.close();
})();
