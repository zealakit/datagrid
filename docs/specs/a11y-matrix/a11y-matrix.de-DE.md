# Accessibility test matrix (manual, per release)

Die automatisierte Testabdeckung befindet sich in `packages/react/tests/a11y-i18n.test.tsx` (`axe-core` über Base und jede Prebuilt-Funktionskombination in `jsdom`). Sie kann die Ausgabe von Screenreadern nicht beurteilen; führen Sie diese Checkliste daher vor jedem Release aus und dokumentieren Sie die Ergebnisse unten.

## Environments

| Screenreader | Browser         | Plattform |
| ------------ | --------------- | --------- |
| NVDA         | Firefox, Chrome | Windows   |
| JAWS         | Chrome          | Windows   |
| VoiceOver    | Safari          | macOS     |
| VoiceOver    | Safari          | iOS       |
| TalkBack     | Chrome          | Android   |

## Scenarios (each per environment, Prebuilt and a Base grid)

1. **Grid betreten** mit `Tab`: Der Fokus landet auf der aktiven Zelle (oder der ersten Zelle) und ihre Zeilen-/Spaltenposition sowie Kopfzeile werden angesagt.
2. **Navigieren** mit Pfeiltasten, `Home`/`End`, `Page Up`/`Page Down`: Jede Bewegung sagt die neue Zelle und ihre Kopfzeilen an.
3. **Kopfzeilen lesen**: Spalten- und Zeilenköpfe werden zusammen mit der Zelle angesagt; der Sortierstatus wird angesagt, wenn die Sortierung aktiv ist.
4. **Bearbeiten**: `Enter`/`F2` öffnet den Editor mit dem Label `"Edit <column>"`; `Escape` gibt den Fokus an die Zelle zurück.
5. **Validierungsfehler**: Eine ungültige Bestätigung hält den Editor offen, der Fehler wird angesagt (`aria-describedby`), und `aria-invalid` wird gesetzt.
6. **Bereichsansage**: `Shift+Arrow` erweitert den Bereich; der anwendungseigene Ansage-Hook meldet die Ausdehnung.
7. **Sortieränderung** und **Aufklappen von Gruppen/Zeilen** sagen den neuen Zustand an (anwendungseigener Text oder Prebuilt-Nachrichten).
8. **Tab-Verhalten**: Standardmäßig begrenzt `navigate` den Fokus; mit `tabBehavior: "exit"` verlässt `Tab` das Grid.
9. **RTL**: Mit `dir="rtl"` bewegen sich die Pfeiltasten in Leserichtung und Kopfzeilen/Zellen werden in der richtigen Reihenfolge angesagt.
10. **Touch (iOS/Android)**: Tippen wählt aus, langes Drücken und Ziehen erweitert einen Bereich, Wischen scrollt weiterhin.

## IME (manual)

Safari und Firefox: Japanisch, Vereinfachtes Chinesisch, Koreanisch und Vietnamesisch (Telex). Stellen Sie sicher, dass die Eingabekomposition niemals vorzeitig bestätigt oder durch Navigation unterbrochen wird, und notieren Sie, ob das erste komponierte Zeichen beim Öffnen des Editors durch direktes Tippen erhalten bleibt.

## Results

| Datum | Release | Umgebung | Ergebnis | Bekannte Probleme |
| ----- | ------- | -------- | -------- | ----------------- |
|       |         |          | not run  |                   |

Bekannte Probleme werden bei Entdeckung in das `README` des Pakets übernommen.
