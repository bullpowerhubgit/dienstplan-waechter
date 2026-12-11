import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine, tag } from './engine.mjs';

// November 2026: 1. = Sonntag (Allerheiligen in BY), 7. = Samstag, 8. = Sonntag, 9. = Montag, 11. = Mittwoch
const p = (id, name, pro = {}, extra = {}) => ({ id, name, vertrag: 'Vollzeit', soll_stunden: 160, pro, ...extra });
const von = (v, name) => v.filter((x) => x.mitarbeiter === name).map((x) => x.schwere + ' ' + x.text);
const lohn = (e, i = 0) => e.run(`return proLohnMonat(state.team[${i}]);`);

test('Zuschläge § 3b EStG: Nachtdienst Samstag→Sonntag wird in Nacht, 0–4 Uhr und Sonntag zerlegt', () => {
  const e = engine({ team: [p('a', 'Anna', { lohn: 20 })], plan: { a: { [tag(7)]: 'N' } } });
  const r = lohn(e);
  assert.equal(r.std, 8);
  assert.equal(r.nacht, 4);        // Sa 22–24 + So 4–6
  assert.equal(r.nacht0004, 4);    // So 0–4 (Dienstbeginn vor 0 Uhr)
  assert.equal(r.sonntag, 6);      // So 0–6
  assert.equal(r.grundlohn, 160);
  assert.equal(r.zuschlag, 20 + 32 + 60);
  assert.equal(r.gesamt, 272);
});

test('Feiertag zählt als Feiertag und nicht zusätzlich als Sonntag; ohne Stundenlohn keine Kosten', () => {
  const e = engine({ team: [p('a', 'Anna', { lohn: 10 }), p('b', 'Ben')], plan: { a: { [tag(1)]: 'F' }, b: { [tag(1)]: 'F' } } });
  const r = lohn(e);
  assert.equal(r.feiertag, 8);
  assert.equal(r.sonntag, 0);
  assert.equal(r.zuschlag, 100);   // 8 h × 10 € × 125 %
  assert.equal(lohn(e, 1).gesamt, 0);
  assert.equal(e.call('proKostenPlan'), 180);
});

test('Zuschlagssätze sind einstellbar', () => {
  const e = engine({ team: [p('a', 'Anna', { lohn: 20 })], plan: { a: { [tag(7)]: 'N' } } });
  e.run(`proStateNorm(state); state.pro.zuschlag.sonntag = 0; state.pro.zuschlag.nacht0004 = 25;`);
  assert.equal(lohn(e).zuschlag, 20 + 20);
});

test('Ist-Zeit ersetzt die Planzeit; zu kurze Pause ist ein Gesetzesverstoß (§ 4 ArbZG)', () => {
  const e = engine({ team: [p('a', 'Anna', { lohn: 10 })], plan: { a: { [tag(10)]: 'F', [tag(11)]: 'F' } } });
  e.run(`proStateNorm(state); state.ist['a|${tag(10)}'] = {von:'06:00', bis:'15:00', pause:30}; state.ist['a|${tag(11)}'] = {von:'06:00', bis:'16:00', pause:15};`);
  assert.equal(lohn(e).std, 8.5 + 9.75);
  const v = von(e.call('pruefeProAlles'), 'Anna');
  assert.equal(v.length, 1);
  assert.match(v[0], /^GESETZ Ist-Zeit 06:00–16:00: nur 15 min Pause – bei über 9 h Arbeit mindestens 45 min \(§ 4 ArbZG\)/);
});

test('Stempeluhr-Zeit an einem Tag ohne Plan zählt mit', () => {
  const e = engine({ team: [p('a', 'Anna', { lohn: 10 })], plan: {} });
  e.run(`proStateNorm(state); state.ist['a|${tag(12)}'] = {von:'08:00', bis:'12:00', pause:0};`);
  assert.equal(lohn(e).std, 4);
  assert.deepEqual(e.call('proIstOhnePlan', 'a'), [tag(12)]);
});

