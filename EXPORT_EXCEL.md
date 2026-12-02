# Export des statistiques Excel

Dans **Stats → Exporter Excel**, le fichier est préparé depuis les données locales. Appuyer ensuite sur **Enregistrer ou partager** pour ouvrir le partage de fichiers du téléphone, notamment « Enregistrer dans Fichiers » sur iPhone. Si le navigateur ne prend pas en charge le partage du XLSX, un téléchargement est proposé. Annuler le partage conserve le fichier prêt à être partagé de nouveau. Pour inclure de nouvelles performances après préparation, appuyer de nouveau sur Exporter Excel.

Le fichier `.xlsx` regroupe les exercices présents dans les programmes actuels, indépendamment des filtres visibles dans Stats. Leur progression utilise les séries validées des séances terminées. Les programmes supprimés et les exercices retirés d’un programme sont exclus de tous les onglets, y compris Historique. Si un exercice a été déplacé vers un autre programme, il n’apparaît plus dans son ancien programme. Les séances en cours sont exclues.

- **Dernières performances** : une ligne par programme/exercice et type de mesure, date, charge et répétitions de chaque série (ou durée), évolution entre les premières et dernières performances classiques disponibles.
- **Un onglet par programme actuel** : historique détaillé de ses exercices actuels et courbes Excel natives de charge maximale validée par séance, ou de durée en secondes. Chaque tableau dispose de sa propre zone de graphique, placée dessous. Le tableau suivant commence après cette zone, même pour un historique long. Les noms d’onglets sont nettoyés, limités à 31 caractères et rendus uniques. Les exercices jamais réalisés sont signalés ; leur graphique reste sans point plutôt que d’inventer une performance.
- **Historique** : séries validées des exercices toujours présents dans leur programme actuel, tableau filtrable, en-têtes figés, charges, répétitions, durées et indication des dropsets.

Les dropsets restent détaillés mais ne participent pas aux courbes ni à l’évolution. Si un exercice a été utilisé avec des charges et avec des durées, ces deux mesures sont séparées. La dernière performance n’est pas remplacée par le record historique. Un changement de nom du programme conserve son regroupement par identifiant ; l’historique conserve le titre enregistré au moment de la séance.

La génération est locale, compatible hors connexion avec les données déjà disponibles sur l’appareil. Aucun compte distant ni aucune séance n’est modifié par l’export. Le XLSX est un instantané : pour actualiser les performances, générer un nouvel export.

## Vérification

`npm run test:excel` vérifie le ZIP standard et ses CRC, le contenu OOXML, les dernières valeurs, l’exclusion des programmes et exercices retirés, une courbe par tableau avec positions distinctes et sans chevauchement (historique court et long), les durées, les noms d’onglets et la neutralisation des textes ressemblant à des formules. Il vérifie aussi le partage web depuis l’appui utilisateur, son annulation et le téléchargement de secours.

Les graphiques utilisent des ancrages à deux cellules et une transformation portant leur position réelle, afin de ne pas dépendre d’une transformation interne commune à l’origine du document. La zone graphique reste séparée des cellules du tableau.

Contrôle du 2 décembre 2026 : TypeScript, lint, suites principales, tests Excel, compilation PWA ; ouverture et réenregistrement du fichier de test dans LibreOffice avec conservation des graphiques ; contrôle du rendu du XLSX ; interface à 390 px, partage simulé et téléchargement réel dans Edge. Le menu de partage sur un iPhone physique reste à vérifier.
