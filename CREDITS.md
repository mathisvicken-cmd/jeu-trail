# Crédits et licences

**Ce jeu n'est pas un conseil médical ni un plan d'entraînement.** Courses, marques et personnages sont inventés.

| Élément | Source | Licence |
|---|---|---|
| Polices Barlow et Barlow Condensed | The Barlow Project Authors, via `@fontsource` | SIL OFL 1.1 |
| lit-html (affichage) | Google LLC | BSD-3-Clause |
| Pictogrammes, icône | Dessinés par le code du jeu | Projet |
| Images de fond (`public/fonds/`) | Photographiées dans le jeu | Projet |
| Sons (`public/sons/`) | Joseph Sardin, BigSoundBank.com (« Additional sounds: Joseph SARDIN - BigSoundBank.com »), découpés et mélangés par `outils/sons.py` | CC0 |
| Bruits des boutons (`public/sons/ui-*`) | Synthèse, `outils/boutons.py` | Projet |
| Musiques (`public/musique/`) | Via OpenGameArt.org : `depart` = « La montagne » (Loyalty Freak Music), `arrivee` = « Determined to fly » (OwlishMedia), `duel` = « Opening theme, action/suspense » (nene), `dur` = « Snowfall » (Kistol) ; raccourcies et égalisées | CC0 |
| Clameur de l'arrivée (`fond-clameur`, `fond-cloches`, `cris`) | Joseph Sardin, BigSoundBank.com, superposés par `outils/clameur.py` | CC0 |
| Sifflotement du dossard 118 (`public/sons/sifflote.mp3`) | Air et son calculés, `outils/sifflote.py` | Projet |
| Voix (`public/voix/`) | Voix artificielles fabriquées avec Qwen3-TTS (Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign), chaque personnage décrit en mots dans `outils/repliques.py`, sans copier la voix de personne ; coupées et égalisées par `outils/voix.py` | Apache 2.0 |
| Essai de voix (`public/essai/`, page `ecoute.html`) | Dix répliques refaites avec VoxCPM2 (openbmb/VoxCPM2) à partir de nos propres voix artificielles, sans copier la voix de personne ; respirations ajoutées par `outils/voix.py` | Apache 2.0 |
| Three.js (moteur 3D) et son décodeur meshoptimizer | Auteurs de Three.js ; Arseny Kapoulkine | MIT |

### Fichiers 3D (`public/3d/`)

Tous sont modifiés (allégés, recolorés, recomposés) par les scripts du dossier `outils/`.

| Fichiers | Source | Licence |
|---|---|---|
| `male*.glb`, `female*.glb` | Corps, squelette, cheveux et vêtements MakeHuman / MPFB (makehumancommunity.org), paquets `makehuman_system_assets`, `shirts01`, `pants01`, `shoes01`, `equipment01`, `hats01`. Gilet et casquette taillés par `outils/coureur.py` | CC0 |
| `visages.bin` : expressions du visage | Cibles d'expression MakeHuman, réduites au visage par `outils/visages.py` | CC0 |
| `peau*.webp`, `yeux.webp`, `sourcils*.webp`, `cils.webp`, `cheveux_*.webp`, `chaussure.webp` | Textures MakeHuman. Les marques visibles sur la chaussure ont été effacées | CC0 |
| `sol_sentier*`, `sol_foret*`, `sol_pre*`, `sol_roche*` | Poly Haven : `rocky_trail_02`, `forrest_ground_01`, `leafy_grass`, `rock_face_03` | CC0 |
| `branche.webp`, `ecorce.webp`, `herbe.webp` | Poly Haven : `fir_tree_01`, `pine_bark`, `grass_medium_01` (fleurs dessinées par le script) | CC0 |
| `route`, `mur_pierre`, `enduit`, `planches`, `toit` | Poly Haven : `asphalt_04`, `broken_wall`, `white_plaster_02`, `weathered_brown_planks`, `grey_roof_01` | CC0 |
| `rochers.glb`, `fougeres.glb` | Poly Haven : `rock_moss_set_02`, `fern_02` | CC0 |
| `calanques/` | Poly Haven : `rocks_ground_09`, `withered_grass`, `forrest_sand_01`, `rock_pitted_mossy` | CC0 |
| `volcan/` | Poly Haven : `terrain_red_01`, `burned_ground_01`, `lichen_rock`, `rock_ground_02` | CC0 |
| `blanche/` | Poly Haven : `snow_floor`, `snow_02`, `snow_03`, `rock_face_03` | CC0 |
| `betes/` | Quaternius, via OpenGameArt ; surfaces lissées par `outils/betes-lisser.mjs` | CC0 |
| `objets/` | Poly Haven : `folding_wooden_stool`, `wicker_basket_01`, `wooden_bucket_01`, `wooden_crate_01`, `wine_barrel_01`, `vintage_radio_transceiver`, allégés par `outils/objets.mjs` | CC0 |

| `mouvements.bin` : gestes, course fatiguée, montée, position accroupie | CMU Graphics Lab Motion Capture Database, via le dépôt Hugging Face `codepawl/cmu-mocap-glb`. « The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. » | Libre d'usage, sans revente des données brutes |
| `mouvements.bin` : course et marche | 100STYLE, Ian Mason, Sebastian Starke et Taku Komura (2022), *Real-Time Style Modelling of Human Locomotion via Feature-Wise Transformations and Local Motion Phases*, zenodo.org/records/8127870 | CC BY 4.0 |

Les mouvements enregistrés ont été découpés, recalés et adaptés au squelette du jeu par `outils/captures/`. Quelques gestes (caillou, assis, glissade, patin, luge, grelotter) et les appuis au sol sont calculés par le code du jeu, comme le relief, les montagnes, les arbres et le ciel. Aucune animation Mixamo.

## Sources de la simulation

- Coût de la course et de la marche selon la pente : Minetti et al., 2002, *Journal of Applied Physiology*. Les deux formules sont reprises de l'article.
- Forme et fatigue : modèle classique à deux moyennes glissantes (42 et 7 jours).
- Autres repères et leurs limites : fin de `docs/PLAN.md`.
- Tout le reste (vitesse de progression, blessures, moral, chaussures) est un **réglage de jeu**, pas une donnée scientifique.
