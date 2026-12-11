# Dienstplan-Wächter

Dienstplan-Prüfer für die Pflege: Schichten planen, gegen Arbeitszeitregeln prüfen und bei Krankmeldung passende Einspringer finden. Läuft vollständig im Browser, ohne Server und ohne Datenbank.

> **English summary:** A staff rota checker for nursing services. It validates shift plans against German working-time law (rest periods under § 5 ArbZG), staffing minimums and qualifications, and suggests who can cover a sick call. Runs entirely in the browser as an offline-capable PWA, no backend. Includes payroll supplements, time clock, iCal export, shift swap, shift patterns and checks for maternity and youth protection. The rule engine is covered by 53 automated tests. Available in 7 languages, including English.

**Live:** [App öffnen](https://bullpowerhubgit.github.io/dienstplan-waechter/) · [Produktseite](https://bullpowerhubgit.github.io/dienstplan-waechter/werbung.html)

> Testversion. Das Tool ist eine Planungshilfe und keine Rechtsberatung. Dienste werden nur auf Knopfdruck automatisch besetzt, immer regelkonform; Handeinträge bleiben, die Freigabe entscheidet ein Mensch.

## Was es kann

- **Plan prüfen:** Ruhezeiten nach § 5 ArbZG (inkl. Pflege-Ausnahme, einstellbar), Dienste und Nächte in Folge, Mindestbesetzung je Schicht, nötige Qualifikation
- **Fairness:** Verteilung von Nacht- und Wochenenddiensten, Wunschfrei und Urlaub
- **Einspringer-Finder:** zeigt bei Krankmeldung, wer ohne Ruhezeit-, Qualifikations- oder Wunschfrei-Konflikt übernehmen kann
- **Automatisch vervollständigen:** füllt leere Pflichtdienste mit passenden, verfügbaren Personen als Vorschlag
- **🚀 Schnellstart:** Namen eintragen und Schichtmodell wählen – der Plan wird sofort automatisch und regelkonform erstellt (auch direkt aus dem Autopilot, wenn noch kein Team existiert)
- **Weitere gesetzliche Prüfungen:** 60-h-Woche (§ 3 ArbZG), mindestens 15 freie Sonntage im Jahr (§ 11 ArbZG), Pausen laut Ist-Zeit (§ 4 ArbZG), Mutterschutz (§§ 4–6 MuSchG), Jugendarbeitsschutz (§§ 8, 13–15 JArbSchG), Verfügbarkeit je Wochentag
- **Mehrere Teams und Dienstpläne gleichzeitig:** beliebig viele Pläne (z. B. je Patient, Station oder Team), alle untereinander sichtbar und direkt bearbeitbar. Arbeitet dieselbe Person (gleicher Name) in mehreren Plänen, wird planübergreifend geprüft: Überschneidung, Ruhezeit, Urlaub/Krank, mehr als 60 h pro Woche. Auto-Plan und Einspringer-Finder halten das ein. Alle Pläne lassen sich in einer Datei sichern und laden
- **Stunden- und Urlaubskonto:** Soll/Ist, Übertrag, Resturlaub; jeder Urlaubstag zählt 8 h aufs Ist
- **Feiertage** je Bundesland, 19 vordefinierte Pflege-Dienstarten, optionale Planung je Patient (1:1-Versorgung)
- **Ausgabe:** Druckansicht im Querformat, CSV-Export, Sicherungsdatei zum Speichern und Laden
- **🧰 Werkzeuge:**
  - **Lohn & Zuschläge:** Grundlohn, Urlaubsentgelt, Nacht-, Sonn- und Feiertagszuschläge nach § 3b EStG (Sätze einstellbar), Personalkosten mit Budget, Lohnexport als CSV mit Lohnarten
  - **Stempeluhr und Ist-Zeiten:** Kommen/Gehen, Ist-Zeit je Dienst mit Pause, Soll/Ist-Vergleich
  - **Kalender & Versand:** iCal-Datei (.ics) je Mitarbeiter oder für das Team, Versand per WhatsApp, E-Mail oder Kopieren
  - **Schichttausch:** zeigt nur Tauschpartner ohne neuen Gesetzesverstoß, Tausch mit einem Klick
  - **Schichtmuster:** wiederkehrende Rhythmen (z. B. T,T,N,N,–,–) ab einem Startdatum
  - **Jahres-Urlaubsplaner, Auswertung (Monat/Jahr, CSV), Notizen und Übergaben je Dienst**
  - **Mitarbeiter-Details:** Personalnummer, Stundenlohn, Geburtsdatum, Mutterschutz, Kontakt, Verfügbarkeit je Wochentag
  - **App-Sperre:** PIN mit automatischer Sperre nach Inaktivität (Sichtschutz, PIN nur als Hash gespeichert)
- **🗺️ Regionalleitungs-Cockpit:** alle Pläne und Mitarbeiter auf einen Blick: Besetzungsgrad, offene Dienste, Gesetzesverstöße, Über- und Minusstunden, Urlaub (8 h je Tag), Krankenquote, Freigabestand. Dazu eine Besetzungs-Heatmap je Tag und Plan und eine priorisierte Aufgabenliste mit Ein-Klick-Aktionen.
  - **Autopilot:** besetzt leere Pflichtdienste, schließt Lücken mit Personal aus anderen Plänen (Personalpool), gleicht Überstunden aus und legt fehlerfreie Pläne zur Freigabe vor. Er läuft nur regelkonform (ArbZG, auch die 60-h-Woche über alle Pläne), ändert keine Handeinträge und keine freigegebenen Pläne und sichert vorher automatisch.
  - **Krankmeldung und Urlaub über alle Pläne:** Vertretung wird automatisch gesucht. Urlaub lässt sich vorher prüfen, Urlaub während einer Krankheit wird zu Krank (§ 9 BUrlG).
  - **Weitere Funktionen:** nächsten Monat für alle planen, alle fehlerfreien Pläne freigeben, Personalkosten, Bericht als CSV und zum Drucken, eigenes Handbuch und Schritt-für-Schritt-Assistent.
  - **Ohne Lizenz:** Vorschau mit allen Funktionen, die Knöpfe arbeiten erst mit Lizenz.
- **Sprachen:** Deutsch, Englisch, Serbisch, Kroatisch, Ungarisch, Rumänisch, Ukrainisch
- **Installierbar** als Web-App (PWA), auch offline nutzbar

## Technik

| Bereich | Umsetzung |
|---|---|
| Oberfläche und Logik | eine einzelne HTML-Datei, reines JavaScript ohne Framework und ohne Build-Schritt |
| Datenhaltung | `localStorage` im Browser des Nutzers |
| Offline | Service Worker (`sw.js`) und Web-App-Manifest |
| Hosting | GitHub Pages |
| Qualitätssicherung | 53 automatische Tests der Prüflogik, dazu ein Prüfskript für HTML-Struktur, Verweise und Skript-Syntax |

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
tests/                 Unit-Tests der Prüflogik und Lizenz; tests/browser/ = Browser-Tests (Playwright)
tools/lizenz-signieren.mjs   stellt signierte Lizenzen aus (privater Schlüssel liegt NICHT im Repo)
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
npm test                 # Unit-Tests (Node 20+, ohne Abhängigkeiten)
npm install && npx playwright install chromium
python3 -m http.server 8792 --bind 127.0.0.1 &
npm run test:browser     # Browser-Tests gegen http://127.0.0.1:8792/index.html
```

**Unit-Tests (63):** Die Tests laden die Engine unverändert aus `index.html` und prüfen damit genau den Code, der im Browser läuft:

- **Ruhezeit nach § 5 ArbZG:** Spät auf Früh, Nachtdienst über Mitternacht, Monatswechsel, genau 11 Stunden, Pflege-Ausnahme mit und ohne Ausgleich
- **Weitere Regeln:** Urlaub und Wunschfrei, Qualifikation, Soll-Stunden und Minijob-Deckel, Nacht-Fairness, Höchstarbeitszeit, Dienste und Nächte in Folge, Mindestbesetzung, Urlaubskonto
- **Einspringer-Finder:** Ablehnung mit Begründung, Ruhezeit vor und nach dem Einsatz, Reihenfolge der Vorschläge, Plan bleibt bei der Probe unverändert
- **Feiertage 2026:** bewegliche und länderspezifische Tage
- **Pro-Funktionen:** Zuschläge nach § 3b EStG, Ist-Zeiten und Pausen, Mutterschutz, Jugendarbeitsschutz, 15 freie Sonntage, Verfügbarkeit, Schichttausch ohne neuen Verstoß, Schichtmuster
- **Lizenz:** gültige Signatur, manipulierte Firma/Ablaufdatum, fremder Schlüssel, abgelaufen, gesperrt, kaputte und abgeschnittene Codes

**Browser-Tests (`tests/browser/`):** Grundfunktionen, Cockpit und Cockpit-Vorschau, Einrichtungs-Assistent, Lizenz, XSS (Schadcode in Namen aus Sicherungsdateien, mit Gegenprobe), App-Sperre, Plan-Vorschläge, Pro-Werkzeuge, 60-h-Woche, mehrere Pläne, Sprachen, Handy-Ansicht. Die Tests tauschen beim Laden nur im Test den öffentlichen Lizenzschlüssel gegen einen Test-Schlüssel aus; der echte private Schlüssel wird dafür nicht gebraucht.

`npm run check` prüft HTML-Struktur, lokale Verweise und Skript-Syntax. Der Workflow „Prüfung“ (GitHub Actions) führt alles bei jedem Push aus.

## Lizenz und Sicherheit

- **Lizenz:** Ed25519-signiert. Die Lizenz enthält Firma, Ablaufdatum, Plan und eine ID und wird offline ausgestellt (`node tools/lizenz-signieren.mjs "Firma GmbH" 2027-12-31`). Die App enthält nur den öffentlichen Schlüssel und prüft bei jedem Start neu; gespeichert wird nur der Lizenz-Code. Sperren über `LIZ_GESPERRT` (wirkt mit dem nächsten Update), sonst über das Ablaufdatum. Ältere Formel-Schlüssel (`DPW-…`) gelten nur noch bis `LIZ_ALT_BIS`.
- **Grenze:** Die Signatur verhindert selbst erzeugte Schlüssel. Wer den Programmcode selbst verändert, kann die Prüfung entfernen – das lässt sich bei einer reinen Browser-App nicht verhindern.
- **App-Sperre (PIN):** Sichtschutz, keine Verschlüsselung. PBKDF2 (SHA-256, 200.000 Runden, Salt), Wartezeit nach 3 Fehlversuchen.
- **Ausgaben:** Namen und Texte werden vor der Anzeige maskiert (`esc()`), geprüft mit dem XSS-Browser-Test.
- **Prüfungen:** Planungshilfe, keine Rechtsberatung. Tarifverträge und Dienstvereinbarungen können abweichen.

## Datenschutz

Plan-Daten (Namen, Dienste, Wünsche) bleiben im Browser des Geräts und werden nicht übertragen. Safari auf iPhone/iPad kann die Daten löschen, wenn die Seite 7 Tage nicht geöffnet wird (nicht bei „Zum Home-Bildschirm“); die App erinnert deshalb an die Sicherungsdatei. Zur Reichweitenmessung zählt [GoatCounter](https://www.goatcounter.com/) ohne Cookies Seitenaufrufe (dabei wird die IP-Adresse an GoatCounter übermittelt) und einzelne Klicks wie „Prüfen" oder „Drucken". Schriften liegen lokal im Repo, es gibt keine Verbindung zu Google Fonts. Einzelheiten stehen in den [Datenschutzhinweisen](https://bullpowerhubgit.github.io/dienstplan-waechter/datenschutz.html).

## Kontakt

AIITEC · Rudolf Sarkany · <aiitecbuuss@gmail.com> · [aiitec.online](https://www.aiitec.online/)

© 2026 Rudolf Sarkany. Alle Rechte vorbehalten. Der Quelltext ist einsehbar, aber nicht zur Weiterverwendung freigegeben.
