# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

**Étape en cours : 0, le plan. En attente de l'accord de Mathis. Ne pas coder avant.**

## Fait
- Plan rédigé, accès aux ressources vérifié.

## À faire
- [ ] Réponses de Mathis aux deux questions ouvertes de `docs/PLAN.md`
- [ ] Étape 1 : la stratégie sans 3D, sur le 10 km, et le déploiement GitHub Pages
- [ ] Étape 2 : test visuel sur 1 km
- [ ] Étape 3 : le 10 km en direct
- [ ] Étape 4 : mental, rencontres, carrière, histoire (d'abord `docs/recits.md`)
- [ ] Étape 5 : 40 km et 100 km
- [ ] Étape 6 : finitions

## Décisions prises
- Three.js, TypeScript, Vite ; simulation séparée de l'affichage.
- Le joueur ne dirige pas le coureur, il décide.
- Le bilan recalcule la course en changeant une décision à la fois.
- Mathis : résultats fidèles à la préparation et à la physique. Le corps fixe le plafond, le mental (variable selon le personnage) décide de ce qu'on en tire. Voir « La règle d'or » dans `docs/PLAN.md`.
- Travail sur `main`, comme demandé dans la consigne.

## Proposé, à valider par Mathis
- Sentier 3D condensé, course ratée définitive en carrière avec un mode libre à côté.
- Poids du mental sur le temps : 2–4 % (10 km), 5–8 % (40 km), 10–15 % (100 km).

## Notes techniques
- Animations : https://opengameart.org/content/universal-animation-library (CC0, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, squelette de 53 os). Fichier pas encore dans le dépôt.
- Kenney, Poly Pizza et itch.io répondent 403 depuis la session.
- Les captures de référence de « Vide un désert » étaient jointes à la conversation. Elles ne sont pas dans le dépôt, car une personne réelle y apparaît.
