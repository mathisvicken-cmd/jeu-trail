# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

**Étape 1 (stratégie du 10 km, sans 3D) : refondue autour des décisions, jouable. En attente du retour de Mathis. Ne pas commencer l'étape 2 avant.**

Jeu en ligne : https://mathisvicken-cmd.github.io/jeu-trail/

## Fait
- Étape 0 : plan validé.
- Étape 1, deuxième version : 5 profils de départ, 5 orientations, une décision de vie par semaine, budget et places limitées dans le sac, course où tout se décide étape par étape, rencontres tirées au sort, coups de mou, bilan, échec à recommencer, sauvegarde avec export et import, tests, publication automatique.

## À faire
- [ ] Retour de Mathis sur la deuxième version de l'étape 1, puis ajustements
- [ ] Étape 2 : test visuel, un coureur animé sur 1 km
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
- Animations pour l'étape 2 : https://opengameart.org/content/universal-animation-library (CC0, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, 53 os). Pas encore dans le dépôt.
- Kenney, Poly Pizza et itch.io répondent 403 depuis la session.
- Les captures de référence ne sont pas dans le dépôt : une personne réelle y apparaît.
