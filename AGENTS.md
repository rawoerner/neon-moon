# Hinweise für die Arbeit an NEON MOON

- Entscheidungen stehen in `SPEZIFIKATION.md`. Nicht davon abweichen, ohne den User zu fragen.
- Keine Elemente bestehender Spiele übernehmen (Namen, Figuren, Grafiken, Melodien).
- Lokal testen: Server `neon-moon` aus `../.claude/launch.json` (Python-Static-Server, Port 5190). `?debug` an der URL macht `window.nm.game` erreichbar.
- Nach jeder Etappe bzw. größeren Änderung: diesen Fortschritt-Abschnitt ergänzen, committen und nach `main` pushen. GitHub Pages veröffentlicht automatisch.
- Die Bestenliste läuft nur über `scoreStore` in `js/scores.js`. Ein Online-Speicher muss dieselbe async-Schnittstelle erfüllen.

## Aufbau
- `index.html`, `style.css`: Menüs und Overlays (DOM, deutsch)
- `js/config.js`: Maße, Farben, Stufen, Punkte
- `js/game.js`: Spiellogik (Formation, Gegnertypen, Schüsse, Deckungen, Power-ups, Leben, Wellen)
- `js/bosses.js`: Zwischenbosse PRISM (Welle 5), HYDRA (10), HALO (15)
- `js/render.js`: Neon-Zeichnung mit vorgerenderten Glow-Sprites
- `js/input.js`: Tastatur und Wischen mit Auto-Feuer
- `js/fx.js`: Partikel, Ringe, Wackeln, Blitz
- `js/main.js`: Ablauf, Bildschirme, Schleife

## Fortschritt
- **17.12.2026, Etappe 1 (spielbarer Kern):** Neon-Look mit Mond und Synthwave-Boden, 3 eigene Gegnerfiguren (Stachler, Qualle, Kristall), Formation mit Beschleunigung, Gegnerschüsse, erodierende Deckungen, Wischen + Auto-Feuer und Tastatur, Leben, Extraleben alle 10.000 Punkte, Stufen Entspannt/Arcade mit Weiterspielen ab Abschnitt (Welle 1/6/11/16), lokale Top-10 je Stufe mit Kürzel, Pause (Knopf, P/Esc, automatisch beim Wegwechseln). Noch ohne Sound (kommt in Etappe 3).
- **17.12.2026, Etappe 2 (Abwechslung):** Neue Gegnertypen Panzer (eisblau, 2 Treffer, zeigt Riss) und Taucher (orangerot, stürzt in Schlangenlinien aufs Schiff, schießt einmal, kehrt von oben zurück; im Sturzflug doppelte Punkte), Anteil steigt mit den Wellen. Power-ups aus besiegten Gegnern (Arcade 6,5 %, Entspannt 9 %): Dreifachschuss 12 s, Schild (fängt einen Treffer ab), Laser 6 s (durchschlägt Reihen, gegen Bosse gedrosselt). Bosse mit Energieleiste und Wut-Phase ab 50 %: PRISM (Fächer, Schussregen), HYDRA (Fächer, setzt kleine Quallen aus), HALO (Kern mit rotierendem Schutzring aus 12 Segmenten, Radialsalven, Ring wächst in Wut-Phase nach). Boss-Explosion als Kettenreaktion, garantiertes Power-up. Weiterspielen in Entspannt startet beim Boss direkt am Boss. Welle 20 ist bis Etappe 3 eine normale Welle.
