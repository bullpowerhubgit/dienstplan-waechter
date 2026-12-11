#!/usr/bin/env node
// Stellt eine signierte Lizenz aus und gibt den Freischalt-Link aus.
// Aufruf:  node tools/lizenz-signieren.mjs "Firma GmbH" 2027-12-31 [pro]
// Privater Schlüssel: Umgebungsvariable DPW_LIZ_KEY oder ~/dienstplan-waechter/lizenz/private.pem (NIE ins Repo!)
// Jede Lizenz wird mit ID in lizenzen.csv neben dem Schlüssel protokolliert (für Sperrliste LIZ_GESPERRT).
import { sign, createPrivateKey, createPublicKey } from 'node:crypto';
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const [firma, ablauf, plan = 'pro'] = process.argv.slice(2);
if (!firma || !firma.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(ablauf || '') || isNaN(new Date(ablauf + 'T12:00:00'))) {
  console.error('Aufruf: node tools/lizenz-signieren.mjs "Firma GmbH" JJJJ-MM-TT [pro]'); process.exit(2);
}
const pfad = process.env.DPW_LIZ_KEY || join(homedir(), 'dienstplan-waechter', 'lizenz', 'private.pem');
if (!existsSync(pfad)) { console.error('Privater Schlüssel fehlt: ' + pfad); process.exit(1); }
const key = createPrivateKey(readFileSync(pfad));
const pub = createPublicKey(key).export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64url');
const app = new URL('../index.html', import.meta.url);
if (existsSync(app) && !readFileSync(app, 'utf8').includes(`const LIZ_PUB = '${pub}'`)) {
  console.error('Achtung: Der öffentliche Schlüssel in index.html passt nicht zu diesem privaten Schlüssel.'); process.exit(1);
}
const id = Date.now();
const payload = Buffer.from(JSON.stringify({ f: firma.trim(), e: ablauf, p: plan, i: id }));
const token = payload.toString('base64url') + '.' + sign(null, payload, key).toString('base64url');
appendFileSync(join(dirname(pfad), 'lizenzen.csv'), `${new Date().toISOString()};${id};${JSON.stringify(firma.trim())};${ablauf};${plan}\n`, { mode: 0o600 });
console.log(`Lizenz-ID ${id} für "${firma.trim()}" bis ${ablauf} (${plan})`);
console.log('https://bullpowerhubgit.github.io/dienstplan-waechter/#l=' + token);
