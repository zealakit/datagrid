# Accessibility test matrix (manual, per release)

La couverture automatisée se trouve dans `packages/react/tests/a11y-i18n.test.tsx` (`axe-core` sur Base et chaque combinaison de fonctionnalités Prebuilt dans `jsdom`). Elle ne permet pas d'évaluer la restitution par un lecteur d'écran ; exécutez donc cette liste de contrôle avant chaque version et consignez les résultats ci-dessous.

## Environments

| Lecteur d'écran | Navigateur      | Plateforme |
| --------------- | --------------- | ---------- |
| NVDA            | Firefox, Chrome | Windows    |
| JAWS            | Chrome          | Windows    |
| VoiceOver       | Safari          | macOS      |
| VoiceOver       | Safari          | iOS        |
| TalkBack        | Chrome          | Android    |

## Scenarios (each per environment, Prebuilt and a Base grid)

1. **Entrer dans la grille** avec `Tab` : le focus se place sur la cellule active (ou la première cellule) et sa position ligne/colonne ainsi que son en-tête sont annoncés.
2. **Naviguer** avec les flèches, `Home`/`End`, `Page Up`/`Page Down` : chaque déplacement annonce la nouvelle cellule et ses en-têtes.
3. **Lire les en-têtes** : les en-têtes de colonne et de ligne sont annoncés avec la cellule ; l'état de tri est annoncé si le tri est activé.
4. **Éditer** : `Enter`/`F2` ouvre l'éditeur libellé `"Edit <column>"` ; `Escape` ramène le focus sur la cellule.
5. **Erreur de validation** : une validation invalide maintient l'éditeur ouvert, l'erreur est annoncée (`aria-describedby`) et `aria-invalid` est défini.
6. **Annonce de plage** : `Shift+Arrow` étend la plage ; le hook d'annonce détenu par l'application signale l'étendue.
7. **Changement de tri** et **déploiement de groupe/ligne** annoncent le nouvel état (texte détenu par l'application ou messages Prebuilt).
8. **Comportement de `Tab`** : par défaut `navigate` contraint le focus dans la grille ; avec `tabBehavior: "exit"`, `Tab` quitte la grille.
9. **RTL** : avec `dir="rtl"`, les flèches se déplacent dans le sens de lecture et les en-têtes/cellules sont annoncés dans l'ordre.
10. **Tactile (iOS/Android)** : toucher sélectionne, appui long puis glisser étend une plage, balayer continue de faire défiler.

## IME (manual)

Safari et Firefox : japonais, chinois simplifié, coréen et vietnamien (Telex). Vérifiez que la composition n'est jamais validée ni interrompue par une navigation en cours de route, et notez si le premier caractère composé est conservé lorsque la saisie directe ouvre l'éditeur.

## Results

| Date | Version | Environnement | Résultat | Problèmes connus |
| ---- | ------- | ------------- | -------- | ---------------- |
|      |         |               | not run  |                  |

Les problèmes connus sont copiés dans le `README` du paquet lorsqu'ils sont détectés.
