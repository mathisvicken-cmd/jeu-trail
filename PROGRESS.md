# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

**Étape 1 validée. Étape 2 (essai visuel) en ligne, en attente du retour de Mathis. Ne pas commencer l'étape 3 avant.**

Jeu en ligne : https://mathisvicken-cmd.github.io/jeu-trail/

## Fait
- Étape 0 : plan validé.
- Étape 1, deuxième version : 5 profils de départ, 5 orientations, une décision de vie par semaine, budget et places limitées dans le sac, course où tout se décide étape par étape, rencontres tirées au sort, coups de mou, bilan, échec à recommencer, sauvegarde avec export et import, tests, publication automatique.

## À faire
- [x] Étape 1 validée par Mathis (34 rencontres ajoutées pour varier les courses)
- [ ] Étape 2 : retour de Mathis sur l'essai 3D (images par seconde, mouvement, décor), puis ajustements
- [ ] Étape 3 : le 10 km en direct
- [ ] Étape 4 : mental, rencontres, carrière, histoire (d'abord `docs/recits.md`)
- [ ] Étape 5 : 40 km et 100 km
- [ ] Étape 6 : finitions (son, tutoriel, équilibrage, performance)

## Décisions prises
- Three.js, TypeScript, Vite ; `simulation` (calcul), `donnees` (contenu), `affichage` (écrans, avec lit-html).
- Le joueur ne dirige pas le coureur, il décide ; chaque décision vaut pour une partie entière du parcours.
- Le corps fixe le plafond, le mental décide de ce qu'on en tire.
- Une course ratée bloque la carrière et se recommence : 4 semaines de préparation, acquis et fatigue conservés, autre météo.
- « Valider » = passer sous le temps de qualification (1 h 21 sur les Mélèzes). L'objectif personnel, plus ambitieux, ne bloque pas.
- Le bilan rejoue la même course en changeant une seule décision. Chaque aléa a sa propre clé de tirage (`alea.ts`), sinon ces comparaisons seraient fausses.
- Orienter tout le jeu sur la décision : dépenser ou non une chose rare (argent, congés, temps, sommeil). Uniquement des décisions de la vraie vie, **pas de kit de soins**.
- Rien ne se décide sur l'allure avant la course : effort, façon de monter ou descendre et nourriture se choisissent au début de chaque étape, sans choix coché d'avance.
- Le bilan rejoue aussi la préparation, avec les mêmes événements, en changeant un seul choix de vie.
- Titre provisoire : « Encore un col ».
- Travail sur `main`, comme demandé dans la consigne.

## À savoir
- Poids du mental visé : 2–5 % du temps sur 10 km, 5–8 % sur 40 km, 10–15 % sur 100 km (réglage de jeu).
- « Course de nuit », « récupération » et « digestion » pèsent peu ou pas sur le 10 km : prévu pour les longues courses.
- Ajouter une carte de vie : `donnees/cartesVie.ts` (toujours un choix gratuit en argent et en congés). Une rencontre : `donnees/evenementsCourse.ts`.
- Sauvegarde en version 2 : les parties de la première version ne sont plus lues.
- Équilibre mesuré sur 200 parties (randonneur, « La chèvre », bonne gestion en course) : choix de vie réfléchis, environ 2 réussites sur 3 au premier essai ; au hasard, 1 sur 2 ; mauvais choix, moins de 1 sur 4. « Parent de jumeaux » et « chaise de bureau » sont les plus durs. Mesurer sur 150 parties au moins : 24 ne suffisent pas.
- Le moteur avance par pas de 20 m ; l'écran interpole (`horloge` dans `affichage/course.ts`).
- Kenney, Poly Pizza et itch.io répondent 403 depuis la session.
- Les captures de référence ne sont pas dans le dépôt : une personne réelle y apparaît.

## Étape 2 : essai visuel (en ligne, attend l'avis du joueur)

- Menu > « Voir la 3D (essai) » : 1 040 m de sentier (forêt, alpage, raide, crête, descente), caméra derrière le coureur, 4 moments de la journée, 3 qualités, compteur d'images par seconde. Chargé à la demande : 4,5 Mo.
- `src/rendu3d/foulee.ts` : foulée calculée (vitesse, pente, fatigue, mains sur les cuisses). `parcours.ts` : une seule fonction `sol(x, z)` pour le relief, les plantes et les pieds. `scene.ts` : assemblage, caméra, qualité (la définition baisse seule si l'image rame).
- `outils/` : fabrication des modèles et des textures. `atelier.html` et `scene.html` : bancs de contrôle, hors du jeu publié.
- Mesuré : pied d'appui qui glisse de 4 à 12 cm/s en médiane, aucun pied enfoncé de plus de 1 cm.
- **Non mesuré : la fluidité sur un vrai ordinateur** (ici le rendu est logiciel). Environ 1 à 1,5 million de triangles par image en « Normale ».
- Encore en dessous de la référence : tissus rigides (gilet, queue de cheval), rochers sombres, passage visible entre herbe proche et lointaine, pas d'orage ni de son, spectateurs sommaires.
