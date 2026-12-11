# Dienstplan-Wächter

Dienstplan-Prüfer für die Pflege: Schichten planen, gegen Arbeitszeitregeln prüfen und bei Krankmeldung passende Einspringer finden. Läuft vollständig im Browser, ohne Server und ohne Datenbank.

> **English summary:** A staff rota checker for nursing services. It validates shift plans against German working-time law (rest periods under § 5 ArbZG), staffing minimums and qualifications, and suggests who can cover a sick call. Runs entirely in the browser as an offline-capable PWA, no backend. The rule engine is covered by 36 automated tests.

**Live:** [App öffnen](https://bullpowerhubgit.github.io/dienstplan-waechter/) · [Produktseite](https://bullpowerhubgit.github.io/dienstplan-waechter/werbung.html)

> Testversion. Das Tool ist eine Planungshilfe und keine Rechtsberatung. Es besetzt keine Dienste von selbst und blockiert nichts – die Entscheidung trifft immer ein Mensch.

## Was es kann

- **Plan prüfen:** Ruhezeiten nach § 5 ArbZG (inkl. Pflege-Ausnahme, einstellbar), Dienste und Nächte in Folge, Mindestbesetzung je Schicht, nötige Qualifikation
- **Fairness:** Verteilung von Nacht- und Wochenenddiensten, Wunschfrei und Urlaub
- **Einspringer-Finder:** zeigt bei Krankmeldung, wer ohne Ruhezeit-, Qualifikations- oder Wunschfrei-Konflikt übernehmen kann
- **Automatisch vervollständigen:** füllt leere Pflichtdienste mit passenden, verfügbaren Personen als Vorschlag
- **Mehrere Teams und Dienstpläne gleichzeitig:** beliebig viele Pläne (z. B. je Patient, Station oder Team), alle untereinander sichtbar und direkt bearbeitbar. Arbeitet dieselbe Person (gleicher Name) in mehreren Plänen, wird planübergreifend geprüft: Überschneidung, Ruhezeit, Urlaub/Krank, mehr als 60 h pro Woche. Auto-Plan und Einspringer-Finder halten das ein. Alle Pläne lassen sich in einer Datei sichern und laden
- **Stunden- und Urlaubskonto:** Soll/Ist, Übertrag, Resturlaub; jeder Urlaubstag zählt 8 h aufs Ist
- **Feiertage** je Bundesland, 19 vordefinierte Pflege-Dienstarten, optionale Planung je Patient (1:1-Versorgung)
- **Ausgabe:** Druckansicht im Querformat, CSV-Export, Sicherungsdatei zum Speichern und Laden
- **🗺️ Regionalleitung-Cockpit:** alle Pläne und Mitarbeiter auf einen Blick: Besetzungsgrad, offene Dienste, Gesetzesverstöße, Über- und Minusstunden, Urlaub (8 h je Tag), Krankenquote, Freigabestand. Dazu eine Besetzungs-Heatmap je Tag und Plan und eine priorisierte Aufgabenliste mit Ein-Klick-Aktionen.
  - **Autopilot:** besetzt leere Pflichtdienste, schließt Lücken mit Personal aus anderen Plänen (Personalpool), gleicht Überstunden aus und legt fehlerfreie Pläne zur Freigabe vor. Er läuft nur regelkonform (ArbZG, auch die 60-h-Woche über alle Pläne), ändert keine Handeinträge und keine freigegebenen Pläne und sichert vorher automatisch.
  - **Krankmeldung und Urlaub über alle Pläne:** Vertretung wird automatisch gesucht. Urlaub lässt sich vorher prüfen, Urlaub während einer Krankheit wird zu Krank (§ 9 BUrlG).
  - **Weitere Funktionen:** nächsten Monat für alle planen, alle fehlerfreien Pläne freigeben, Bericht als CSV und zum Drucken.
- **Sprachen:** Deutsch, Serbisch, Kroatisch, Ungarisch, Rumänisch, Ukrainisch
- **Installierbar** als Web-App (PWA), auch offline nutzbar

## Technik

| Bereich | Umsetzung |
|---|---|
| Oberfläche und Logik | eine einzelne HTML-Datei, reines JavaScript ohne Framework und ohne Build-Schritt |
| Datenhaltung | `localStorage` im Browser des Nutzers |
| Offline | Service Worker (`sw.js`) und Web-App-Manifest |
| Hosting | GitHub Pages |
| Qualitätssicherung | 36 automatische Tests der Prüflogik, dazu ein Prüfskript für HTML-Struktur, Verweise und Skript-Syntax |

## Aufbau

```
index.html             Die Anwendung (Oberfläche, Prüflogik, Übersetzungen)
werbung.html           Produkt- und Preisseite
impressum.html         Impressum
datenschutz.html       Datenschutzhinweise
fonts/                 Schriften der Produktseite (lokal, SIL Open Font License)
sw.js                  Service Worker für den Offline-Betrieb
manifest.webmanifest   Web-App-Manifest
icon-*.png             App-Symbole
Dienstplan-Waechter.html   Weiterleitung von der früheren Adresse auf die App
tests/                 Tests der Prüflogik (Ruhezeit, Regeln, Einspringer, Feiertage)
.github/               automatische Prüfung
```

## Lokal starten

```bash
git clone https://github.com/bullpowerhubgit/dienstplan-waechter.git
cd dienstplan-waechter
python3 -m http.server 8000
```

Danach <http://localhost:8000> öffnen. Ein lokaler Webserver ist nötig, weil Service Worker nicht über `file://` laufen.

## Tests

```bash
npm test
```

36 Tests für die Prüflogik, ohne Abhängigkeiten (eingebauter Test-Runner von Node 20+). Die Tests laden die Engine unverändert aus `index.html` und prüfen damit genau den Code, der im Browser läuft:

- **Ruhezeit nach § 5 ArbZG:** Spät auf Früh, Nachtdienst über Mitternacht, Monatswechsel, genau 11 Stunden, Pflege-Ausnahme mit und ohne Ausgleich
- **Weitere Regeln:** Urlaub und Wunschfrei, Qualifikation, Soll-Stunden und Minijob-Deckel, Nacht-Fairness, Höchstarbeitszeit, Dienste und Nächte in Folge, Mindestbesetzung, Urlaubskonto
- **Einspringer-Finder:** Ablehnung mit Begründung, Ruhezeit vor und nach dem Einsatz, Reihenfolge der Vorschläge, Plan bleibt bei der Probe unverändert
- **Feiertage 2026:** bewegliche und länderspezifische Tage

Zusätzlich prüft ein Skript HTML-Struktur, lokale Verweise und Skript-Syntax:

```bash
npm run check
```

Benötigt Python 3.9+ und Node.js. Beides lässt sich als Workflow „Prüfung" über GitHub Actions starten.

## Datenschutz

Plan-Daten (Namen, Dienste, Wünsche) bleiben im Browser des Geräts und werden nicht übertragen. Zur Reichweitenmessung zählt [GoatCounter](https://www.goatcounter.com/) ohne Cookies Seitenaufrufe und einzelne Klicks wie „Prüfen" oder „Drucken". Schriften liegen lokal im Repo, es gibt keine Verbindung zu Google Fonts. Einzelheiten stehen in den [Datenschutzhinweisen](https://bullpowerhubgit.github.io/dienstplan-waechter/datenschutz.html).

## Kontakt

AIITEC · Rudolf Sarkany · <aiitecbuuss@gmail.com> · [aiitec.online](https://www.aiitec.online/)

© 2026 Rudolf Sarkany. Alle Rechte vorbehalten. Der Quelltext ist einsehbar, aber nicht zur Weiterverwendung freigegeben.
