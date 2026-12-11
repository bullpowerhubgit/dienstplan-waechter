// Testlizenz für Browser-Tests: eigenes Ed25519-Testschlüsselpaar.
// testLizenz(contextOderPage) tauscht beim Laden der App den öffentlichen Schlüssel gegen den Test-Schlüssel
// (nur im Test, über Playwright-Route) und legt eine damit signierte Lizenz in den Speicher.
const { generateKeyPairSync, sign } = require('node:crypto');
require('node:fs').mkdirSync(require('node:path').join(require('node:os').tmpdir(), 'dw-tests'), { recursive: true });   // Ablage für Screenshots/Downloads der Tests
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const TEST_PUB = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64url');
function lizToken(firma, ablauf = '2099-12-31', plan = 'pro', i = 1) {
  const payload = Buffer.from(JSON.stringify({ f: firma, e: ablauf, p: plan, i }));
  return payload.toString('base64url') + '.' + sign(null, payload, privateKey).toString('base64url');
}
// alte Formel-Schlüssel (gelten in der App bis LIZ_ALT_BIS)
function lizBerechne(firma){const base="AIITEC-DPW-2026|"+String(firma||"").trim().toLowerCase().replace(/\s+/g,' ');let h1=0x811c9dc5>>>0,h2=0x12345678>>>0;
 for(let i=0;i<base.length;i++){h1^=base.charCodeAt(i);h1=Math.imul(h1,0x01000193)>>>0;}for(let i=base.length-1;i>=0;i--){h2^=base.charCodeAt(i);h2=Math.imul(h2,0x85ebca6b)>>>0;}
 const b36=n=>n.toString(36).toUpperCase().padStart(7,'0').slice(-7);const raw=(b36(h1)+b36(h2)).slice(0,10);return "DPW-"+raw.slice(0,5)+"-"+raw.slice(5,10);}
async function testSchluessel(ziel) {   // nur Schlüsseltausch, ohne Lizenz zu setzen
  await ziel.addInitScript(() => { try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.resolve(); } catch (e) {} });   // kein Service Worker im Test → Route greift immer
  await ziel.route(r => /\/(index\.html)?(\?.*)?(#.*)?$/.test(new URL(r).pathname + new URL(r).search), async route => {
    const res = await route.fetch(); let body = await res.text();
    body = body.replace(/const LIZ_PUB = '[A-Za-z0-9_-]+'/, `const LIZ_PUB = '${TEST_PUB}'`);
    await route.fulfill({ response: res, body });
  });
}
async function testLizenz(ziel, firma = 'Testbetrieb') {
  await testSchluessel(ziel);
  await ziel.addInitScript(t => { try { if (!sessionStorage.getItem('keinTestLiz')) localStorage.setItem('dienstplan-waechter-lizenz', JSON.stringify({ token: t })); } catch (e) {} }, lizToken(firma));
}
const LIZ_SCRIPT = `try{ if(!sessionStorage.getItem('keinTestLiz')) localStorage.setItem('dienstplan-waechter-lizenz', JSON.stringify({firma:'Testbetrieb', schluessel:'${lizBerechne('Testbetrieb')}'})); }catch(e){}`;
module.exports = { lizBerechne, lizToken, testLizenz, testSchluessel, TEST_PUB, LIZ_SCRIPT };
