#!/bin/sh
# Startet alle Browser-Tests gegen eine Adresse (Standard: lokaler Server auf 8792).
# Lokal mit installiertem Chrome:  PW_CHANNEL=chrome sh tests/browser/alle.sh http://127.0.0.1:8792/index.html
cd "$(dirname "$0")" || exit 1
U="${1:-http://127.0.0.1:8792/index.html}"; fehler=0
for t in grundfunktionen cockpit cockpit-vorschau assistent lizenz xss pin vorschlaege pro-werkzeuge woche60 mehrere-plaene sprachen handy; do
  if out=$(node "$t.cjs" "$U" 2>&1) && ! printf '%s\n' "$out" | grep -q '✘'; then echo "✔ $t: $(printf '%s\n' "$out" | tail -1)"
  else echo "✘ $t"; printf '%s\n' "$out" | grep -E '✘|Error|error' | head -8; fehler=1; fi
done
exit $fehler
