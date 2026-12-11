// Browser-Test: signierte Lizenz (Link, Eingabefeld, Neustart, Manipulation, Ablauf, abgeschnitten, alter Schlüssel)
const { chromium } = require(process.env.PW || 'playwright');
const H = require(process.env.LIZ_HELFER || './liz-helfer.cjs');
const U = process.argv[2] || 'http://127.0.0.1:8792/index.html';
(async () => { const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const f = [];
  let n = 0, k = 0; const ok = (c, m) => { n++; if (c) k++; console.log((c ? '✔ ' : '✘ ') + m); };
  const neu = async () => { const c = await b.newContext(); await H.testSchluessel(c); const p = await c.newPage(); p.on('pageerror', e => f.push(e.message)); p.on('dialog', d => { f.push('DIALOG ' + d.message()); d.dismiss(); }); return [c, p]; };
  const warte = p => p.waitForFunction(() => document.getElementById('lizStreifen') && document.getElementById('lizStreifen').textContent.length > 5).then(() => p.waitForTimeout(250));
  const streifen = p => p.textContent('#lizStreifen');
  // 1 Link
  let [c, p] = await neu(); const tok = H.lizToken('Pflege Süd & Co <b>', '2027-12-31');
  await p.goto(U + '#l=' + tok); await warte(p);
  ok(await p.evaluate(() => lizAktiv()) && (await streifen(p)).includes('Pflege Süd & Co <b>') && (await streifen(p)).includes('31.12.2027'), 'Freischalt-Link: aktiv, Firma (HTML-Zeichen als Text) und „gültig bis 31.12.2027“');
  ok(!(await p.evaluate(() => location.hash)), 'Link-Code wird aus der Adresszeile entfernt');
  ok(await p.evaluate(() => !!JSON.parse(localStorage.getItem('dienstplan-waechter-lizenz')).token && !('ok' in JSON.parse(localStorage.getItem('dienstplan-waechter-lizenz')))), 'Gespeichert wird nur der Code, kein „lizenziert = true“');
  await p.reload(); await warte(p); ok(await p.evaluate(() => lizAktiv()), 'Nach Neustart erneut geprüft und aktiv');
  // Manipulation im Speicher
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('dienstplan-waechter-lizenz')); const [a, s] = l.token.split('.'); const d = JSON.parse(atob(a.replace(/-/g, '+').replace(/_/g, '/'))); d.e = '2099-12-31'; l.token = btoa(JSON.stringify(d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.' + s; localStorage.setItem('dienstplan-waechter-lizenz', JSON.stringify(l)); });
  await p.reload(); await warte(p); ok(!(await p.evaluate(() => lizAktiv())) && (await streifen(p)).includes('Signatur'), 'Manipuliertes Ablaufdatum im Speicher → Testversion mit Hinweis');
  await p.evaluate(() => localStorage.setItem('dienstplan-waechter-lizenz', JSON.stringify({ firma: 'X', schluessel: 'DPW-AAAAA-BBBBB', ok: true }))); await p.reload(); await warte(p);
  ok(!(await p.evaluate(() => lizAktiv())), 'Selbst erfundener Schlüssel / „ok:true“ im Speicher → nicht aktiv'); await c.close();
  // 2 Eingabefeld
  [c, p] = await neu(); await p.goto(U); await warte(p); await p.click('#lizStreifen button:has-text("Lizenzschlüssel eingeben")');
  await p.fill('#lizK', 'https://irgendwo/#l=' + H.lizToken('Timea Sarkany', '2036-12-31')); await p.click('#modal.offen >> text=Freischalten'); await warte(p);
  ok(await p.evaluate(() => lizAktiv() && lizFirma() === 'Timea Sarkany'), 'Ganzer Link ins Feld eingefügt → aktiv, Firma aus der Lizenz');
  await p.click('text=Lizenz entfernen'); await p.click('#lizStreifen button:has-text("Lizenzschlüssel eingeben")');
  await p.fill('#lizK', H.lizToken('Alt GmbH', '2026-01-31')); await p.click('#modal.offen >> text=Freischalten'); await p.waitForTimeout(300);
  ok((await p.textContent('#lizMsg')).includes('abgelaufen') && !(await p.evaluate(() => lizAktiv())), 'Abgelaufene Lizenz → Meldung „abgelaufen“');
  await p.fill('#lizK', H.lizToken('X GmbH').slice(0, -10) + 'AAAAAAAAAA'); await p.click('#modal.offen >> text=Freischalten'); await p.waitForTimeout(300);
  ok(/ungültig|unvollständig/.test(await p.textContent('#lizMsg')), 'Beschädigter Code → Meldung'); await c.close();
  // 3 abgeschnittener Link
  [c, p] = await neu(); await p.goto(U + '#l=' + H.lizToken('Timea Sarkany').slice(0, 30)); await warte(p);
  ok(await p.isVisible('#lizK') && (await p.textContent('#lizMsg')).includes('teilweise') && !(await p.inputValue('#lizF')), 'Abgeschnittener Link → Eingabe offen, Hinweis, kein Unsinn im Firmenfeld'); await c.close();
  // 4 alter Schlüssel (Übergangsfrist)
  [c, p] = await neu(); await p.goto(U); await warte(p); const altGilt = await p.evaluate(() => lizAltGueltig());
  await p.evaluate(s => localStorage.setItem('dienstplan-waechter-lizenz', JSON.stringify({ firma: 'Timea Sarkany', schluessel: s })), H.lizBerechne('Timea Sarkany')); await p.reload(); await warte(p);
  ok(await p.evaluate(() => lizAktiv()) === altGilt && (!altGilt || (await streifen(p)).includes('alter Schlüssel')), 'Alter Schlüssel: ' + (altGilt ? 'gilt noch, mit Hinweis auf neue Lizenz' : 'nach Frist nicht mehr gültig'));
  await p.evaluate(() => { LIZ_STAND = { ok: false }; }); await c.close();
  ok(!f.length, 'keine Seitenfehler/Dialoge: ' + (f.join(' | ') || 'keine'));
  console.log(`${k}/${n} ok`); await b.close(); process.exit(k === n ? 0 : 1); })();
