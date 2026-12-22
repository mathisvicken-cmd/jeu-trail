# Plan du jeu (étape 0)

*En attente de l'accord de Mathis. Aucun code de jeu n'est écrit.*

## L'idée en une phrase

Tu ne pilotes pas les jambes du coureur, tu es sa tête : tu prépares, tu choisis, tu écoutes les signes, et tu assumes.

## La boucle de jeu

1. **Préparer.** Chaque semaine, tu répartis 7 jours entre entraînement, travail, proches et repos. Tu pars d'une semaine type que tu retouches, ou tu avances jusqu'au prochain événement.
2. **Planifier.** Profil de la course face à tes compétences, objectif, sac, allure par section, ravitaillements.
3. **Courir.** Tu suis la course en 3D, de dos. Tu règles l'effort en continu, tu manges et bois quand tu veux, et tu réponds aux événements.
4. **Comprendre.** Le bilan donne les minutes gagnées ou perdues par décision, avant et pendant.

**Comment le bilan calcule ces minutes :** le jeu recourt la même course, avec les mêmes aléas, en changeant une seule décision. « Partir trop vite : 6 min perdues » est donc un résultat recalculé, pas une phrase toute faite. Comme les effets se combinent, le total ne tombera pas toujours juste, et le bilan le dira.

## Les choix de conception

- **13 compétences de 0 à 100**, celles de ta liste. Les 4 ou 5 qui comptent pour la prochaine course sont mises en avant.
- **Quatre états distincts :** forme (lente à construire), fatigue (rapide), casse musculaire, moral. L'affûtage découle des deux premiers.
- **Deux jauges au maximum en course :** effort et eau restante. Glucides, digestion et moral se devinent aux signes. Après la course, le bilan révèle ce qui se passait.
- **Moral par vagues.** Chaque creux a une cause cachée, des signes et plusieurs remèdes. La « grotte » est un lieu intérieur qui s'agrandit à chaque creux traversé, d'une course à l'autre.
- **Carrière resserrée :** environ 8 semaines avant le 10 km, puis 16 avant le 40 km et 24 avant le 100 km.

## La technique

- **Three.js, TypeScript, Vite**, comme proposé : gratuit, sans installation, compatible avec GitHub Pages.
- **Trois blocs séparés :** `simulation` (calculs purs, testés, graine reproductible), `donnees` (courses, événements, dialogues, matériel), `affichage` (3D, menus, son).
- **Coureur :** personnage stylisé sur un squelette standard. Marche, trot et sprint viennent d'une bibliothèque libre ; pente, bâtons et fatigue sont ajoutés par calcul sur le squelette.
- **Poids visé :** moins de 15 Mo au premier chargement, chaque course chargée à la demande.

## Vérifié pendant cette étape

| Point | Résultat |
|---|---|
| Réseau de la session | Poly Haven, ambientCG, Quaternius et OpenGameArt répondent. Kenney, Poly Pizza et itch.io refusent mes requêtes : je m'en passe. |
| Animations | *Universal Animation Library* de Quaternius ouverte : licence CC0, 46 animations dont marche, trot, sprint, assis, discussion. **Aucune** montée, descente ni fatigue. |
| Décor | Poly Haven propose sapins, pins, rochers, herbes et ciels. |
| Images de contrôle | La session affiche la 3D sans carte graphique : je peux faire des captures, pas mesurer la fluidité. |
| Hébergement | Dépôt public, Pages activé. Le déploiement lui-même n'est pas encore testé. |

## Les points risqués, du plus au moins grave

1. **L'animation du coureur.** On le voit de dos en permanence, et les montées sont à fabriquer. *Parade :* c'est tout l'objet de l'étape 2, et on n'avance pas tant que ce n'est pas bon.
2. **Le temps accéléré.** Environ 14 h de course en 25 min, c'est 34 fois plus vite : un coureur filmé à cette vitesse serait ridicule. *Parade :* voir la question 1.
3. **La beauté face à la fluidité.** Sans carte graphique, ni forêt dense ni ombres partout. *Parade :* lointains simplifiés, trois niveaux de qualité, mesure sur ton ordinateur dès l'étape 2.
4. **L'équilibrage.** Avec autant de choix, une recette gagnante peut apparaître. *Parade :* des tests font courir des centaines de profils et échouent si une stratégie gagne partout.
5. **Les personnages proches.** Des visages réalistes gratuits et légers, c'est hors de portée. *Parade :* style film d'animation, dialogues portés par la posture et le texte.
6. **Les voix.** Pas de doublage à 0 € : messages en texte, avec ambiance sonore.
7. **Tes limites d'usage.** *Parade :* petites étapes enregistrées, `PROGRESS.md` à jour.

**Face à « Vide un désert » :** lumière, ciel, couleurs et interface peuvent s'en approcher. Densité du décor, finesse des ombres et détail des matières resteront en dessous.

## Trois questions qui changent le jeu

1. **Un parcours condensé ?** Je propose un sentier 3D raccourci : 1,5 km affichés pour le 10 km, 5 à 6 km pour le 100 km, aux moments forts. Pentes, paysages et durées restent justes, le compteur affiche les vrais kilomètres, et le coureur garde une foulée naturelle. L'autre option, le parcours entier, montrerait un coureur en avance rapide.
2. **Une course ratée est-elle définitive ?** Je propose que oui dans la carrière : l'histoire continue avec l'échec, et tu peux te réinscrire plus tard. À côté, un mode « course libre » permet de rejouer sans conséquence.
3. **Quelle dureté ?** Je propose que finir le 10 km soit presque acquis, que le 40 km punisse une mauvaise préparation, et que le 100 km se termine rarement du premier coup si on improvise.

## Premiers repères pour la simulation

À compléter et vérifier dans les articles complets à l'étape 1.

- **Coût de la pente :** courir coûte le moins cher vers −20 %, marcher vers −10 %, puis le coût remonte quand la descente se raidit ([Minetti et al., 2002](https://iris.unibs.it/retrieve/ddc633e4-3c03-4e2e-e053-3705fe0a4c80/Minetti%20JAP%202002.pdf)).
- **Glucides :** les recommandations vont de 30–50 à 90 g/h selon les sources, et la plupart des coureurs d'ultra-trail restent sous 90 g/h ([revue de 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8197833/)).
- **Digestion :** les troubles sont fréquents en ultra, mais les chiffres varient beaucoup d'une étude à l'autre. L'entraînement digestif est recommandé (même revue).
