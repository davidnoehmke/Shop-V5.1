# Gerätetest-Checkliste Sprachassistent (vor jedem Merge von Sprach-Änderungen)

Dauer: ca. 15 Minuten pro Gerät. Auf einem **Preview-Theme** testen (nicht live), Ton an, Kopfhörer aus.
Pro Zeile ✅ / ❌ und bei ❌ kurz notieren, was passiert ist (Screenshot reicht).

| Gerät | Browser | Getestet von / Datum |
| --- | --- | --- |
| iPhone (iOS 17 oder neuer) | Safari | |
| Android-Handy | Chrome | |
| optional: Desktop | Chrome | |

## 1. Mikrofon verweigern
1. Website-Daten bzw. Mikrofonfreigabe für leaferservice.com zurücksetzen
   (iPhone: Einstellungen › Apps › Safari › Mikrofon › „Fragen“; Android: Schloss-Symbol in der Adressleiste › Berechtigungen › Zurücksetzen).
2. Assistent öffnen › Mikrofon-Taste › Abfrage mit **Nicht erlauben** beantworten.
   - [ ] Hinweis erscheint: „Mikrofon nicht verfügbar oder Zugriff verweigert …“ (kein allgemeiner Fehler, kein Hängen).
   - [ ] Mikrofon-Symbol des Systems/Browsers ist **aus**.
   - [ ] Frage schreiben und senden funktioniert normal.
3. Freigabe wieder erlauben, Mikrofon-Taste erneut tippen.
   - [ ] Sprachdialog startet, „Ich höre zu …“ erscheint.

## 2. Unterbrechen
1. Fragen: „Erkläre mir ausführlich, wie ich eine Monstera umtopfe.“ (lange Antwort).
2. Während der Assistent spricht: **Unterbrechen · weiter zuhören** tippen.
   - [ ] Sprache stoppt sofort (< 1 Sekunde), kein Rest der alten Antwort wird später nachgespielt.
   - [ ] Status zeigt wieder „Ich höre zu …“; eine neue Frage wird ohne Neustart beantwortet.
3. Dreimal hintereinander wiederholen.
   - [ ] Jedes Mal gleiches Verhalten, keine Fehlermeldung.
4. Frage stellen und **sofort** nach dem Ende der Frage (während „denkt nach …“) unterbrechen.
   - [ ] Keine verspätete Antwort taucht danach auf; nächste Frage funktioniert.

## 3. Antwort pausieren (nur Browser-Sprachmodus und „Vorlesen“)
1. Bei einer Textantwort **Vorlesen** tippen, nach dem ersten Satz **Antwort pausieren**.
   - [ ] Sprache stoppt, Taste heißt jetzt „Antwort fortsetzen“.
2. 10 Sekunden warten, **Antwort fortsetzen** tippen.
   - [ ] Der unterbrochene Satz beginnt neu, danach geht es normal weiter.
   - [ ] Am Ende verschwindet die Taste.
3. Im Sprachdialog (falls Browser-Modus aktiv) pausieren.
   - [ ] Während der Pause hört der Assistent **nicht** zu (Mikrofon-Symbol aus bzw. kein „Ich höre zu …“).

## 4. Lange Antwort und Leerlauf
- [ ] Lange Antwort (> 30 Sekunden) wird **vollständig** vorgelesen und danach hört der Assistent wieder zu.
- [ ] Sprachdialog starten und 3 Minuten nichts sagen › Status „Sprachdialog pausiert …“, Mikrofon ist aus.

## 5. Sprachbefehle (Stichprobe)
- [ ] „Aussaatkalender Tomate“ › öffnet den Tomaten-Aussaatkalender.
- [ ] „Öffne den Aussaatkalender März“ › öffnet die März-Seite.
- [ ] „Öffne die Blumat Bewässerung“ › Blumat-Kollektion.
- [ ] „Öffne den Bewässerungsberater“ › Seite „Richtige Bewässerung finden“.
- [ ] „Zeig mir Blumentöpfe“ / „Öffne Anzucht“ › passende Kollektion.
- [ ] Englische Seite (/en): „Open the tomato sowing calendar“ › /en/pages/aussaatkalender-tomate.
- [ ] „Wie oft muss ich gießen?“ › Beratung, **keine** Weiterleitung.
- [ ] Nach jeder Weiterleitung: Assistent ist offen, Verlauf ist erhalten.

## 6. Hintergrund und Beenden
- [ ] Während der Assistent spricht, App/Tab wechseln › nach Rückkehr spricht nichts weiter, Mikrofon ist aus.
- [ ] **Sprachunterhaltung beenden** › Mikrofon-Symbol des Systems verschwindet sofort.

**Merge-Kriterium:** Abschnitte 1, 2 und 6 auf iPhone *und* Android ohne ❌. Abweichungen in 3–5 als Folge-Issue notieren.
