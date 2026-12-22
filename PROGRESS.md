# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

**Étapes 1 et 2 validées. Étape 3 (le 10 km en direct, en 3D) en ligne, en attente du retour de Mathis. Ne pas commencer l'étape 4 avant.**

Jeu en ligne : https://mathisvicken-cmd.github.io/jeu-trail/

## Fait
- Étape 0 : plan validé.
- Étape 1, deuxième version : 5 profils de départ, 5 orientations, une décision de vie par semaine, budget et places limitées dans le sac, course où tout se décide étape par étape, rencontres tirées au sort, coups de mou, bilan, échec à recommencer, sauvegarde avec export et import, tests, publication automatique.

## À faire
- [x] Étape 1 validée par Mathis (34 rencontres ajoutées pour varier les courses)
- [x] Étape 2 : rendu jugé superbe ; bugs d'affichage, fondus, caméra libre et coureuse repris ensuite
- [x] Étape 3, premier retour : « très bien » ; écran qui saute corrigé, parcours passé à taille réelle
- [ ] Étape 3 : retour de Mathis sur le parcours à taille réelle et les vols
- [ ] Demandé par Mathis pour la version 1 : carrière d'une quinzaine de courses jusqu'à un grand ultra (nom inventé), gagner la saison, bruits, modèles encore améliorés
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

## La 3D

- **Course en direct, à taille réelle** (`src/rendu3d/direct.ts`) : un mètre affiché = un mètre couru. Le 10 km est une vraie boucle de 10,4 km ; départ et arrivée sont dans le même village. On joue une quinzaine de moments (étapes, rencontres, arrivée) à vitesse naturelle ; entre deux, la caméra survole le sentier et le compteur défile. Environ 6 min 40, plus les décisions.
- **Vol** (`partir`, `voler`) : la simulation court d'un trait jusqu'au prochain moment ; si un imprévu survient en route, on se pose dessus. Un nuage cache le changement de lieu. À moins de 70 m, on y va en courant.
- **Fenêtres** (`Monde.preparer`, `installer`) : seuls 260 m de sentier sont détaillés. Le lieu suivant se construit pendant qu'on joue, 3 ms par image (0,25 s de calcul en tout). Le reste de la vallée est en maille large, avec environ 110 000 arbres dessinés chacun par une image.
- `Parcours(…, boucle = true)` : relief de toute la vallée, calculé en 0,3 s. Rien n'est propre au 10 km : une autre course n'a besoin que de ses étapes.
- **Écran qui sautait** : changer la définition efface l'écran, donc toujours avant de dessiner. `chauffer()` prépare personnages, objets et ombres pendant le chargement. Un seul squelette par personnage (`unSquelette`).
- `scene.ts` : assemblage, peloton, public, rencontres mises en scène (`jouer`), caméra. `batiments.ts` : village, arches, barrières, ravito, objets. `commandes.ts` : souris et touches. `affichage/course.ts` : écran, avec repli sur la carte si la 3D échoue ou si on choisit « Sans 3D ».
- **Sol unique** : `Parcours.poser(x, z)` rend la hauteur du triangle affiché ; herbe, rochers, arbres et pieds passent par elle. Les carrés de terrain s'alignent sur leur voisin plus large (test : aucun trou). Le bord du terrain rejoint les montagnes.
- **Fondus** : rien n'apparaît d'un coup. Arbres, rochers, fougères et coureurs basculent point par point (`TRAME`) ; l'herbe pousse au bord du tapis ; les ombres s'estompent au bord de leur zone.
- **Caméra** : glisser, molette, flèches, V (derrière), C (recentrer) ; retour automatique après 5 s ; jamais sous le sol.
- **Coureuse** : corps, visage, débardeur, short, tresse, queue de cheval ou carré qui bougent. `Coureur.femme` est facultatif dans la sauvegarde et sans effet sur la performance.
- Le tronc en travers se contourne à l’écran, même si le texte raconte un saut.
- Rencontres sans image, racontées par le texte seul : chien, vaches, chamois, pierre, balise, ruisseau, fanfare, bouchon, brume.
- `outils/` : fabrication des modèles et des textures. `atelier.html` et `scene.html` (`?c=1` : le 10 km) : bancs de contrôle, hors du jeu publié.
- Météo : beau, frais (brumeux) ou pluie. Pas d'orage. Pas de son.
- **Non mesuré : la fluidité sur un vrai ordinateur** (ici le rendu est logiciel). Environ 2 millions de triangles et 660 appels par image au village en « Normale ».
- Encore en dessous de la référence : tissus du gilet rigides, spectateurs peu variés et habillés en sportifs, façades répétitives, chutes montrées par un simple fondu.
