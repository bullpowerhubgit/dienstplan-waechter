import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine, tag, kurz, SCHICHTEN } from './engine.mjs';

const anna = { id: 'a', name: 'Anna' };
const ben = { id: 'b', name: 'Ben' };
const tage = (art, ...ds) => Object.fromEntries(ds.map((d) => [tag(d), art]));

test('Urlaub und Wunschfrei: Dienst im Urlaub ist ein Verstoß, an Wunschfrei eine Fairness-Meldung', () => {
  const e = engine({ team: [{ ...anna, urlaub: [tag(5)], wunschfrei: [tag(6)] }], plan: { a: tage('F', 5, 6, 7) } });
  assert.deepEqual(kurz(e.call('pruefeWunschUrlaub', true)), ['GESETZ:Anna', 'FAIRNESS:Anna']);
  assert.deepEqual(kurz(e.call('pruefeWunschUrlaub', false)), ['GESETZ:Anna']);   // Wunschfrei-Prüfung abgeschaltet
});

test('Qualifikation: fehlende Qualifikation wird gemeldet, Groß- und Kleinschreibung ist egal', () => {
  const e = engine({ team: [anna, { ...ben, qualifikationen: ['Examiniert'] }], plan: { a: tage('X', 3), b: tage('X', 3) } });
  const v = e.call('pruefeQualifikation');
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
  assert.match(v[0].text, /erfordert Qualifikation „examiniert“ — fehlt/);
});

test('Soll-Stunden: Abweichung über der Toleranz wird gemeldet, nur der gewählte Monat zählt', () => {
  const e = engine({ team: [{ ...anna, soll_stunden: 16 }], plan: { a: { ...tage('F', 3), [tag(30, 10)]: 'F', [tag(1, 12)]: 'F' } } });
  const v = e.call('pruefeStunden', 4);
  assert.deepEqual(kurz(v), ['HINWEIS:Anna']);
  assert.match(v[0].text, /8 h im Monat geplant vs\. Soll 16 h \(-8 h\)/);
  assert.deepEqual(e.call('pruefeStunden', 8), []);
});

test('Soll-Stunden: Minijob über dem Stunden-Deckel ist ein Verstoß', () => {
  const e = engine({ team: [{ ...anna, vertrag: 'Minijob', soll_stunden: 16 }], plan: { a: tage('F', 3, 5, 7) } });
  const v = e.call('pruefeStunden', 100);
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
  assert.match(v[0].text, /Minijob: 24 h im Monat geplant, Stunden-Deckel 16 h/);
});

test('Nacht-Fairness: zu großer Abstand wird gemeldet, Personen ohne Dienst zählen nicht mit', () => {
  const team = [anna, ben, { id: 'c', name: 'Cem' }];
  const e = engine({ team, plan: { a: tage('N', 3, 4, 10, 11), b: { ...tage('N', 3), ...tage('F', 10) } } });
  const v = e.call('pruefeNachtFairness', 2);
  assert.deepEqual(kurz(v), ['FAIRNESS:Anna']);
  assert.match(v[0].text, /4 Nachtdienste vs\. 1 bei Ben \(Abstand 3, max\. 2\)/);
  assert.match(v[0].text, /über 2 aktive Personen/);
  assert.deepEqual(e.call('pruefeNachtFairness', 3), []);
});

