# Hinweise für die Arbeit an NEON MOON

- Entscheidungen stehen in `SPEZIFIKATION.md`. Nicht davon abweichen, ohne den User zu fragen.
- Keine Elemente bestehender Spiele übernehmen (Namen, Figuren, Grafiken, Melodien).
- Lokal testen: Server `neon-moon` aus `../.claude/launch.json` (Python-Static-Server, Port 5190). `?debug` an der URL macht `window.nm.game` erreichbar.
- Nach jeder Etappe bzw. größeren Änderung: diesen Fortschritt-Abschnitt ergänzen, committen und nach `main` pushen. GitHub Pages veröffentlicht automatisch.
- Die Bestenliste läuft nur über `scoreStore` in `js/scores.js`. Ein Online-Speicher muss dieselbe async-Schnittstelle erfüllen.

## Aufbau
- `index.html`, `style.css`: Menüs und Overlays (DOM, deutsch)
- `js/config.js`: Maße, Farben, Stufen, Punkte
- `js/game.js`: Spiellogik (Formation, Schüsse, Deckungen, Leben, Wellen)
- `js/render.js`: Neon-Zeichnung mit vorgerenderten Glow-Sprites
- `js/input.js`: Tastatur und Wischen mit Auto-Feuer
- `js/fx.js`: Partikel, Ringe, Wackeln, Blitz
- `js/main.js`: Ablauf, Bildschirme, Schleife

## Fortschritt
- **17.12.2026, Etappe 1 (spielbarer Kern):** Neon-Look mit Mond und Synthwave-Boden, 3 eigene Gegnerfiguren (Stachler, Qualle, Kristall), Formation mit Beschleunigung, Gegnerschüsse, erodierende Deckungen, Wischen + Auto-Feuer und Tastatur, Leben, Extraleben alle 10.000 Punkte, Stufen Entspannt/Arcade mit Weiterspielen ab Abschnitt (Welle 1/6/11/16), lokale Top-10 je Stufe mit Kürzel, Pause (Knopf, P/Esc, automatisch beim Wegwechseln). Noch ohne Sound (kommt in Etappe 3).
