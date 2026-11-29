# Dienstplan-Wächter

Dienstplan-Prüfer für die Pflege: Schichten planen, gegen Arbeitszeitregeln prüfen und bei Krankmeldung passende Einspringer finden. Läuft vollständig im Browser, ohne Server und ohne Datenbank.

**Live:** [App öffnen](https://bullpowerhubgit.github.io/dienstplan-waechter/) · [Produktseite](https://bullpowerhubgit.github.io/dienstplan-waechter/werbung.html)

> Testversion. Das Tool ist eine Planungshilfe und keine Rechtsberatung. Es besetzt keine Dienste von selbst und blockiert nichts – die Entscheidung trifft immer ein Mensch.

## Was es kann

- **Plan prüfen:** Ruhezeiten nach § 5 ArbZG (inkl. Pflege-Ausnahme, einstellbar), Dienste und Nächte in Folge, Mindestbesetzung je Schicht, nötige Qualifikation
- **Fairness:** Verteilung von Nacht- und Wochenenddiensten, Wunschfrei und Urlaub
- **Einspringer-Finder:** zeigt bei Krankmeldung, wer ohne Ruhezeit-, Qualifikations- oder Wunschfrei-Konflikt übernehmen kann
- **Automatisch vervollständigen:** füllt leere Pflichtdienste mit passenden, verfügbaren Personen als Vorschlag
- **Stunden- und Urlaubskonto:** Soll/Ist, Übertrag, Resturlaub
- **Feiertage** je Bundesland, 19 vordefinierte Pflege-Dienstarten, optionale Planung je Patient (1:1-Versorgung)
- **Ausgabe:** Druckansicht im Querformat, CSV-Export, Sicherungsdatei zum Speichern und Laden
- **Sprachen:** Deutsch, Serbisch, Ungarisch
- **Installierbar** als Web-App (PWA), auch offline nutzbar

## Technik

| Bereich | Umsetzung |
|---|---|
| Oberfläche und Logik | eine einzelne HTML-Datei, reines JavaScript ohne Framework und ohne Build-Schritt |
| Datenhaltung | `localStorage` im Browser des Nutzers |
| Offline | Service Worker (`sw.js`) und Web-App-Manifest |
| Hosting | GitHub Pages |
| Qualitätssicherung | Prüfskript für HTML-Struktur, lokale Verweise und Skript-Syntax, auch als GitHub-Actions-Workflow |

## Aufbau

```
index.html             Die Anwendung (Oberfläche, Prüflogik, Übersetzungen)
werbung.html           Produkt- und Preisseite
sw.js                  Service Worker für den Offline-Betrieb
manifest.webmanifest   Web-App-Manifest
icon-*.png             App-Symbole
Dienstplan-Waechter.html   Weiterleitung von der früheren Adresse auf die App
.github/               automatische Prüfung
```

## Lokal starten

```bash
git clone https://github.com/bullpowerhubgit/dienstplan-waechter.git
cd dienstplan-waechter
python3 -m http.server 8000
```

Danach <http://localhost:8000> öffnen. Ein lokaler Webserver ist nötig, weil Service Worker nicht über `file://` laufen.

## Prüfen

```bash
python3 .github/scripts/check_pages.py
```

Benötigt Python 3.9+ und Node.js. Dieselbe Prüfung lässt sich als Workflow „Prüfung" über GitHub Actions starten.

## Datenschutz

Plan-Daten (Namen, Dienste, Wünsche) bleiben im Browser des Geräts und werden nicht übertragen. Zur Reichweitenmessung zählt [GoatCounter](https://www.goatcounter.com/) ohne Cookies Seitenaufrufe und einzelne Klicks wie „Prüfen" oder „Drucken". Die Produktseite lädt zusätzlich Schriften von Google Fonts.

## Kontakt

AIITEC · Rudolf Sarkany · <aiitecbuuss@gmail.com> · [aiitec.online](https://www.aiitec.online/)

© 2026 Rudolf Sarkany. Alle Rechte vorbehalten. Der Quelltext ist einsehbar, aber nicht zur Weiterverwendung freigegeben.
