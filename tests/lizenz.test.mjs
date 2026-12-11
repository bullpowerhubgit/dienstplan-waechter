import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { engine } from './engine.mjs';

const e = engine();
const lizPruefeMit = e.fn('lizPruefeMit');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const PUB = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64url');
const ausstellen = (obj, key = privateKey) => {
  const payload = Buffer.from(JSON.stringify(obj));
  return payload.toString('base64url') + '.' + sign(null, payload, key).toString('base64url');
};
const basis = { f: 'Muster GmbH', e: '2027-12-31', p: 'pro', i: 1001 };
const heute = new Date('2026-12-11T12:00:00');

test('Lizenz: gültige Lizenz wird akzeptiert', async () => {
  const r = await lizPruefeMit(ausstellen(basis), PUB, [], heute);
  assert.deepEqual([r.ok, r.firma, r.plan, r.bis], [true, 'Muster GmbH', 'pro', '2027-12-31']);
});
test('Lizenz: manipulierte Firma wird abgelehnt', async () => {
  const [, sig] = ausstellen(basis).split('.');
  const fake = Buffer.from(JSON.stringify({ ...basis, f: 'Betrüger AG' })).toString('base64url');
  const r = await lizPruefeMit(fake + '.' + sig, PUB, [], heute);
  assert.deepEqual([r.ok, r.grund], [false, 'signatur']);
});
test('Lizenz: verlängertes Ablaufdatum wird abgelehnt', async () => {
  const [, sig] = ausstellen(basis).split('.');
  const fake = Buffer.from(JSON.stringify({ ...basis, e: '2099-12-31' })).toString('base64url');
  assert.equal((await lizPruefeMit(fake + '.' + sig, PUB, [], heute)).ok, false);
});
test('Lizenz: Signatur eines fremden Schlüssels wird abgelehnt', async () => {
  const r = await lizPruefeMit(ausstellen(basis, generateKeyPairSync('ed25519').privateKey), PUB, [], heute);
  assert.deepEqual([r.ok, r.grund], [false, 'signatur']);
});
test('Lizenz: abgelaufen wird abgelehnt, am Ablauftag gilt sie noch', async () => {
  assert.deepEqual(Object.values(await lizPruefeMit(ausstellen({ ...basis, e: '2026-12-10' }), PUB, [], heute)).slice(0, 2), [false, 'abgelaufen']);
  assert.equal((await lizPruefeMit(ausstellen({ ...basis, e: '2026-12-11' }), PUB, [], heute)).ok, true);
});
test('Lizenz: gesperrte ID wird abgelehnt', async () => {
  const r = await lizPruefeMit(ausstellen(basis), PUB, [1001], heute);
  assert.deepEqual([r.ok, r.grund], [false, 'gesperrt']);
});
test('Lizenz: kaputte Formate und abgeschnittene Links werden abgelehnt', async () => {
  const gut = ausstellen(basis);
  for (const t of ['', 'abc', 'a.b', '.', null, undefined, 'x.y.z', '###.###', gut.slice(0, 40), gut.slice(0, -5), gut + '.x', 'DPW-ABCDE-12345']) {
    assert.equal((await lizPruefeMit(t, PUB, [], heute)).ok, false, `Token: ${t}`);
  }
});
test('Lizenz: Sonderzeichen im Firmennamen bleiben unverändert', async () => {
  const r = await lizPruefeMit(ausstellen({ ...basis, f: 'Čaković & Szabó Kft. <b>' }), PUB, [], heute);
  assert.deepEqual([r.ok, r.firma], [true, 'Čaković & Szabó Kft. <b>']);
});
test('Lizenz: Lizenz ohne Firma oder mit kaputtem Datum wird abgelehnt', async () => {
  for (const o of [{ ...basis, f: '' }, { ...basis, e: '31.12.2027' }, { ...basis, f: 5 }]) assert.equal((await lizPruefeMit(ausstellen(o), PUB, [], heute)).ok, false);
});
test('Lizenz: in der App steht nur ein öffentlicher Schlüssel (32 Byte), kein privater', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = html.match(/const LIZ_PUB = '([A-Za-z0-9_-]+)'/);
  assert.ok(m); assert.equal(Buffer.from(m[1], 'base64url').length, 32);
  assert.ok(!/PRIVATE KEY/.test(html));
});
