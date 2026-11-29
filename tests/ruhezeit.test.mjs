import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine, tag, kurz } from './engine.mjs';

const anna = { id: 'a', name: 'Anna' };
const ruhe = (plan, opt = {}) => engine({ team: [anna], plan: { a: plan }, ...opt }).call('pruefeRuhezeit', opt.min_ruhe_h ?? 11);

test('Spät auf Früh: 8 Stunden Ruhe sind ein Gesetzesverstoß', () => {
  const v = ruhe({ [tag(3)]: 'S', [tag(4)]: 'F' });
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
  assert.equal(v[0].tag, tag(4));
  assert.match(v[0].text, /nur 8\.0 h Ruhe nach Spät \(03\.11\.2026\) vor Früh — Minimum 11 h \(§ 5 ArbZG\)/);
});

test('Früh auf Früh: 16 Stunden Ruhe sind in Ordnung', () => {
  assert.deepEqual(ruhe({ [tag(3)]: 'F', [tag(4)]: 'F' }), []);
});

test('Genau 11 Stunden Ruhe reichen aus', () => {
  assert.deepEqual(ruhe({ [tag(3)]: 'S', [tag(4)]: 'M' }), []);   // 22:00 bis 09:00
});

test('Nachtdienst endet am Folgetag: Spät am selben Tag verletzt die Ruhezeit', () => {
  const v = ruhe({ [tag(3)]: 'N', [tag(4)]: 'S' });               // Ende 06:00, Beginn 14:00
  assert.equal(v.length, 1);
  assert.match(v[0].text, /nur 8\.0 h Ruhe nach Nacht/);
});

test('Nacht auf Nacht am Folgetag ist in Ordnung', () => {
  assert.deepEqual(ruhe({ [tag(3)]: 'N', [tag(4)]: 'N' }), []);   // 06:00 bis 22:00
});

test('Verstoß über den Monatswechsel wird erkannt', () => {
  const v = ruhe({ [tag(31, 10)]: 'S', [tag(1)]: 'F' });
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
  assert.equal(v[0].tag, tag(1));
});

test('Einträge ohne Arbeit (Freizeitausgleich, Urlaub) unterbrechen die Ruhezeit nicht', () => {
  assert.deepEqual(ruhe({ [tag(3)]: 'S', [tag(4)]: 'FZA', [tag(5)]: 'F' }), []);
  assert.deepEqual(ruhe({ [tag(3)]: 'S', [tag(4)]: 'URLAUB', [tag(5)]: 'F' }), []);
});

test('Einstellbare Mindestruhe: bei 8 Stunden ist Spät auf Früh erlaubt', () => {
  assert.deepEqual(ruhe({ [tag(3)]: 'S', [tag(4)]: 'F' }, { min_ruhe_h: 8 }), []);
});

test('Jede Person wird für sich geprüft', () => {
  const e = engine({ team: [anna, { id: 'b', name: 'Ben' }], plan: { a: { [tag(3)]: 'S' }, b: { [tag(4)]: 'F' } } });
  assert.deepEqual(e.call('pruefeRuhezeit', 11), []);
});

const ausnahme = { pflegeAusnahme: { an: true, ausgleichH: 12, zeitraumTage: 28 } };
const ZEHN = [{ id: 'S', name: 'Spät', start: '14:00', dauer: 8 }, { id: 'F8', name: 'Früh 8 Uhr', start: '08:00', dauer: 8 }, { id: 'F7', name: 'Früh 7 Uhr', start: '07:00', dauer: 8 }];

test('Pflege-Ausnahme: 10 Stunden Ruhe mit späterem Ausgleich sind nur ein Hinweis', () => {
  const v = ruhe({ [tag(3)]: 'S', [tag(4)]: 'F8', [tag(6)]: 'F8' }, { einstellungen: ausnahme, schichtarten: ZEHN });
  assert.deepEqual(kurz(v), ['HINWEIS:Anna']);
  assert.match(v[0].text, /1× Ruhezeit verkürzt nach § 5 Abs\. 2 ArbZG \(Pflege\) — alle rechtzeitig auf mind\. 12 h ausgeglichen/);
});

test('Pflege-Ausnahme: unter 10 Stunden bleibt es ein Gesetzesverstoß', () => {
  const v = ruhe({ [tag(3)]: 'S', [tag(4)]: 'F7' }, { einstellungen: ausnahme, schichtarten: ZEHN });   // 9 Stunden
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
  assert.match(v[0].text, /Minimum 10 h, auch mit Pflege-Ausnahme/);
});

test('Ohne Pflege-Ausnahme sind 10 Stunden ein Gesetzesverstoß', () => {
  const v = ruhe({ [tag(3)]: 'S', [tag(4)]: 'F8' }, { schichtarten: ZEHN });
  assert.deepEqual(kurz(v), ['GESETZ:Anna']);
});

test('Ruhetage nach Nachtblock: Dienst direkt nach dem Ausschlaftag wird gemeldet', () => {
  const e = engine({ team: [anna], plan: { a: { [tag(3)]: 'N', [tag(4)]: 'N', [tag(6)]: 'F' } } });
  const v = e.call('pruefeRuhetageNachNacht', 2);                // Nacht endet am 05.11. um 06:00
  assert.deepEqual(kurz(v), ['HINWEIS:Anna']);
  assert.match(v[0].text, /nur 0 freie\(r\) Tag\(e\) zwischen Nacht-Ende \(05\.11\.2026\) und Früh am 06\.11\.2026 \(empfohlen: 2\)/);
});

test('Ruhetage nach Nachtblock: zwei volle freie Tage genügen', () => {
  const e = engine({ team: [anna], plan: { a: { [tag(3)]: 'N', [tag(4)]: 'N', [tag(8)]: 'F' } } });
  assert.deepEqual(e.call('pruefeRuhetageNachNacht', 2), []);
});
