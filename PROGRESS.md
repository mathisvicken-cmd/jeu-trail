# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

**Étape en cours : 0, le plan. En attente de l'accord de Mathis. Ne pas coder avant.**

## Fait
- Plan rédigé, accès aux ressources vérifié.

## À faire
- [ ] Réponses de Mathis aux trois questions de `docs/PLAN.md`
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
- Travail sur `main`, comme demandé dans la consigne.

## Proposé, à valider par Mathis
- Sentier 3D condensé, course ratée définitive en carrière avec un mode libre à côté, difficulté progressive.

## Notes techniques
- Animations : https://opengameart.org/content/universal-animation-library (CC0, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, squelette de 53 os). Fichier pas encore dans le dépôt.
- Kenney, Poly Pizza et itch.io répondent 403 depuis la session.
- Les captures de référence de « Vide un désert » étaient jointes à la conversation. Elles ne sont pas dans le dépôt, car une personne réelle y apparaît.