test('Mutterschutz: Nachtarbeit und über 8,5 h verboten, Sonntag nur Hinweis', () => {
  const e = engine({ team: [p('a', 'Anna', { muschutz: true })], plan: { a: { [tag(10)]: 'N', [tag(12)]: 'L', [tag(8)]: 'F', [tag(16)]: 'F' } } });
  const v = von(e.call('pruefeProAlles'), 'Anna');
  assert.ok(v.some((x) => /^GESETZ Mutterschutz: Arbeit zwischen 20 und 6 Uhr/.test(x)));
  assert.ok(v.some((x) => /^GESETZ Mutterschutz: 13 h Arbeit – höchstens 8,5 h/.test(x)));
  assert.ok(v.some((x) => /^HINWEIS Mutterschutz: Sonn- und Feiertagsarbeit/.test(x)));
  assert.equal(v.length, 3);   // Frühdienst am Montag ist erlaubt
});

test('Jugendarbeitsschutz: unter 18 höchstens 8 h, keine Nacht, 12 h Ruhe, höchstens 5 Tage pro Woche', () => {
  const plan = { a: { [tag(9)]: 'F', [tag(10)]: 'F', [tag(11)]: 'F', [tag(12)]: 'F', [tag(13)]: 'S', [tag(14)]: 'F', [tag(18)]: 'L', [tag(20)]: 'N' } };
  const e = engine({ team: [p('a', 'Azubi', { geburt: '2010-03-01' })], plan });
  const v = von(e.call('pruefeProAlles'), 'Azubi');
  assert.ok(v.some((x) => /6 Arbeitstage in der Woche ab 09\.11\.2026 – höchstens 5 \(§ 15 JArbSchG\)/.test(x)));
  assert.ok(v.some((x) => /13 h Arbeit – höchstens 8 h täglich \(§ 8 JArbSchG\)/.test(x)));
  assert.ok(v.some((x) => /zwischen 20 und 6 Uhr ist verboten \(§ 14 JArbSchG\)/.test(x)));
  assert.ok(v.some((x) => /nur 8 h Ruhe – mindestens 12 h \(§ 13 JArbSchG\)/.test(x)));   // Spät 13. bis 22 Uhr, Früh 14. ab 6 Uhr
  // Erwachsen (18 geworden): keine dieser Meldungen
  const e2 = engine({ team: [p('a', 'Azubi', { geburt: '2008-01-01' })], plan });
  assert.deepEqual(von(e2.call('pruefeProAlles'), 'Azubi'), []);
});

