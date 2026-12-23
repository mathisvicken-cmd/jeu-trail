# Où en est le projet

Pour reprendre : lire ce fichier, puis `prompt-jeu-trail.md` (la demande) et `docs/PLAN.md` (la conception).

## Feuille de route de Mathis (23 décembre 2026) — elle prime sur tout le reste

La conception et les priorités se décident dans une autre conversation. Ici : coder, assembler, tester, publier. Un choix qui change beaucoup le jeu et n'est pas tranché ici va dans « Questions à trancher » du compte rendu.

**Cap.** Jeu pour tous avec l'âme trail, compréhensible sans courir et juste pour un traileur. Ordinateur seulement. Carrière d'environ 3 heures : 6 à 8 courses jusqu'à un grand ultra au nom inventé (remplace les 15 courses). Deux personnages qui reviennent : un rival, le dossard 118 aux chaussettes ananas, et une proche, Inès. Une course ratée ne bloque plus : la saison continue, avec moins de points.

**Une étape à la fois, puis s'arrêter et attendre son retour.**

- [x] **Étape 1 : deux ouvertures à comparer.** *(Publiée le 23 décembre ; en attente du choix de Mathis entre A et B.)* Seul le début change ; après la création, tout reste identique. Liens `?debut=a` et `?debut=b` ; sans paramètre, jeu inchangé. Décors, personnages et écrans existants ; pas de nouvelles voix, texte seul là où la réplique n'existe pas.
  - A, en pleine montée (environ 60 s) : côte des Mélèzes, coureur déjà à bout (coureur et prénom par défaut), le 118 double en sifflotant, une décision (le suivre ou garder son allure), la conséquence, Inès crie le prénom plus haut, « Quatre semaines plus tôt… », création.
  - B, la petite histoire (environ 90 s) : au bureau, Bruno parie que je ne finirai pas ; relever le pari fièrement ou avec prudence ; le soir, Inès promet de venir ; le dossard 118 sur la liste des inscrits ; création.
- [ ] **Étape 2 : les 10 premières minutes.** L'ouverture gagnante devient le début normal. Tutoriel dans la première course, une notion à la fois, sans page de règles. Chaque choix dit ce qu'on risque avant et montre ce qu'il a fait après. Mesurer et réduire ce qui est téléchargé avant de jouer. Au moins 30 images par seconde sur son Mac. Sur téléphone, un message clair : le jeu se joue sur ordinateur.
- [ ] **Étape 3 : on s'attache.** Le 118 et Inès se souviennent des courses précédentes. Un visage qui joue : clignements, grimace dans l'effort, sourire aux encouragements. Inès au bord du chemin seulement si on a pris soin d'elle pendant la préparation.
- [ ] **Étape 4 : la saison.** Calendrier, classement, 6 à 8 courses, fin sur le grand ultra. Avant de coder : proposer le calendrier, la durée de chaque course et la forme de l'ultra, et attendre son accord.
- [ ] **Étape 5 : finitions.** Arrivée à l'image de la course vécue, public plus varié, musique discrète, film des moments forts, équilibrage.

**Règles.** Travailler sur `main` et publier à la fin de chaque étape. Ne pas casser les sauvegardes, ou prévenir avant. Tenir ce fichier à jour. Une étape est finie quand les tests passent, qu'elle a été jouée dans un navigateur et que les captures ont été regardées d'un œil critique.

**Compte rendu de fin d'étape**, en français simple, prêt à copier : 1. ce qui est fait, avec les liens ; 2. ce qui est vérifié et ce qui ne l'est pas ; 3. ce qui reste faible ; 4. ce que Mathis doit tester, pas à pas ; 5. questions à trancher.

## Avant cette feuille de route

**Étapes 1 et 2 validées. Étape 3 : sixième version (vrais mouvements enregistrés, voix du coureur selon son état, départ derrière la ligne), à tester avec Mathis.**

Jeu en ligne : https://mathisvicken-cmd.github.io/jeu-trail/

