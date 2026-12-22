# Plan du jeu (étape 0)

*Validé par Mathis. L'état d'avancement est dans `PROGRESS.md`.*

## L'idée en une phrase

Tu ne pilotes pas les jambes du coureur, tu es sa tête : tu prépares, tu choisis, tu écoutes les signes, et tu assumes.

## La boucle de jeu

*Revue avec Mathis après l'étape 1 : le jeu est d'abord une suite de décisions.*

1. **Préparer.** Tu choisis une orientation, puis les semaines passent vite. Chacune amène une décision de la vraie vie, qui coûte toujours quelque chose et peut revenir plus tard.
2. **S'équiper.** La veille, tu dépenses l'argent qu'il te reste, avec peu de places dans le sac. Le matériel acheté se garde d'une course à l'autre.
3. **Courir.** La course est découpée en étapes. Au début de chacune, tu choisis ton allure, ta façon de monter ou de descendre et si tu manges. Entre les deux, des rencontres, des ravitos et des coups de mou. À l'étape 3 du projet, tout cela se verra en 3D.
4. **Comprendre.** Le bilan donne les minutes gagnées ou perdues par décision, avant et pendant.

**Comment le bilan calcule ces minutes :** le jeu recourt la même course, avec les mêmes aléas, en changeant une seule décision. « Partir trop vite : 6 min perdues » est donc un résultat recalculé, pas une phrase toute faite. Comme les effets se combinent, le total ne tombera pas toujours juste, et le bilan le dira.

## Les choix de conception

- **13 compétences de 0 à 100**, celles de ta liste. Les 4 ou 5 qui comptent pour la prochaine course sont mises en avant.
- **Quatre états distincts :** forme (lente à construire), fatigue (rapide), casse musculaire, moral. L'affûtage découle des deux premiers.
- **Deux jauges au maximum en course :** effort et eau restante. Glucides, digestion et moral se devinent aux signes. Après la course, le bilan révèle ce qui se passait.
- **Moral par vagues.** Chaque creux a une cause cachée, des signes et plusieurs remèdes. La « grotte » est un lieu intérieur qui s'agrandit à chaque creux traversé, d'une course à l'autre.
- **Carrière resserrée :** environ 8 semaines avant le 10 km, puis 16 avant le 40 km et 24 avant le 100 km.

## La règle d'or : le corps fixe le plafond, la tête décide de ce qu'on en tire

*Décision de Mathis : résultats fidèles à la préparation et à la physique ; le mental fait la différence entre les joueurs.*

1. **Le corps fixe un plafond.** Compétences, forme, fatigue, pente, météo et réserves donnent le meilleur temps possible ce jour-là. Aucun bonus caché, aucune course gagnée d'avance.
2. **Les conseils du joueur en gardent ou en gâchent une partie :** allure, nutrition, matériel, gestion du parcours. Une erreur coûte ce qu'elle coûte physiquement.
3. **Le mental décide de ce qui reste accessible dans le dur :** tenir l'allure, relancer après un creux, continuer ou s'arrêter. Il ne dépasse jamais le plafond du corps.

**Un 10 km mal préparé** ne finit pas forcément par un abandon : dans la vraie vie, on termine souvent, mais lentement, en marchant dans les côtes, loin de l'objectif, avec un risque de blessure. Sur 40 et 100 km, le même manque mène aux barrières horaires ou à l'abandon.

**Poids du mental : réglage de départ du jeu, pas un chiffre scientifique.** Écart de temps entre une bonne et une mauvaise gestion mentale, à corps égal : 2 à 4 % sur 10 km, 5 à 8 % sur 40 km, 10 à 15 % sur 100 km, où il pèse aussi sur le fait de finir ou non.

**Chaque personnage a son tempérament,** choisi à la création, avec une force et une faille : par exemple solide seul mais mauvais la nuit, porté par les autres mais fragile dans la solitude, compétiteur qui part trop vite. À préparation égale, les bons conseils ne sont donc pas les mêmes. Le mental progresse aussi par l'entraînement dur, les creux traversés et la « grotte ».

**Tests qui le garantissent :** même coureur mieux préparé = meilleur temps ; même préparation avec meilleure gestion mentale = meilleur résultat ; un mental de 100 ne rattrape pas une absence d'entraînement ; deux tempéraments n'ont pas la même stratégie idéale.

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
2. **Le temps accéléré.** Environ 14 h de course en 25 min, c'est 34 fois plus vite : un coureur filmé à cette vitesse serait ridicule. *Parade :* seuls les moments décisifs sont montrés en 3D. Le parcours est à taille réelle ; on joue les moments décisifs à vitesse naturelle et on survole le sentier entre deux.
3. **La beauté face à la fluidité.** Sans carte graphique, ni forêt dense ni ombres partout. *Parade :* lointains simplifiés, trois niveaux de qualité, mesure sur ton ordinateur dès l'étape 2.
4. **L'équilibrage.** Avec autant de choix, une recette gagnante peut apparaître. *Parade :* des tests font courir des centaines de profils et échouent si une stratégie gagne partout.
5. **Les personnages proches.** Des visages réalistes gratuits et légers, c'est hors de portée. *Parade :* style film d'animation, dialogues portés par la posture et le texte.
6. **Les voix.** Pas de doublage à 0 € : messages en texte, avec ambiance sonore.
7. **Tes limites d'usage.** *Parade :* petites étapes enregistrées, `PROGRESS.md` à jour.

**Face à « Vide un désert » :** lumière, ciel, couleurs et interface peuvent s'en approcher. Densité du décor, finesse des ombres et détail des matières resteront en dessous.

## Décidé avec Mathis

1. **Parcours condensé :** on montre les moments décisifs, et chaque décision vaut pour une partie entière du parcours. Le compteur affiche les vrais kilomètres.
2. **Une course ratée se recommence.** Tant qu'elle n'est pas validée, la carrière n'avance plus. Le joueur garde ses acquis et sa fatigue, et doit mieux se préparer et mieux gérer son effort.

## Premiers repères pour la simulation

À compléter et vérifier dans les articles complets à l'étape 1.

- **Coût de la pente :** courir coûte le moins cher vers −20 %, marcher vers −10 %, puis le coût remonte quand la descente se raidit ([Minetti et al., 2002](https://iris.unibs.it/retrieve/ddc633e4-3c03-4e2e-e053-3705fe0a4c80/Minetti%20JAP%202002.pdf)).
- **Glucides :** les recommandations vont de 30–50 à 90 g/h selon les sources, et la plupart des coureurs d'ultra-trail restent sous 90 g/h ([revue de 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8197833/)).
- **Digestion :** les troubles sont fréquents en ultra, mais les chiffres varient beaucoup d'une étude à l'autre. L'entraînement digestif est recommandé (même revue).
- **Entraînement :** chez 169 hommes sur 100 km, vitesse d'entraînement, kilométrage hebdomadaire et âge expliquent ensemble environ 43 % des écarts de temps ([étude](https://pubmed.ncbi.nlm.nih.gov/21319608/)). Le reste n'est pas « le mental » : cette étude ne le mesure pas.
- **Mental :** se parler, se fixer des buts, l'imagerie, les encouragements et la rivalité directe peuvent aider l'endurance ; la fatigue mentale la dégrade ([revue de 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4473096/)). Dans une petite étude à vélo (24 personnes), deux semaines de travail du discours intérieur font passer le temps tenu de 637 à 750 secondes ([étude de 2014](https://pubmed.ncbi.nlm.nih.gov/24121242/)). C'est un temps tenu à puissance fixe : le gain de vitesse en course serait bien plus petit.
