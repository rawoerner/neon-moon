# NEON MOON – Spezifikation

Festgelegt im Interview am 17.12.2026. Änderungen an diesen Entscheidungen nur nach Rücksprache.

## Konzept
Eigenes Spiel im Genre der Formations-Shooter (Gegner rücken in Reihen seitlich vor und kommen tiefer, man schießt von unten, Deckungen fangen Schüsse ab). **Kein Nachbau** eines bestehenden Spiels: eigener Name, eigene Figuren, eigener Look, eigene Sounds.

| Bereich | Entscheidung |
|---|---|
| Publikum | Familie und Freunde, per Link, Handy und Mac |
| Look | Neon-Synthwave: dunkles All, leuchtende Linien-Gegner, Glow, Partikel, Bildschirmwackeln, großer leuchtender Mond |
| Spielmechanik | Modern-Arcade: Formation, Deckungen, Gegnertypen, Power-ups (Dreifachschuss, Schild, Laser), Boss alle 5 Wellen |
| Ablauf | 20 Wellen, 4 Bosse, der letzte ist **der Mond**. Danach Sieges-Moment und optional Loop 2 (schneller, Punkte-Multiplikator) |
| Schwierigkeit | „Entspannt“ (5 Leben, langsamere Schüsse, Weiterspielen ab der letzten Boss-Welle) und „Arcade“ (3 Leben, kein Weiterspielen), jeweils eigene Bestenliste |
| Steuerung | Handy: Wischen + Auto-Feuer. Mac: Pfeiltasten/A-D + Leertaste, gleiche Feuerrate |
| Highscore | Nur lokal (Top 10 je Stufe, Kürzel), Vergleich per Screenshot. Entschieden am 17.12.2026: keine Online-Bestenliste, kein Teilen-Knopf. `js/scores.js` bleibt austauschbar, falls sich das ändert |
| Sound | Effekte im Code erzeugt (Web Audio, Variation pro Treffer). Musik vom User: 2 WAV-Loops (Wellen + Boss), bis dahin Code-Platzhalter |
| Sprache | Arcade-Rufe englisch („WAVE 5“, „GAME OVER“), Menüs und Anleitung deutsch |
| Hosting | Öffentliches Repo `rawoerner/neon-moon`, GitHub Pages `rawoerner.github.io/neon-moon` |
| Technik | Reines HTML/JS/Canvas, ES-Module, kein Framework, kein Build-Schritt |

## Etappen (Abnahme durch den User nach jeder)
1. **Spielbarer Kern:** Neon-Look, Mond, Formation, Schießen, Deckungen, Wischen + Tastatur, Leben, lokale Bestenliste, beide Stufen
2. **Abwechslung:** Gegnertypen, Power-ups, 3 Zwischenbosse
3. **Finale und Feinschliff:** Mond-Boss, Sieges-Moment, Loop 2, Code-Sounds, Musik des Users, Handy-Test
4. ~~Online-Bestenliste~~: **entfällt** (Entscheidung 17.12.2026). Geprüfte Alternativen, falls es später doch gewünscht ist: Firebase (kein Einschlafen, Google-Konto), Supabase (pausiert kostenlose Projekte nach 1 Woche Inaktivität), Cloudflare Worker; ohne Speicher: Teilen-Knopf bzw. Herausforderungs-Link mit Prüfcode.

## Musik-Anlieferung (Etappe 3)
WAV-Loops mit sauberem Schnittpunkt, ca. 60–90 s. Die Umwandlung in ein Format, das auf iPhone und Mac nahtlos loopt, passiert im Projekt.
