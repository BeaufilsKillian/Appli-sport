# Export des statistiques Excel

Dans **Stats → Exporter Excel**, le fichier est préparé depuis les données locales. Appuyer ensuite sur **Enregistrer ou partager** pour ouvrir le partage de fichiers du téléphone, notamment « Enregistrer dans Fichiers » sur iPhone. Si le navigateur ne prend pas en charge le partage du XLSX, un téléchargement est proposé. Annuler le partage conserve le fichier prêt à être partagé de nouveau. Pour inclure de nouvelles performances après préparation, appuyer de nouveau sur Exporter Excel.

Le fichier `.xlsx` regroupe toutes les séances terminées, indépendamment des filtres visibles dans Stats. Il ne contient que les séries validées. Les séances en cours sont exclues.

- **Dernières performances** : une ligne par programme/exercice et type de mesure, date, charge et répétitions de chaque série (ou durée), évolution entre les premières et dernières performances classiques disponibles.
- **Un onglet par programme** : historique détaillé de ses exercices et courbes Excel natives de charge maximale validée par séance, ou de durée en secondes. Les noms d’onglets sont nettoyés, limités à 31 caractères et rendus uniques. L’historique des programmes supprimés reste inclus. Les exercices jamais réalisés sont signalés.
- **Historique** : toutes les séries validées, tableau filtrable, en-têtes figés, charges, répétitions, durées et indication des dropsets.

Les dropsets restent détaillés mais ne participent pas aux courbes ni à l’évolution. Si un exercice a été utilisé avec des charges et avec des durées, ces deux mesures sont séparées. La dernière performance n’est pas remplacée par le record historique. Un changement de nom du programme conserve son regroupement par identifiant ; l’historique conserve le titre enregistré au moment de la séance.

La génération est locale, compatible hors connexion avec les données déjà disponibles sur l’appareil. Aucun compte distant ni aucune séance n’est modifié par l’export. Le XLSX est un instantané : pour actualiser les performances, générer un nouvel export.

## Vérification

`npm run test:excel` vérifie le ZIP standard et ses CRC, le contenu OOXML, les dernières valeurs, les programmes supprimés, les courbes, les durées, les noms d’onglets et la neutralisation des textes ressemblant à des formules. Il vérifie aussi le partage web depuis l’appui utilisateur, son annulation et le téléchargement de secours.

Contrôle du 2 décembre 2026 : TypeScript, lint, suites principales, tests Excel, compilation PWA ; ouverture et réenregistrement du fichier de test dans LibreOffice avec conservation des graphiques ; contrôle du rendu du XLSX ; interface à 390 px, partage simulé et téléchargement réel dans Edge. Le menu de partage sur un iPhone physique reste à vérifier.