## Fait
- Étape 0 : plan validé.
- Étape 1, deuxième version : 5 profils de départ, 5 orientations, une décision de vie par semaine, budget et places limitées dans le sac, course où tout se décide étape par étape, rencontres tirées au sort, coups de mou, bilan, échec à recommencer, sauvegarde avec export et import, tests, publication automatique.

## À faire
- [x] Étape 1 validée par Mathis (34 rencontres ajoutées pour varier les courses)
- [x] Étape 2 : rendu jugé superbe ; bugs d'affichage, fondus, caméra libre et coureuse repris ensuite
- [x] Étape 3, premier retour : « très bien » ; écran qui saute corrigé, parcours passé à taille réelle
- [x] Étape 3, deuxième retour : interface, sons, rencontres liées au décor, actions visibles, équipement visible, survol sans nuage, allure au kilomètre, préparations variées
- [x] Étape 3, troisième retour : boire, collisions, chiens, bruits des boutons, premières voix
- [x] Étape 3, quatrième retour : gestes et objets refaits, oiseaux, dialogues réécrits et calés sur l'action, voix expressives, lèvres qui bougent, crique, blague, rendu (occlusion, conifères, maisons, ruisseaux)
- [x] Étape 3, cinquième retour : mouvements capturés sur de vraies personnes, tous les gestes revus, voix du coureur en trois états, tout le monde derrière la ligne, point complet et idées remis à Mathis dans un document
- [ ] Tester cette version avec Mathis ; lui demander les sons qui agacent et le nombre d'images par seconde sur son Mac
- La suite est dans la feuille de route, en haut.

