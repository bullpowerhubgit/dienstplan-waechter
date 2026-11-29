import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { engine, tag } from './engine.mjs';

// Wörterbuch und Schlüssel-Funktion unverändert aus index.html laden
const html = fs.readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
const DATEN = JSON.parse(html.match(/const DATEN = (\{.*?\});\s*\n/s)[1]);
const quelle = html.slice(html.indexOf('  function schluessel(text, namen){'), html.indexOf('  function uebersetze(roh){'));
const ctx = vm.createContext({});
vm.runInContext("const esc=s=>s.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&');\n" + quelle + '\nglobalThis.schluessel=schluessel;', ctx);
const schluessel = (text, namen) => { ctx.t = text; ctx.n = namen; return JSON.parse(vm.runInContext('JSON.stringify(schluessel(t,n))', ctx)); };

/** Übersetzt wie die App: erst nur Personennamen als Platzhalter, dann auch Schichtnamen. */
function uebersetze(sprache, text, personen, schichten) {
  const d = DATEN[sprache];
  if (d[text] !== undefined) return d[text];
  for (const namen of [personen, [...personen, ...schichten]]) {
    const { key, werte } = schluessel(text, namen);
    if (d[key] !== undefined) return d[key].replace(/\{(\d+)\}/g, (x, i) => (werte[+i] == null ? '' : d[werte[+i]] ?? werte[+i]));
  }
  return null;
}
const platzhalter = (s) => new Set([...s.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]));

test('Wörterbuch: beide Sprachen sind vorhanden und jede Übersetzung nutzt nur Platzhalter ihres Schlüssels', () => {
  assert.deepEqual(Object.keys(DATEN).sort(), ['hu', 'sr']);
  for (const sprache of ['sr', 'hu']) {
    const fehler = [];
    for (const [k, v] of Object.entries(DATEN[sprache])) {
      const imSchluessel = platzhalter(k);
      for (const p of platzhalter(v)) if (!imSchluessel.has(p)) fehler.push(`${k.slice(0, 60)} → {${p}}`);
      if (!String(v).trim()) fehler.push(`${k.slice(0, 60)} → leer`);
    }
    assert.deepEqual(fehler, [], `${sprache}: Übersetzung verweist auf unbekannte Platzhalter`);
  }
});

// Eigene Schichtnamen, wie eine Einrichtung sie anlegen würde – nicht die der Vorlage
const SCHICHTEN = [
  { id: 'FR', name: 'Frühschicht', kuerzel: 'FR', start: '06:00', dauer: 8, nacht: false, qual: '', minBesetzung: 1 },
  { id: 'SP', name: 'Spätschicht', kuerzel: 'SP', start: '14:00', dauer: 8, nacht: false, qual: '', minBesetzung: 0 },
  { id: 'NA', name: 'Nachtwache', kuerzel: 'NA', start: '22:00', dauer: 8, nacht: true, qual: 'examiniert', minBesetzung: 1 },
  { id: 'LA', name: 'Langer Dienst', kuerzel: 'LA', start: '07:00', dauer: 13, nacht: false, qual: '', minBesetzung: 0 },
  { id: 'F8', name: 'Früh acht', kuerzel: 'F8', start: '08:00', dauer: 8, nacht: false, qual: '', minBesetzung: 0 }
];
const tage = (art, ...ds) => Object.fromEntries(ds.map((d) => [tag(d), art]));
const team = [
  { id: 'a', name: 'Anna', vertrag: 'Vollzeit', soll_stunden: 16, urlaub: [tag(20)], wunschfrei: [tag(21)], urlaubAnspruch: 0, regel: { folge: 2, tag: 2, nacht: 1 } },
  { id: 'b', name: 'Ben', vertrag: 'Minijob', soll_stunden: 8, qualifikationen: ['examiniert'] },
  { id: 'c', name: 'Cem', vertrag: 'Vollzeit', soll_stunden: 160 },
  { id: 'd', name: 'Dana', vertrag: 'Teilzeit', soll_stunden: 80, springer: true }
];
const plan = {
  a: { ...tage('SP', 3), ...tage('FR', 4, 5, 6, 20, 21), ...tage('NA', 10, 11), ...tage('FR', 12), ...tage('LA', 25) },
  b: { ...tage('NA', 3, 4, 5, 6), ...tage('FR', 8) },
  c: { ...tage('FR', 3, 4, 5, 6, 7), ...tage('NA', 14, 15, 16) },
  d: { ...tage('SP', 17), ...tage('F8', 18, 22) }
};

function alleMeldungen(einstellungen) {
  const e = engine({ team, plan, schichtarten: SCHICHTEN, einstellungen });
  const out = [];
  for (const m of e.call('pruefeAlles')) out.push((m.tag ? `· ${m.tag.split('-').reverse().join('.')}: ` : ': ') + m.text);   // so setzt die App die Zeile zusammen
  for (const art of ['FR', 'NA', 'LA']) {
    const r = e.call('werKannEinspringen', tag(12), art, false);
    out.push(...r.abgelehnt);
  }
  return [...new Set(out)];
}

for (const [name, einstellungen] of [['Standard', {}], ['mit Pflege-Ausnahme', { pflegeAusnahme: { an: true, ausgleichH: 12, zeitraumTage: 28 } }]]) {
  test(`Prüfmeldungen mit eigenen Schichtnamen sind in Serbisch und Ungarisch übersetzt (${name})`, () => {
    const meldungen = alleMeldungen(einstellungen);
    assert.ok(meldungen.length >= 15, `zu wenige Meldungen im Testplan: ${meldungen.length}`);
    const personen = team.map((m) => m.name);
    const schichten = SCHICHTEN.map((s) => s.name);
    for (const sprache of ['sr', 'hu']) {
      const fehlt = meldungen.filter((m) => uebersetze(sprache, m, personen, schichten) === null);
      assert.deepEqual(fehlt, [], `${sprache}: Meldungen ohne Übersetzung`);
    }
  });
}

test('Übersetzte Meldung enthält Zahlen, Datum und den eigenen Schichtnamen', () => {
  const text = '· 04.11.2026: nur 8.0 h Ruhe nach Spätschicht (03.11.2026) vor Frühschicht — Minimum 11 h (§ 5 ArbZG).';
  for (const sprache of ['sr', 'hu']) {
    const u = uebersetze(sprache, text, ['Anna'], ['Frühschicht', 'Spätschicht']);
    assert.ok(u, sprache);
    for (const teil of ['04.11.2026', '8.0', 'Spätschicht', '03.11.2026', 'Frühschicht', '11', '§ 5 ArbZG']) assert.ok(u.includes(teil), `${sprache}: „${teil}" fehlt in „${u}"`);
    assert.ok(u.indexOf('Spätschicht') < u.indexOf('Frühschicht'), `${sprache}: Reihenfolge der Schichten vertauscht`);
    assert.doesNotMatch(u, /\{\d+\}/);
  }
});