test('§ 11 ArbZG: mehr als (Sonntage im Jahr − 15) gearbeitete Sonntage werden gemeldet', () => {
  const sonntage = []; for (let d = new Date(2026, 0, 4); d.getFullYear() === 2026; d.setDate(d.getDate() + 7)) sonntage.push(`2026-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  assert.equal(sonntage.length, 52);
  const plan37 = Object.fromEntries(sonntage.slice(-37).map((t) => [t, 'F']));
  assert.deepEqual(von(engine({ team: [p('a', 'Anna')], plan: { a: plan37 } }).call('pruefeProAlles'), 'Anna').filter((x) => /§ 11/.test(x)), []);
  const plan38 = Object.fromEntries(sonntage.slice(-38).map((t) => [t, 'F']));
  const v = von(engine({ team: [p('a', 'Anna')], plan: { a: plan38 } }).call('pruefeProAlles'), 'Anna').filter((x) => /§ 11/.test(x));
  assert.equal(v.length, 1);
  assert.match(v[0], /^GESETZ 38 Sonntage im Jahr 2026 gearbeitet .*höchstens 37/);
});

test('Verfügbarkeit: Dienst an einem nicht verfügbaren Tag ist eine Fairness-Meldung und sperrt die Vertretung', () => {
  const e = engine({ team: [p('a', 'Anna', { verf: { 3: 'nein', 4: 'nacht' } }), p('b', 'Ben')], plan: { a: { [tag(11)]: 'F', [tag(12)]: 'N' } } });
  const v = von(e.call('pruefeProAlles'), 'Anna');
  assert.deepEqual(v, ['FAIRNESS laut Verfügbarkeit mittwochs nicht verfügbar.']);
  const r = e.call('werKannEinspringen', tag(18), 'F', false);       // 18.11. = Mittwoch
  assert.deepEqual(r.geeignet.map((g) => g.name), ['Ben']);
  assert.ok(r.abgelehnt.some((x) => x.startsWith('⛔ Anna: laut Verfügbarkeit mittwochs')));
  assert.equal(e.call('proSperrGrund', e.state().team[0], tag(19), 'F'), 'Donnerstags nur für Nachtdienste verfügbar.');
  assert.equal(e.call('proSperrGrund', e.state().team[0], tag(19), 'N'), '');
});

test('Sperre für Mutterschutz und Jugendliche in Auto-Plan und Vertretung', () => {
  const e = engine({ team: [p('a', 'Anna', { muschutz: true }), p('b', 'Azubi', { geburt: '2010-03-01' }), p('c', 'Cem')] });
  const r = e.call('werKannEinspringen', tag(10), 'N', false);
  assert.deepEqual(r.geeignet.map((g) => g.name), ['Cem']);
  assert.match(e.call('proSperrGrund', e.state().team[0], tag(10), 'N'), /Mutterschutz/);
  assert.match(e.call('proSperrGrund', e.state().team[1], tag(10), 'L'), /Jugendarbeitsschutz/);
  assert.equal(e.call('proSperrGrund', e.state().team[1], tag(10), 'F'), '');
});

test('Schichttausch: nur Partner ohne neuen Gesetzesverstoß; die Probe verändert den Plan nicht', () => {
  const plan = { a: { [tag(10)]: 'F' }, b: { [tag(9)]: 'S', [tag(12)]: 'F' }, c: { [tag(14)]: 'F' } };
  const e = engine({ team: [p('a', 'Anna'), p('b', 'Ben'), p('c', 'Cem')], plan });
  const vorher = e.state().plan;
  const opt = e.call('proTauschOptionen', 'a', tag(10), 15);
  // Ben 12.: Ben hätte Spät am 9. und Früh am 10. = 8 h Ruhe → kein Partner. Ben 9.: Spät wandert zu Anna → erlaubt.
  assert.deepEqual(opt.map((o) => o.name + ' ' + o.tag2), ['Ben ' + tag(9), 'Cem ' + tag(14)]);
  assert.deepEqual(e.state().plan, vorher);
  assert.equal(e.call('proTauschAusfuehren', 'a', tag(10), 'c', tag(14)), true);
  const nach = e.state().plan;
  assert.equal(nach.a[tag(14)], 'F'); assert.equal(nach.a[tag(10)], undefined);
  assert.equal(nach.c[tag(10)], 'F'); assert.equal(nach.c[tag(14)], undefined);
});

test('Schichtmuster: Rhythmus ab Startdatum, Urlaub und Wunschfrei bleiben frei, unbekannte Kürzel werden abgelehnt', () => {
  const e = engine({ team: [p('a', 'Anna', { muster: { folge: 'F,F,N,-', start: tag(1) } }, { urlaub: [tag(2)], wunschfrei: [tag(5)] })], plan: { a: { [tag(3)]: 'S' } } });
  const r = e.run(`return proMusterAnwenden(state.team[0], false);`);
  const pl = e.state().plan.a;
  assert.equal(pl[tag(1)], 'F');
  assert.equal(pl[tag(2)], undefined);   // Urlaub
  assert.equal(pl[tag(3)], 'S');         // vorhanden, nicht überschrieben
  assert.equal(pl[tag(4)], 'FREI');
  assert.equal(pl[tag(5)], undefined);   // Wunschfrei
  assert.equal(pl[tag(6)], 'F');
  assert.equal(pl[tag(7)], 'N');
  assert.equal(r.n, 30 - 3);
  e.run(`return proMusterAnwenden(state.team[0], true);`);
  assert.equal(e.state().plan.a[tag(3)], 'N');
  assert.deepEqual(e.call('proMusterLesen', 'F, Q, -').fehler, ['Q']);
});

test('Prüfungen verändern den Zustand nicht (auch ohne Mitarbeiter-Details)', () => {
  const e = engine({ team: [{ id: 'a', name: 'Anna' }], plan: { a: { [tag(10)]: 'F' } } });
  const vorher = e.state();
  e.call('pruefeProAlles'); e.call('proSperrGrund', e.state().team[0], tag(10), 'F'); e.call('proKostenPlan');
  assert.deepEqual(e.state(), vorher);
});