## Décisions prises
- Three.js, TypeScript, Vite ; `simulation` (calcul), `donnees` (contenu), `affichage` (écrans, avec lit-html).
- Le joueur ne dirige pas le coureur, il décide ; chaque décision vaut pour une partie entière du parcours.
- Le corps fixe le plafond, le mental décide de ce qu'on en tire.
- Une course ratée bloque la carrière et se recommence : 4 semaines de préparation, acquis et fatigue conservés, autre météo. *(Remplacé par la feuille de route : à changer à l'étape 4.)*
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
- **Vol** (`partir`, `voler`) : la simulation court d'un trait jusqu'au prochain moment ; si un imprévu survient en route, on se pose dessus. La caméra monte, suit le sentier en accéléré et redescend : aucun écran blanc ni noir. À moins de 70 m, on y va en courant.
- **Fenêtres** (`Monde.preparer`, `installer`) : seuls 260 m de sentier sont détaillés. Le lieu suivant se construit pendant qu'on joue, 3 ms par image (0,25 s de calcul en tout). Le reste de la vallée est en maille large, avec environ 110 000 arbres dessinés chacun par une image.
- `Parcours(…, boucle = true)` : relief de toute la vallée, calculé en 0,3 s. Rien n'est propre au 10 km : une autre course n'a besoin que de ses étapes.
- **Écran qui sautait** : changer la définition efface l'écran, donc toujours avant de dessiner. `chauffer()` prépare personnages, objets et ombres pendant le chargement. Un seul squelette par personnage (`unSquelette`).
- `scene.ts` : assemblage, peloton, public, rencontres mises en scène (`jouer`), caméra. `batiments.ts` : village, arches, barrières, ravito, objets. `commandes.ts` : souris et touches. `affichage/course.ts` : écran, avec repli sur la carte si la 3D échoue ou si on choisit « Sans 3D ».
- **Sol unique** : `Parcours.poser(x, z)` rend la hauteur du triangle affiché ; herbe, rochers, arbres et pieds passent par elle. Les carrés de terrain s'alignent sur leur voisin plus large (test : aucun trou). Le bord du terrain rejoint les montagnes.
- **Fondus** : rien n'apparaît d'un coup. Arbres, rochers, fougères et coureurs basculent point par point (`TRAME`) ; l'herbe pousse au bord du tapis ; les ombres s'estompent au bord de leur zone.
- **Caméra** : glisser, molette, flèches, V (derrière), C (recentrer) ; retour automatique après 5 s ; jamais sous le sol.
- **Coureuse** : corps, visage, débardeur, short, tresse, queue de cheval ou carré qui bougent. `Coureur.femme` est facultatif dans la sauvegarde et sans effet sur la performance.
- `outils/` : fabrication des modèles et des textures. `atelier.html` et `scene.html` (`?c=1` : le 10 km) : bancs de contrôle, hors du jeu publié.
- Météo : beau, frais (brumeux) ou pluie. Neige sous 2 °C en pays de neige.
- **Non mesuré : la fluidité sur un vrai ordinateur** (ici le rendu est logiciel). Environ 1,7 million de triangles et 460 appels par image au village en « Normale » : le relief des façades (volets, cadres, fleurs) n’est dessiné qu’à moins de 56 m (`Chantier.detail`).
- Encore en dessous de la référence : tissus du gilet rigides, spectateurs peu variés et habillés en sportifs, façades répétitives.

## Rencontres, pays, sons, interface

- **Rencontre** : textes dans `donnees/evenementsCourse.ts` et `rencontresAilleurs.ts` ; décor posé avant la question (`DECORS`) et suite de pas jouée après la réponse (`ACTIONS`) dans `rendu3d/scenes.ts`. Un test exige un décor par rencontre et une action par choix. `actions.html` : répéter une scène hors du jeu.
- **Quatre pays** (`donnees/courses/`) : Mélèzes (carrière), Douaniers, Coulée Noire, Trace Blanche. Couleurs, plantes et lumière dans `rendu3d/decors.ts`. Accessibles par « Course libre » (`Carriere.libre`, coureur déjà prêt, chrono resserré de 7 %).
- **Équipement** : `affichage/tenue.ts` (ce qu'il porte) et `rendu3d/equipement.ts` (où ça se fixe). Une flasque se vide, un gel mangé disparaît.
- **Écrans** : `toile.ts` (fond et coureur en 3D, `rendu3d/vestiaire.ts`), `passages.ts` (glissement entre écrans, poussière au clic), `icones.ts`. Boutons façon panneaux de sentier, choix façon dossards.
- **Sons** : `sons.ts` (moteur, bruits des boutons), `ambiance.ts` (paysage sonore de chaque pays), `sonsTable.ts` (écrit par `outils/sons.py`). 124 fichiers, 9 Mo, chargés à la demande. **Jamais écoutés depuis la session : aucun haut-parleur.** Seuls le chargement et la lecture sans erreur sont vérifiés.
- **Préparation** : onze orientations, cinq proposées par tentative ; une cinquantaine de scènes de vie, certaines réservées à une orientation ou à un passé (`pour`).
- **Corps et chocs** : `solides.ts`. Troncs, rochers, tables, gens, coureurs et animaux ont un corps. `voie` choisit un écart libre à l'avance, `pousser` sépare ce qui se touche quand même, `pierre` pose le pied sur les cailloux. Mesuré sur des courses entières dans les quatre pays : le coureur ne traverse rien et ne reste jamais bloqué.
- **Mouvements enregistrés** : `outils/captures/` découpe des captures CMU et 100STYLE et écrit `public/3d/mouvements.bin` (950 Ko) et `mouvementsTable.ts` ; les captures d'origine ne sont pas dans le dépôt. `mouvements.ts` les lit et mélange les foulées selon vitesse, pente et fatigue. `foulee.ts` recale les pieds au sol et raccorde deux gestes en faisant fondre l'écart entre les poses. `JOUES` (dans `gestes.ts`) : gestes enregistrés ; `POSES` : ceux encore dessinés à la main. `coureur.occupe` : il se relève, la course attend.
- **Gestes** : `foulee.ts` (course, marche, bras par cinématique inverse), `volume.ts` (volume du corps : aucun bras ne le traverse), `batons.ts` (plantés au sol, main sur la poignée), `gestes.ts` (poses). `siege` dans un pas de `scenes.ts` assoit le coureur sur un vrai siège.
- **Oiseaux** : `oiseau.ts`, plume par plume, taille réelle ; un test vérifie qu'ils volent bec en avant.
- **Rendu** : `finition.ts` (occlusion ambiante, tons, vignettage), actif en « Normale » et « Belle » ; l'occlusion est la première chose coupée si l'image ralentit. `vegetation.ts` : conifères en spirale. `batiments.ts` : façades en relief. `parcours.ts` (`ravin`) : lits de ruisseau creusés.
- **Objets** : `objets.ts`, plus six objets scannés Poly Haven (`outils/objets.mjs`), chargés par pays (`SCANS_DE`).
- **Boire et manger** : `prises.ts`. Sortir l'objet de la poche, l'ouvrir, le porter aux lèvres avec la bonne inclinaison, le ranger. Une gorgée part toute seule de temps en temps (`gorgee`).
- **Animaux** : `quadrupede.ts`, pas, trot et galop calculés, pattes posées au sol. Les modèles de chiens étaient tournés d'un quart de tour : c'était la cause des chiens qui couraient de travers.
- **Neige** : `hiver` (dans `coureur.ts`) habille tout le monde d'une sous-couche, d'un collant et de gants.
- **Voix** : textes dans `outils/repliques.py`, qui écrit `donnees/repliques.json` (`ev.<rencontre>.0` à l'approche, `ev.<rencontre>.<choix>` après la réponse, puis `.b` et `.c` pour l'échange, `.rate` si ça tourne mal, `.H` ou `.F` quand c'est le coureur). `affichage/voix.ts` décide qui parle et quand ; la première phrase part assez tôt pour finir quand la question se pose, et l'action attend la fin de l'échange.
- **Fabriquer une voix** : `outils/voix-fabriquer.py` (Qwen3-TTS), puis `outils/voix.py`. Trois pièges : les consignes de jeu se donnent en anglais (en français le moteur les ignore, un homme sort avec une voix de femme) ; demander une voix décrite à chaque phrase change de personne à chaque fois, il faut une voix de référence par personnage et la faire continuer ; toujours mesurer hauteur, ressemblance et transcription. Jamais écoutées depuis la session.
- **Voix du coureur** : `moi.<mot>.<état>` avec `f` frais, `p` à la peine, `b` à bout ; `etatVoix` (dans `voix.ts`) choisit d'après l'effort, la pente et la réserve. Chaque état a son enregistrement de référence, troisième colonne de `outils/voix-consignes.txt` : c'est la référence qui donne l'émotion, bien plus que la consigne. Son halètement se tait quand il parle.
- **Deux ouvertures à comparer** : `affichage/ouverture.ts`, appelé par `main.ts` seulement si l'adresse porte `?debut=a` ou `?debut=b`. Rien n'est enregistré, la création suit telle quelle. A : une vraie course (`Direct`) posée dans le mur du Bélier avec une seule rencontre, le 118 ; sans 3D, la même scène en cartes. B : des cartes (`CARTES`), avec Bruno, Inès et le 118 debout dans le décor. Images `fonds/bureau.webp` et `fonds/soiree.webp` : captures du village des Mélèzes. Le sifflotement est calculé (`outils/sifflote.py`). « Quatre semaines plus tôt… » est la phrase demandée ; la préparation, elle, dure huit semaines (`SEMAINES_INITIALES`) : à trancher avec Mathis.
- **Lèvres** : `rendu3d/machoire.ts` ouvre la mâchoire dans le nuanceur de la peau, d'après la force du son joué (`ouverture` dans `sons.ts`).
- **Boutons** : `outils/boutons.py`, coups de bois synthétisés, tous de la même famille.
- **Choix** : cinq au plus, toujours en rangées pleines (`rangee`). « Serrer les dents » a été retiré des coups de mou.
