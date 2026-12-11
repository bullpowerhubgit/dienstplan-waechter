// Lädt die Prüf-Engine unverändert aus index.html und führt sie in einer abgeschotteten
// Umgebung aus. So testen wir genau den Code, den Nutzer im Browser bekommen.
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HTML = fileURLToPath(new URL('../index.html', import.meta.url));
const START = '<script>\n/* ====';
const ENDE = '/* ---------- UI ---------- */';

function engineQuelle() {
  const html = fs.readFileSync(HTML, 'utf8');
  const von = html.indexOf(START);
  const bis = html.indexOf(ENDE);
  if (von < 0 || bis < von) throw new Error('Engine-Abschnitt in index.html nicht gefunden (Markierungen geändert?)');
  return html.slice(von + '<script>\n'.length, bis);
}

/** Einfache Schichtarten für Tests mit leicht nachrechenbaren Zeiten. */
export const SCHICHTEN = [
  { id: 'F', name: 'Früh', kuerzel: 'F', start: '06:00', dauer: 8, nacht: false, qual: '', minBesetzung: 0 },
  { id: 'M', name: 'Mittel', kuerzel: 'M', start: '09:00', dauer: 8, nacht: false, qual: '', minBesetzung: 0 },
  { id: 'S', name: 'Spät', kuerzel: 'S', start: '14:00', dauer: 8, nacht: false, qual: '', minBesetzung: 0 },
  { id: 'N', name: 'Nacht', kuerzel: 'N', start: '22:00', dauer: 8, nacht: true, qual: '', minBesetzung: 0 },
  { id: 'L', name: 'Lang', kuerzel: 'L', start: '07:00', dauer: 13, nacht: false, qual: '', minBesetzung: 0 },
  { id: 'X', name: 'Fachdienst', kuerzel: 'X', start: '08:00', dauer: 8, nacht: false, qual: 'examiniert', minBesetzung: 0 },
  { id: 'FZA', name: 'Freizeitausgleich', kuerzel: 'FZA', start: '00:00', dauer: 0, nacht: false, qual: '', minBesetzung: 0, arbeit: false }
];

/** Tag im Testmonat November 2026 als ISO-Datum. */
export const tag = (d, monat = 11, jahr = 2026) => `${jahr}-${String(monat).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * Erzeugt eine frische Engine mit eigenem Zustand.
 * team: [{ id, name, ...}], plan: { id: { '2026-11-01': 'F' } }
 */
export function engine({ team = [], plan = {}, schichtarten = SCHICHTEN, einstellungen = {}, monat = [2026, 11], min_ruhe_h = 11, bundesland = 'BY' } = {}) {
  const ctx = vm.createContext({ console, crypto: globalThis.crypto, atob, TextDecoder });
  vm.runInContext(engineQuelle(), ctx, { filename: 'index.html (Engine)' });

  ctx.__init = { team, plan, schichtarten, einstellungen, monat, min_ruhe_h, bundesland };
  vm.runInContext(`{
    const i = JSON.parse(JSON.stringify(__init));
    const e = stdEinstellungen();
    for (const k in i.einstellungen) e[k] = Object.assign({}, e[k], i.einstellungen[k]);
    state = { monat: i.monat, min_ruhe_h: i.min_ruhe_h, bundesland: i.bundesland, schichtarten: i.schichtarten,
      einstellungen: e, plan: i.plan, patienten: [], zuordnung: {},
      team: i.team.map(m => Object.assign(neuerMitarbeiter(), m)) };
  }`, ctx);

  /** Ruft eine Funktion der Engine auf und gibt das Ergebnis als normales Objekt zurück. */
  const call = (name, ...args) => {
    ctx.__args = args;
    const out = vm.runInContext(`JSON.stringify(${name}(...__args) ?? null)`, ctx);
    return JSON.parse(out);
  };
  const state = () => JSON.parse(vm.runInContext('JSON.stringify(state)', ctx));
  /** Führt einen Code-Block in der Engine aus (z. B. Zustand setzen) und gibt sein Ergebnis zurück. */
  const run = (code) => JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })() ?? null)`, ctx));
  /** Liefert eine Engine-Funktion direkt (z. B. für async-Funktionen). */
  const fn = (name) => vm.runInContext(name, ctx);
  return { call, state, run, fn };
}

/** Kurzform: nur Schwere und Mitarbeiter je Meldung. */
export const kurz = (meldungen) => meldungen.map((m) => `${m.schwere}:${m.mitarbeiter}`);