test('Dienstdauer: Dienst über der Höchstarbeitszeit wird gemeldet', () => {
  const e = engine({ team: [anna], plan: { a: { ...tage('L', 3), ...tage('F', 5) } } });
  const v = e.call('pruefeDienstdauer', 12);
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
  assert.match(v[0].text, /Lang dauert 13 h — über 12 h Höchstarbeitszeit \(§ 3 ArbZG/);
});

test('Dienste in Folge: Block über der Grenze wird gemeldet, persönliche Grenze hat Vorrang', () => {
  const plan = { a: tage('F', 3, 4, 5, 6), b: tage('F', 3, 4, 5, 6) };
  const e = engine({ team: [anna, { ...ben, regel: { folge: 5 } }], plan });
  const v = e.call('pruefeDiensteInFolge', 3);
  assert.deepEqual(kurz(v), ['FAIRNESS:Anna']);
  assert.match(v[0].text, /4 Dienste am Stück \(03\.11\.2026–06\.11\.2026\) — erlaubt sind max\. 3/);
});

test('Dienste in Folge: ein freier Tag trennt zwei Blöcke', () => {
  const e = engine({ team: [anna], plan: { a: tage('F', 3, 4, 5, 7, 8, 9) } });
  assert.deepEqual(e.call('pruefeDiensteInFolge', 3), []);
});

test('Nächte in Folge werden getrennt von Tagdiensten gezählt', () => {
  const e = engine({ team: [anna], plan: { a: { ...tage('N', 3, 4, 5), ...tage('F', 10, 11, 12) } } });
  assert.deepEqual(kurz(e.call('pruefeNaechteInFolge', 2)), ['FAIRNESS:Anna']);
  assert.deepEqual(e.call('pruefeTagdiensteInFolge', 3), []);
});

test('Mindestbesetzung: unbesetzte Tage werden gezählt, Unqualifizierte zählen nicht', () => {
  const schichtarten = SCHICHTEN.map((s) => (s.id === 'X' ? { ...s, minBesetzung: 1 } : s));
  const team = [anna, { ...ben, qualifikationen: ['examiniert'] }];
  const e = engine({ team, schichtarten, plan: { a: tage('X', 1, 2), b: tage('X', 2, 3) } });
  const v = e.call('pruefeMindestbesetzung');
  assert.deepEqual(kurz(v), ['LUECKE:Fachdienst']);
  assert.match(v[0].text, /Fachdienst \(qualifiziert\): an 28 Tag\(en\) NICHT besetzt \(Mind\. 1\) — 28 Tage\./);   // November hat 30 Tage, besetzt sind der 2. und 3.
  assert.equal(e.call('pruefeLueckenListe').length, 28);
});

test('Urlaubskonto: Überziehung wird gemeldet, doppelt eingetragene Tage zählen einmal', () => {
  const team = [{ ...anna, urlaubAnspruch: 2, urlaub: [tag(3), tag(4)] }];
  const ok = engine({ team, plan: { a: { [tag(4)]: 'URLAUB' } } });
  assert.deepEqual(ok.call('pruefeUrlaubskonto'), []);
  const zuViel = engine({ team, plan: { a: { [tag(4)]: 'URLAUB', [tag(5)]: 'URLAUB' } } });
  const v = zuViel.call('pruefeUrlaubskonto');
  assert.deepEqual(kurz(v), ['HINWEIS:Anna']);
  assert.match(v[0].text, /3 Urlaubstage im Jahr 2026 eingetragen, Anspruch 2 — 1 Tag\(e\) über dem Rest/);
});

test('Gesamtprüfung: Meldungen sind nach Schwere sortiert, abgeschaltete Regeln melden nichts', () => {
  const schichtarten = SCHICHTEN.map((s) => (s.id === 'X' ? { ...s, minBesetzung: 1 } : s));
  const team = [{ ...anna, soll_stunden: 32, vertrag: 'Teilzeit' }];
  const plan = { a: { [tag(3)]: 'S', [tag(4)]: 'F', [tag(5)]: 'F', [tag(6)]: 'F' } };
  const alle = engine({ team, schichtarten, plan }).call('pruefeAlles');
  assert.deepEqual([...new Set(alle.map((m) => m.schwere))], ['LUECKE', 'GESETZ', 'FAIRNESS']);

  const ohne = engine({ team, schichtarten, plan, einstellungen: { folge: { an: false }, tagFolge: { an: false } } }).call('pruefeAlles');
  assert.deepEqual([...new Set(ohne.map((m) => m.schwere))], ['LUECKE', 'GESETZ']);
});

test('Sauberer Plan: keine Meldungen', () => {
  const team = [{ ...anna, soll_stunden: 24, vertrag: 'Teilzeit' }];
  assert.deepEqual(engine({ team, plan: { a: tage('F', 3, 4, 10) } }).call('pruefeAlles'), []);
});

test('Feiertage: bewegliche und länderspezifische Tage stimmen für 2026', () => {
  const e = engine();
  const ostern = new Date(e.call('osterSonntag', 2026));
  assert.deepEqual([ostern.getFullYear(), ostern.getMonth() + 1, ostern.getDate()], [2026, 4, 5]);
  assert.equal(e.call('feiertageImMonat', 2026, 1, 'BY')[6], 'Heilige Drei Könige');
  assert.equal(e.call('feiertageImMonat', 2026, 1, 'NW')[6], undefined);
  assert.ok(e.call('feiertageImMonat', 2026, 4, 'NW')[3], 'Karfreitag am 3. April');
  assert.ok(e.call('feiertageImMonat', 2026, 4, 'NW')[6], 'Ostermontag am 6. April');
  assert.ok(e.call('feiertageImMonat', 2026, 5, 'HH')[14], 'Christi Himmelfahrt am 14. Mai');
  assert.ok(e.call('feiertageImMonat', 2026, 6, 'BY')[4], 'Fronleichnam am 4. Juni in Bayern');
  assert.equal(e.call('feiertageImMonat', 2026, 6, 'BE')[4], undefined);
  assert.ok(e.call('feiertageImMonat', 2026, 11, 'SN')[18], 'Buß- und Bettag am 18. November in Sachsen');
  assert.equal(e.call('feiertageImMonat', 2026, 11, 'BY')[18], undefined);
  assert.ok(e.call('feiertageImMonat', 2026, 10, 'BY')[3], 'Tag der Deutschen Einheit');
});
