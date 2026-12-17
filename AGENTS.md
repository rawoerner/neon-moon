# Hinweise für die Arbeit an NEON MOON

- Entscheidungen stehen in `SPEZIFIKATION.md`. Nicht davon abweichen, ohne den User zu fragen.
- Keine Elemente bestehender Spiele übernehmen (Namen, Figuren, Grafiken, Melodien).
- Lokal testen: Server `neon-moon` aus `../.claude/launch.json` (Python-Static-Server, Port 5190). `?debug` an der URL macht `window.nm.game` erreichbar.
- Nach jeder Etappe bzw. größeren Änderung: diesen Fortschritt-Abschnitt ergänzen, committen und nach `main` pushen. GitHub Pages veröffentlicht automatisch.
- Die Bestenliste läuft nur über `scoreStore` in `js/scores.js`. Ein Online-Speicher muss dieselbe async-Schnittstelle erfüllen.

## Musik des Users einbinden
Der User liefert fertige Songs (Suno, MP3) mit Intro, Breaks und Ausblende, keine fertigen Loops.
1. Originale nach `audio/` legen (MP3/WAV werden nicht committet, siehe `.gitignore`).
2. Tempo und Einsatz nach dem Intro bestimmen, Loop auf ganze Takte (8er-Phrasen) bis kurz vor die Ausblende legen.
3. Schnitt mit 150 ms Gleichleistungs-Überblendung an der Naht, Pegel auf −16 LUFS, AAC 160 kbit/s via `afconvert`.
4. `audio/music.json`: `src`, `duration` (exakt), `loopStart`, `loopEnd`, `startAt` (0 = Intro einmal mitspielen; Boss startet direkt im Loop). Das Intro läuft nur beim ersten Abspielen, danach startet das Stück am `loopStart`.
5. Prüfen: `?debug`, dann `nm.sound.music.files`; Naht auf Sprünge prüfen.

## Aufbau
- `index.html`, `style.css`: Menüs und Overlays (DOM, deutsch)
- `js/config.js`: Maße, Farben, Stufen, Punkte
- `js/game.js`: Spiellogik (Formation, Gegnertypen, Schüsse, Deckungen, Power-ups, Leben, Wellen)
- `js/bosses.js`: Bosse PRISM (Welle 5), HYDRA (10), HALO (15), THE MOON (20)
- `js/audio.js`: Effekte per Web Audio, Musik aus `audio/music.json` oder Synth-Platzhalter
- `audio/music.json`: welche Musikdatei für `waves` und `boss` gilt
- `js/render.js`: Neon-Zeichnung mit vorgerenderten Glow-Sprites
- `js/input.js`: Tastatur und Wischen mit Auto-Feuer
- `js/fx.js`: Partikel, Ringe, Wackeln, Blitz
- `js/main.js`: Ablauf, Bildschirme, Schleife

## Fortschritt
- **17.12.2026, Etappe 1 (spielbarer Kern):** Neon-Look mit Mond und Synthwave-Boden, 3 eigene Gegnerfiguren (Stachler, Qualle, Kristall), Formation mit Beschleunigung, Gegnerschüsse, erodierende Deckungen, Wischen + Auto-Feuer und Tastatur, Leben, Extraleben alle 10.000 Punkte, Stufen Entspannt/Arcade mit Weiterspielen ab Abschnitt (Welle 1/6/11/16), lokale Top-10 je Stufe mit Kürzel, Pause (Knopf, P/Esc, automatisch beim Wegwechseln). Noch ohne Sound (kommt in Etappe 3).
- **17.12.2026, Etappe 2 (Abwechslung):** Neue Gegnertypen Panzer (eisblau, 2 Treffer, zeigt Riss) und Taucher (orangerot, stürzt in Schlangenlinien aufs Schiff, schießt einmal, kehrt von oben zurück; im Sturzflug doppelte Punkte), Anteil steigt mit den Wellen. Power-ups aus besiegten Gegnern (Arcade 6,5 %, Entspannt 9 %): Dreifachschuss 12 s, Schild (fängt einen Treffer ab), Laser 6 s (durchschlägt Reihen, gegen Bosse gedrosselt). Bosse mit Energieleiste und Wut-Phase ab 50 %: PRISM (Fächer, Schussregen), HYDRA (Fächer, setzt kleine Quallen aus), HALO (Kern mit rotierendem Schutzring aus 12 Segmenten, Radialsalven, Ring wächst in Wut-Phase nach). Boss-Explosion als Kettenreaktion, garantiertes Power-up. Weiterspielen in Entspannt startet beim Boss direkt am Boss. Welle 20 ist bis Etappe 3 eine normale Welle.
- **17.12.2026, Etappe 3 (Finale und Feinschliff):** Welle 20: THE MOON steigt vom Horizont auf (Hintergrundmond verschwindet), drei Stufen: Spiralsalven + Gesteinsbrocken (2 Treffer), ab 2/3 Energie drei Satelliten (je 5 Treffer, 500 Punkte), ab 1/3 Blutmond mit Strahlen (0,9 s rote Warnlinie, dann 0,6 s Strahl, zerschneidet Deckungen). Sieg: lange Explosionskette, VICTORY, Sieges-Bildschirm mit „Weiter in Loop 2 · Punkte ×1,5“ oder „Beenden & eintragen“. Loop 2+: Blutmond im Hintergrund, jede Welle zählt wie 10 Wellen weiter, Schüsse +12 %/Loop, Boss-Energie +30 %/Loop, Punkte ×1,5/×2/…, +1 Leben. Bestenliste speichert Loop und Mond-Sieg (☾). Ton: alle Effekte per Web Audio mit Variation, Laser als Dauerton, Musik-Platzhalter (Synthwave 112 BPM für Wellen, 136 BPM für Bosse), Umschaltung je nach Lage, Musik/Effekte im Menü und in der Pause einzeln abschaltbar, Pause hält den Ton an. Dateien aus `audio/music.json` ersetzen den Platzhalter automatisch (mit AAC-Testdatei geprüft: nahtlos). Behoben: Knopf „Weiterspielen ab Welle …“ brach um.
- **17.12.2026, Etappe 4:** entfällt. Der User möchte keine Online-Bestenliste; die Bestenliste bleibt lokal auf dem Gerät. Offen ist nur noch das Einbinden der Musik-Loops des Users.
- **17.12.2026, Musik des Users eingebaut:** `waves.m4a` aus „Neon Moon_Wellen.mp3“ (112,62 BPM, Intro 0–17,2 s einmalig, Loop 40 Takte 17,215–102,457 s) und `boss.m4a` aus „Neon Moon2_Boss.mp3“ (134,38 BPM, ohne Intro, Loop 72 Takte ab 13,87 s, 128,6 s). Beide −16 LUFS, Nähte mit 150 ms Überblendung, ohne Sprung geprüft. Der Synth-Platzhalter läuft nur noch, bis die Dateien geladen sind.
