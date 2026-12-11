import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine, tag } from './engine.mjs';

const person = (id, name, extra = {}) => ({ id, name, vertrag: 'Teilzeit', soll_stunden: 80, ...extra });
const namen = (r) => r.geeignet.map((g) => g.name);
const grund = (r, name) => r.abgelehnt.find((a) => a.includes(name)) || null;

test('Wer bereits arbeitet, krank ist oder Urlaub hat, wird mit Begründung abgelehnt', () => {
  const team = [person('a', 'Anna'), person('b', 'Ben'), person('c', 'Cem'), person('d', 'Dana', { urlaub: [tag(10)] }), person('e', 'Emil')];
  const plan = { a: { [tag(10)]: 'S' }, b: { [tag(10)]: 'KRANK' }, c: { [tag(10)]: 'URLAUB' } };
  const r = engine({ team, plan }).call('werKannEinspringen', tag(10), 'F', false);
  assert.deepEqual(namen(r), ['Emil']);
  assert.match(grund(r, 'Anna'), /arbeitet an dem Tag schon \(Spät\)/);
  assert.match(grund(r, 'Ben'), /krank gemeldet/);
  assert.match(grund(r, 'Cem'), /Urlaub/);
  assert.match(grund(r, 'Dana'), /Urlaub/);
});

test('Wer durch das Einspringen die Ruhezeit verletzen würde, wird abgelehnt', () => {
  const team = [person('a', 'Anna'), person('b', 'Ben')];
  const plan = { a: { [tag(9)]: 'S' } };                         // Spät endet 22:00, Früh beginnt 06:00
  const r = engine({ team, plan }).call('werKannEinspringen', tag(10), 'F', false);
  assert.deepEqual(namen(r), ['Ben']);
  assert.match(grund(r, 'Anna'), /nur 8\.0 h Ruhe nach Spät/);
});

test('Auch die Ruhezeit vor dem nächsten Dienst wird beachtet', () => {
  const team = [person('a', 'Anna')];
  const plan = { a: { [tag(11)]: 'F' } };                        // Einspringen im Spät am 10. → nur 8 h bis Früh am 11.
  const r = engine({ team, plan }).call('werKannEinspringen', tag(10), 'S', false);
  assert.deepEqual(namen(r), []);
  assert.match(grund(r, 'Anna'), /nur 8\.0 h Ruhe nach Spät/);
});

test('Fehlende Qualifikation schließt aus', () => {
  const team = [person('a', 'Anna'), person('b', 'Ben', { qualifikationen: ['examiniert'] })];
  const r = engine({ team }).call('werKannEinspringen', tag(10), 'X', false);
  assert.deepEqual(namen(r), ['Ben']);
  assert.match(grund(r, 'Anna'), /Qualifikation „examiniert“ fehlt/);
});

test('Wunschfrei schützt, außer im ausdrücklichen Notfall-Modus', () => {
  const team = [person('a', 'Anna', { wunschfrei: [tag(10)] })];
  const normal = engine({ team }).call('werKannEinspringen', tag(10), 'F', false);
  assert.deepEqual(namen(normal), []);
  assert.match(grund(normal, 'Anna'), /Wunschfrei/);
  const notfall = engine({ team }).call('werKannEinspringen', tag(10), 'F', { mitWunschfrei: true });
  assert.deepEqual(namen(notfall), ['Anna']);
  assert.equal(notfall.geeignet[0].wfBruch, true);
});

test('Reihenfolge: Springer zuerst, danach wer die meisten Stunden offen hat', () => {
  const team = [
    person('a', 'Anna', { soll_stunden: 40 }),
    person('b', 'Ben', { soll_stunden: 120 }),
    person('c', 'Cem', { soll_stunden: 20, springer: true })
  ];
  const r = engine({ team }).call('werKannEinspringen', tag(10), 'F', false);
  assert.deepEqual(namen(r), ['Cem', 'Ben', 'Anna']);
});

test('Die Probe verändert den Plan nicht', () => {
  const team = [person('a', 'Anna'), person('b', 'Ben')];
  const plan = { a: { [tag(9)]: 'S' } };
  const e = engine({ team, plan });
  const vorher = e.state();
  e.call('werKannEinspringen', tag(10), 'F', false);
  assert.deepEqual(e.state(), vorher);
});

test('Einspringen in einen überlangen Dienst wird als Warnung ausgewiesen, nicht verschwiegen', () => {
  const team = [person('a', 'Anna')];
  const r = engine({ team }).call('werKannEinspringen', tag(10), 'L', false);
  assert.deepEqual(namen(r), ['Anna']);
  assert.ok(r.geeignet[0].warnungen.some((w) => /Lang dauert 13 h — über 12 h/.test(w)));
});
