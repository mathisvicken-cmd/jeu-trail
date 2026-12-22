# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

**Étape 1 (stratégie du 10 km, sans 3D) : jouable. En attente du retour de Mathis. Ne pas commencer l'étape 2 avant.**

Jeu en ligne : https://mathisvicken-cmd.github.io/jeu-trail/

## Fait
- Étape 0 : plan validé.
- Étape 1 : création du personnage, 8 semaines d'entraînement, événements de vie, matériel, plan de course, course avec décisions par partie, coups de mou, bilan, échec à recommencer, sauvegarde avec export et import, tests, publication automatique.

## À faire
- [ ] Retour de Mathis sur l'étape 1, puis ajustements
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
- « Valider » = passer sous le temps de qualification (1 h 22 sur les Mélèzes). L'objectif personnel, plus ambitieux, ne bloque pas.
- Le bilan rejoue la même course en changeant une seule décision. Chaque aléa a sa propre clé de tirage (`alea.ts`), sinon ces comparaisons seraient fausses.
- Titre provisoire : « Encore un col ».
- Travail sur `main`, comme demandé dans la consigne.

## À savoir
- Poids du mental visé : 2–5 % du temps sur 10 km, 5–8 % sur 40 km, 10–15 % sur 100 km (réglage de jeu).
- « Course de nuit », « récupération » et « digestion » pèsent peu ou pas sur le 10 km : prévu pour les longues courses.
- Le moteur avance par pas de 20 m ; l'écran interpole (`horloge` dans `affichage/course.ts`).
- Animations pour l'étape 2 : https://opengameart.org/content/universal-animation-library (CC0, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, 53 os). Pas encore dans le dépôt.
- Kenney, Poly Pizza et itch.io répondent 403 depuis la session.
- Les captures de référence ne sont pas dans le dépôt : une personne réelle y apparaît.
