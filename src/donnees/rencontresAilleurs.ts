import type { EvenementCourse } from './evenementsCourse';
/** Les rencontres qui n'existent que dans un pays. `ailleurs` dit dans quelles sections de quelle course. */
export const AILLEURS: EvenementCourse[] = [
  // --- Le Sentier des Douaniers
  { id: 'filets', sections: [], ailleurs: { calanques: [0] }, titre: 'Des filets en travers du quai', texte: 'Un pêcheur répare ses filets au beau milieu du parcours. Il était là avant la course. Il était là avant le port.', defaut: 'contourner', choix: [
    { id: 'sauter', nom: 'Sauter par-dessus', effet: { secondes: -4, moral: 4, texte: 'Deux bonds, zéro maille accrochée. Le pêcheur hoche la tête, ce qui est énorme.' }, rate: { chance: 0.35, competence: 'technique', effet: { secondes: 16, moral: -6, casse: 0.05, ton: 'mal', texte: 'La plus grosse prise de la journée porte un dossard.' } } },
    { id: 'aider', nom: 'Tenir le filet trente secondes', effet: { secondes: 30, moral: 13, gens: true, ton: 'bien', texte: 'Il t’apprend un nœud. Tu l’oublies aussitôt. Lui non plus ne t’en veut pas.' } },
    { id: 'contourner', nom: 'Faire le tour', detail: '6 secondes', effet: { secondes: 6, texte: 'Tu longes l’eau, entre deux barques. Joli, comme détour.' } } ] },
  { id: 'chatport', sections: [], ailleurs: { calanques: [0] }, titre: 'Le chat du port', texte: 'Il est couché exactement au milieu. Deux cents coureurs l’ont évité. Il n’a pas remarqué.', defaut: 'enjamber', choix: [
    { id: 'caresser', nom: 'Le caresser', detail: '10 secondes', effet: { secondes: 10, moral: 11, ton: 'bien', texte: 'Il ronronne, puis te mord un peu. C’est un contrat honnête.' } },
    { id: 'enjamber', nom: 'L’enjamber', effet: { moral: 2, texte: 'Il ouvre un œil. Tu as été noté.' } } ] },
  { id: 'fontaine', sections: [], ailleurs: { calanques: [0, 5] }, titre: 'Une fontaine', texte: 'L’eau coule dans un bac de pierre. Glacée. Le soleil, lui, a commencé sa journée tôt.', condition: x => x.meteo.temperature >= 20, defaut: 'passer', choix: [
    { id: 'arroser', nom: 'Mettre la tête dessous', detail: '14 secondes', effet: { secondes: 14, moral: 8, fraicheur: 0.03, froid: 6, ton: 'bien', texte: 'Tu ressors en criant un mot qui n’existe pas. Dix degrés de moins sous la casquette.' } },
    { id: 'passer', nom: 'Passer', effet: { moral: -2, texte: 'Le bruit de l’eau te suit pendant cent mètres.' } } ] },
  { id: 'goeland', sections: [], ailleurs: { calanques: [2, 4] }, titre: 'Il a vu ta barre', texte: 'Un goéland tourne au-dessus de toi. Pas au-dessus des autres. Il a un excellent dossier sur toi.', defaut: 'proteger', choix: [
    { id: 'partager', nom: 'Lui lancer un morceau', effet: { secondes: 5, moral: 5, texte: 'Il l’attrape en vol. Il reviendra avec des amis, mais pas aujourd’hui.' } },
    { id: 'proteger', nom: 'Serrer ta barre et filer', detail: 'Ça va coûter des jambes', effet: { secondes: -8, fraicheur: -0.03, moral: 1, texte: 'Deux cents mètres au sprint, poursuivi par un oiseau. Ton meilleur fractionné.' } } ] },
  { id: 'chevres', sections: [], ailleurs: { calanques: [3, 4] }, titre: 'Embouteillage à cornes', texte: 'Sept chèvres occupent le sentier. Le berger dit qu’elles vont bouger. Il le dit depuis ce matin.', defaut: 'attendre', choix: [
    { id: 'zigzag', nom: 'Passer entre elles', effet: { secondes: 4, moral: 6, texte: 'Gauche, droite, gauche. L’une d’elles goûte ton dossard.' } },
    { id: 'attendre', nom: 'Attendre sagement', detail: '20 secondes', effet: { secondes: 20, moral: 1, fraicheur: 0.015, texte: 'Elles bougent. Dans le sens de la course. Tu doubles une chèvre.' } },
    { id: 'belier', nom: 'Faire le bélier', detail: 'Bras écartés', effet: { moral: 9, ton: 'bien', texte: 'Tu bêles. Elles s’écartent par pitié. Le berger filme.' } } ] },
  { id: 'marches', sections: [], ailleurs: { calanques: [3] }, titre: 'L’escalier des contrebandiers', texte: 'Deux cents marches taillées dans le calcaire, aucune de la même hauteur. Les contrebandiers avaient de drôles de genoux.', defaut: 'une', choix: [
    { id: 'deux', nom: 'Deux par deux', effet: { secondes: -18, casse: 0.05, moral: 5, texte: 'Tu descends comme si on te poursuivait. L’ambiance est historique.' }, rate: { chance: 0.42, competence: 'technique', effet: { secondes: 22, casse: 0.14, moral: -9, ton: 'mal', texte: 'La marche suivante était plus basse que prévu. Beaucoup plus basse.' } } },
    { id: 'une', nom: 'Une par une', effet: { casse: 0.02, texte: 'Tac, tac, tac. Une machine à coudre qui descend à la mer.' } },
    { id: 'bord', nom: 'Par la terre, à côté', detail: '10 secondes', effet: { secondes: 10, casse: -0.01, texte: 'Plus long, plus mou. Les genoux envoient une carte de remerciement.' } } ] },
  { id: 'crique', sections: [], ailleurs: { calanques: [1, 2] }, titre: 'Une crique vide', texte: 'De l’eau turquoise, personne. Le genre d’endroit que les gens ne postent pas pour qu’il reste vide.', condition: x => !x.meteo.pluie, defaut: 'passer', choix: [
    { id: 'tremper', nom: 'Tremper les jambes', detail: '35 secondes', effet: { secondes: 35, moral: 12, fraicheur: 0.04, casse: -0.05, ampoule: 9, ton: 'bien', texte: 'Les cuisses disent merci. Les chaussettes disent autre chose.' } },
    { id: 'passer', nom: 'Continuer', effet: { moral: -3, texte: 'Tu sais exactement où tu seras cet après-midi.' } } ] },
  { id: 'mariage', sections: [], ailleurs: { calanques: [2, 5] }, titre: 'Oui, ils le veulent', texte: 'Des mariés posent pile sur le sentier. Le photographe recule en réglant son objectif. Il recule encore.', defaut: 'derriere', choix: [
    { id: 'photo', nom: 'Poser avec eux', detail: '15 secondes', effet: { secondes: 15, moral: 14, gens: true, ton: 'bien', texte: 'Tu seras dans l’album. Entre tante Odile et le gâteau, en short.' } },
    { id: 'baisser', nom: 'Passer accroupi sous l’objectif', effet: { secondes: 3, moral: 4, casse: 0.02, texte: 'Presque réussi. On voit une casquette sur toutes les photos.' } },
    { id: 'derriere', nom: 'Contourner derrière', detail: '7 secondes', effet: { secondes: 7, texte: 'Tu passes dans les buissons. Dans le Sud, ils piquent.' } } ] },
  { id: 'vigneron', sections: [], ailleurs: { calanques: [5] }, titre: 'Une grappe tendue', texte: 'Un vigneron tend du raisin à tout ce qui passe. Il en a déjà donné au vélo-balai.', defaut: 'merci', choix: [
    { id: 'gouter', nom: 'Prendre la grappe', detail: '12 secondes', effet: { secondes: 12, moral: 9, glucides: 16, gens: true, ton: 'bien', texte: 'Tu craches les pépins en courant. Un certain style, d’après lui.' } },
    { id: 'merci', nom: 'Remercier de la main', effet: { moral: 3, gens: true, texte: '« Revenez en octobre ! » Tu notes, sans trop savoir où.' } } ] },
  // --- La Coulée Noire
  { id: 'tambours', sections: [], ailleurs: { volcan: [0] }, titre: 'Cinq tambours et une rue', texte: 'Le bruit te passe par le ventre avant d’arriver aux oreilles. Tout le village tape dans ses mains, un peu à côté.', defaut: 'rythme', choix: [
    { id: 'suivre', nom: 'Courir au rythme', detail: 'Il est rapide', effet: { secondes: -14, fraicheur: -0.045, moral: 7, texte: 'Tu n’as jamais couru aussi juste. Ni aussi vite. Il reste neuf kilomètres.' } },
    { id: 'danser', nom: 'Danser dix secondes', effet: { secondes: 12, moral: 14, gens: true, ton: 'bien', texte: 'Une dame te corrige les épaules. Elle a raison.' } },
    { id: 'rythme', nom: 'Écouter en passant', effet: { moral: 3, texte: 'Le bruit reste dans les côtes jusqu’à la forêt.' } } ] },
  { id: 'cochon', sections: [], ailleurs: { volcan: [1] }, titre: 'Quelqu’un mange les balises', texte: 'Un cochon noir mâche la rubalise. Celle qui indiquait où tourner. Il a l’air de la trouver un peu sèche.', defaut: 'signaler', honneur: { choix: 'raccrocher', texte: 'Derrière toi, personne ne s’est perdu. Personne ne le saura non plus.' }, choix: [
    { id: 'raccrocher', nom: 'La remettre en place', detail: '25 secondes', effet: { secondes: 25, moral: 10, texte: 'Le cochon proteste. La balise tient. Elle est un peu mâchée, mais lisible.' } },
    { id: 'signaler', nom: 'Montrer le bon chemin derrière toi', effet: { secondes: 4, moral: 3, texte: 'Trois coureurs lèvent le pouce. Le cochon attaque la suivante.' } },
    { id: 'passer', nom: 'Passer', effet: { moral: -3, texte: 'Tu te demandes combien vont suivre le cochon.' } } ] },
  { id: 'cendre', sections: [], ailleurs: { volcan: [2] }, titre: 'Deux pas en avant, un en arrière', texte: 'La pente est en cendre. Tu montes, elle descend. Vous négociez.', defaut: 'traces', choix: [
    { id: 'traces', nom: 'Marcher dans les traces', effet: { secondes: 5, moral: 1, texte: 'Quelqu’un a fait le travail avant toi. Tu penses à lui avec tendresse.' } },
    { id: 'bord', nom: 'Chercher le dur, au bord', effet: { secondes: -9, moral: 4, texte: 'Une croûte de lave, sous dix centimètres de rien. Ça accroche.' }, rate: { chance: 0.35, competence: 'technique', effet: { secondes: 14, moral: -4, ton: 'mal', texte: 'Le dur était mou. Tu as de la cendre jusque dans les poches.' } } },
    { id: 'force', nom: 'Passer en force', detail: 'Ça va coûter des jambes', effet: { secondes: -15, fraicheur: -0.07, ampoule: 7, texte: 'Le volcan recule. Un peu. Tes mollets aussi.' } } ] },
  { id: 'fumerolle', sections: [], ailleurs: { volcan: [2, 3] }, titre: 'Le sentier fume', texte: 'Ça sort du sol, c’est blanc, ça sent l’œuf. Un panneau dit « Ne pas s’attarder ». Pas d’explication.', defaut: 'contourner', choix: [
    { id: 'traverser', nom: 'Traverser d’une traite', effet: { secondes: -3, moral: 4, texte: 'Dix mètres en apnée. Tu sens l’omelette jusqu’à l’arrivée.' }, rate: { chance: 0.42, competence: 'mental', effet: { secondes: 18, moral: -7, fraicheur: -0.025, ton: 'mal', texte: 'Tu as respiré au mauvais moment. Il n’y en avait pas de bon.' } } },
    { id: 'contourner', nom: 'Contourner sous le vent', detail: '12 secondes', effet: { secondes: 12, texte: 'Tu fais le grand tour. Le nuage aussi. Tu cours un peu plus vite.' } },
    { id: 'attendre', nom: 'Attendre que ça retombe', detail: '18 secondes', effet: { secondes: 18, fraicheur: 0.015, moral: 1, texte: 'Le volcan reprend son souffle. Toi aussi. C’est presque intime.' } } ] },
  { id: 'grondement', sections: [], ailleurs: { volcan: [2, 3] }, titre: 'Ça gronde', texte: 'Pas dans ton ventre. En dessous. Les cailloux sautillent sur place.', defaut: 'arreter', choix: [
    { id: 'arreter', nom: 'S’arrêter, écarter les bras', detail: '10 secondes', effet: { secondes: 10, moral: 2, texte: 'Ça passe. Un bénévole regarde sa montre : « Il est en avance, aujourd’hui. »' } },
    { id: 'continuer', nom: 'Continuer comme si de rien n’était', effet: { moral: 5, texte: 'Tu cours sur un tambour. Un tambour de mille mètres.' }, rate: { chance: 0.38, competence: 'mental', effet: { secondes: 8, moral: -10, ton: 'mal', texte: 'Tu penses à la lave pendant deux kilomètres. La lave ne pense pas à toi.' } } } ] },
  { id: 'sismo', sections: [], ailleurs: { volcan: [2, 3] }, titre: 'Une dame et un sismographe', texte: '« Marchez doucement, s’il vous plaît, j’ai deux cent quarante petits séismes depuis ce matin. » Elle montre la courbe : c’est le peloton.', defaut: 'doucement', choix: [
    { id: 'sauter', nom: 'Sauter à pieds joints', detail: '8 secondes', effet: { secondes: 8, moral: 13, gens: true, ton: 'bien', texte: '« 1,2 sur l’échelle de Richter ! » Elle l’écrit. Tu as une ligne dans un cahier.' } },
    { id: 'doucement', nom: 'Passer sur la pointe des pieds', effet: { secondes: 5, moral: 4, texte: 'La courbe reste plate. Elle lève un pouce ému.' } } ] },
  { id: 'tunnel', sections: [], ailleurs: { volcan: [4] }, titre: 'Un tunnel de lave', texte: 'La coulée a laissé un tuyau vide, noir, un peu bas. Le balisage entre dedans. Tu relis le balisage.', defaut: 'baisser', choix: [
    { id: 'baisser', nom: 'Baisser la tête et traverser', effet: { secondes: 2, moral: 3, texte: 'Il fait frais, il fait noir, et quelqu’un d’autre respire. C’est toi.' } },
    { id: 'crier', nom: 'Crier pour entendre l’écho', effet: { secondes: 6, moral: 10, ton: 'bien', texte: 'Tu cries « bonjour ». Le tunnel répond « jour… jour… jour… ». Optimiste, ce tunnel.' } },
    { id: 'dessus', nom: 'Passer par-dessus', detail: '20 secondes', effet: { secondes: 20, casse: 0.02, texte: 'La lave coupe un peu. Mais il y a du ciel.' } } ] },
  { id: 'sable', sections: [], ailleurs: { volcan: [4] }, titre: 'Un kilomètre de sable noir', texte: 'La descente est un toboggan de cendre fine. Devant, quelqu’un fait des bonds de cinq mètres en hurlant de joie.', defaut: 'lacets', choix: [
    { id: 'bottes', nom: 'Des bonds de géant', effet: { secondes: -22, moral: 12, casse: 0.03, ampoule: 4, ton: 'bien', texte: 'Tu voles. Tu atterris. Tu revoles. Il y a un âge pour ça, et c’est maintenant.' }, rate: { chance: 0.3, competence: 'technique', effet: { secondes: 14, moral: -2, ampoule: 8, ton: 'mal', texte: 'Le quatrième bond finit à plat ventre. C’est mou. C’est noir. C’est dans ta bouche.' } } },
    { id: 'lacets', nom: 'En petits lacets', effet: { casse: -0.01, ampoule: 3, texte: 'Tu dessines un grand S derrière toi. Un S très prudent.' } } ] },
  { id: 'mangue', sections: [], ailleurs: { volcan: [0, 5] }, titre: 'Mangues, prix d’ami', texte: 'Un gamin tient un stand plus haut que lui. Le prix d’ami, c’est zéro. « Faut juste dire que c’est la meilleure. »', defaut: 'merci', choix: [
    { id: 'prendre', nom: 'En manger une', detail: '14 secondes', effet: { secondes: 14, moral: 11, glucides: 20, gens: true, ton: 'bien', texte: 'C’est la meilleure. Tu le dis sans qu’il ait besoin de te le rappeler.' } },
    { id: 'merci', nom: 'Une autre fois', effet: { moral: 1, texte: '« C’est ce qu’ils disent tous. » Il a huit ans et déjà un métier.' } } ] },
  { id: 'plage', sections: [], ailleurs: { volcan: [5] }, titre: 'Sable noir, deux options', texte: 'En haut, le sable est mou et brûlant. En bas, il est dur, mais la mer passe vérifier.', defaut: 'sec', choix: [
    { id: 'mouille', nom: 'Courir au bord des vagues', detail: 'Plus dur, donc plus rapide', effet: { secondes: -14, moral: 6, ampoule: 11, texte: 'Une vague sur trois te rattrape. Tu ne comptes pas les vagues, tu comptes les places.' } },
    { id: 'sec', nom: 'Rester en haut, au sec', effet: { secondes: 8, fraicheur: -0.01, texte: 'Chaque pas s’enfonce. Mais tes chaussettes sont des chaussettes.' } } ] },
  // --- La Trace Blanche
  { id: 'bonhomme', sections: [], ailleurs: { blanche: [0] }, titre: 'Un bénévole très froid', texte: 'Un bonhomme de neige porte un gilet de signaleur. Il lui manque le nez. Le nez est par terre.', defaut: 'salut', choix: [
    { id: 'nez', nom: 'Lui remettre son nez', detail: '8 secondes', effet: { secondes: 8, moral: 9, ton: 'bien', texte: 'Une carotte, un quart de tour. Il a tout de suite plus d’autorité.' } },
    { id: 'salut', nom: 'Le saluer', effet: { moral: 3, texte: 'Il ne répond pas. C’est l’organisation, ça ne t’étonne pas.' } } ] },
  { id: 'boules', sections: [], ailleurs: { blanche: [0, 1] }, titre: 'Embuscade', texte: 'Quatre enfants, un tas de munitions, et cette lueur dans l’œil. Tu es exactement à portée.', defaut: 'encaisser', choix: [
    { id: 'repondre', nom: 'Répliquer', detail: '12 secondes', effet: { secondes: 12, moral: 14, gens: true, froid: 4, ton: 'bien', texte: 'Un tir parfait, en plein bonnet. Tu cries plus fort qu’eux.' } },
    { id: 'zigzag', nom: 'Courir en zigzag', effet: { secondes: -4, fraicheur: -0.02, moral: 4, texte: 'Aucune ne touche. Un enfant dit un mot qu’il n’a pas appris à l’école.' } },
    { id: 'encaisser', nom: 'Encaisser avec dignité', effet: { moral: 2, froid: 7, texte: 'Trois dans le dos, une dans le cou. Celle du cou descend.' } } ] },
  { id: 'traineau', sections: [], ailleurs: { blanche: [1, 3] }, titre: 'Chiens en face', texte: 'Un traîneau arrive droit sur toi. Le conducteur crie quelque chose. Les chiens n’écoutent pas non plus.', defaut: 'ecarter', choix: [
    { id: 'ecarter', nom: 'T’écarter et regarder', detail: '9 secondes', effet: { secondes: 9, moral: 9, texte: 'Quatre langues, seize pattes, un « pardon ! ». La neige retombe. Quel silence.' } },
    { id: 'courir', nom: 'Le croiser sans ralentir', effet: { secondes: -5, moral: 4, fraicheur: -0.02, texte: 'Il restait vingt centimètres. Le dernier chien t’a léché la main.' } } ] },
  { id: 'lac', sections: [], ailleurs: { blanche: [3] }, fixe: 0.32, titre: 'Le lac', texte: 'Il est gelé, c’est écrit. « 40 cm de glace. Normalement. » Quelqu’un a ajouté « normalement » au feutre.', defaut: 'petits', choix: [
    { id: 'glisser', nom: 'Prendre de l’élan et glisser', effet: { secondes: -14, moral: 11, ton: 'bien', texte: 'Quinze mètres sans lever un pied. Le temps d’un instant, tu es une compétition d’hiver.' }, rate: { chance: 0.45, competence: 'technique', effet: { secondes: 16, moral: -5, casse: 0.08, froid: 7, ton: 'mal', texte: 'Tu arrives de l’autre côté. Sur le dos, mais tu arrives.' } } },
    { id: 'petits', nom: 'À petits pas, bras écartés', effet: { secondes: 7, moral: 2, texte: 'Un pingouin prudent. La glace dit « crac », mais loin.' } },
    { id: 'bord', nom: 'Faire le tour par la rive', detail: '28 secondes', effet: { secondes: 28, texte: 'Tu ne sauras jamais. Tu vis très bien avec ça.' } } ] },
  { id: 'branche', sections: [], ailleurs: { blanche: [2, 5] }, titre: 'Une branche chargée', texte: 'Elle plie jusqu’au sentier sous trente kilos de neige. Elle attend quelqu’un. Tu es quelqu’un.', defaut: 'tour', choix: [
    { id: 'dessous', nom: 'Te baisser et foncer', effet: { moral: 3, froid: 10, texte: 'Tout est tombé. Dans le col. La neige descend le long du dos, sans se presser.' } },
    { id: 'secouer', nom: 'La secouer d’abord', detail: '7 secondes', effet: { secondes: 7, moral: 7, ton: 'bien', texte: 'Plouf. La branche remonte, soulagée. Ceux de derrière te remercient.' } },
    { id: 'tour', nom: 'Contourner dans la poudreuse', detail: '12 secondes', effet: { secondes: 12, fraicheur: -0.01, texte: 'De la neige jusqu’aux genoux. La branche a gagné sans bouger.' } } ] },
  { id: 'skieurs', sections: [], ailleurs: { blanche: [1, 4] }, titre: 'Deux skieurs dans la trace', texte: 'Ils montent côte à côte, tranquilles, en parlant de fromage. La trace fait un mètre de large.', defaut: 'trace', choix: [
    { id: 'poudreuse', nom: 'Doubler dans la poudreuse', detail: 'Ça va coûter des jambes', effet: { secondes: -13, fraicheur: -0.055, moral: 4, texte: 'Trente mètres de neige molle. Tu les doubles pendant le reblochon.' } },
    { id: 'trace', nom: 'Rester derrière un moment', effet: { secondes: 10, moral: 4, fraicheur: 0.02, gens: true, texte: 'Tu en sais désormais beaucoup sur la croûte. Et tu as récupéré.' } } ] },
  { id: 'igloo', sections: [], ailleurs: { blanche: [3, 4] }, titre: 'Un igloo, une théière', texte: 'Une femme sort de l’igloo avec un gobelet fumant. « Thé ? » Il ne manque que la question.', defaut: 'merci', choix: [
    { id: 'the', nom: 'Boire le thé', detail: '20 secondes', effet: { secondes: 20, moral: 11, froid: -18, glucides: 8, gens: true, ton: 'bien', texte: 'Ça descend, ça chauffe, ça rallume les doigts un par un.' } },
    { id: 'merci', nom: 'Remercier sans t’arrêter', effet: { moral: 2, texte: 'La fumée te suit un moment. Elle sentait la cannelle.' } } ] },
  { id: 'glisse', sections: [], ailleurs: { blanche: [5] }, titre: 'La grande glissade', texte: 'La pente est lisse comme un drap. Un enfant te tend sa luge. « Je te la prête, mais tu cries. »', defaut: 'pieds', choix: [
    { id: 'luge', nom: 'Prendre la luge', effet: { secondes: -20, moral: 15, gens: true, froid: 4, ton: 'bien', texte: 'Tu as crié. C’était dans le contrat. C’était aussi sincère.' } },
    { id: 'fesses', nom: 'Sur les fesses', effet: { secondes: -12, moral: 9, froid: 11, texte: 'Rapide, élégant, humide. Deux adjectifs sur trois.' } },
    { id: 'pieds', nom: 'Descendre en courant', effet: { casse: 0.03, moral: -2, texte: 'Une silhouette passe à ta gauche, assise, en hurlant de joie.' } } ] },
  { id: 'renard', sections: [], ailleurs: { blanche: [2] }, titre: 'Quelqu’un était là d’abord', texte: 'Un renard, roux sur blanc, une patte en l’air. Il attend de savoir ce que tu es.', defaut: 'courir', choix: [
    { id: 'regarder', nom: 'T’arrêter sans bruit', detail: '10 secondes', effet: { secondes: 10, moral: 13, ton: 'bien', texte: 'Cinq secondes les yeux dans les yeux. Il part en premier. Tu respires de nouveau.' } },
    { id: 'courir', nom: 'Continuer doucement', effet: { moral: 4, texte: 'Une queue rousse entre deux sapins. Puis juste les sapins.' } } ] },
];
/** Les rencontres écrites pour les Mélèzes qui voyagent bien : où les retrouver. */
export const PARTOUT: Record<string, Record<string, number[]>> = {
  enfants: { calanques: [0], volcan: [0], blanche: [0] }, lacet: { calanques: [0], volcan: [0], blanche: [0] }, debutant: { calanques: [0, 1], volcan: [0, 1], blanche: [0, 1] },
  rival: { calanques: [1], volcan: [1], blanche: [1] }, ananas: { calanques: [3], volcan: [4], blanche: [5] }, compagnon: { calanques: [1, 2], volcan: [1, 3], blanche: [1, 2] },
  soif: { calanques: [3, 4], volcan: [3, 4] }, caillou: { calanques: [3, 4], volcan: [4] }, photographe: { calanques: [4] }, crampe: { calanques: [3], volcan: [4], blanche: [5] }, blesse: { calanques: [4], volcan: [4], blanche: [5] },
  vent: { calanques: [2], volcan: [3], blanche: [4] }, veste2: { blanche: [4] }, brume: { volcan: [3], blanche: [4] }, genoupierre: { calanques: [4], volcan: [2] }, batonscoup: { calanques: [4], volcan: [2], blanche: [1] },
  ines: { calanques: [5], volcan: [5], blanche: [5] }, micro: { calanques: [5], volcan: [5], blanche: [5] }, sprint: { calanques: [5], volcan: [5], blanche: [5] }, duel: { calanques: [5], volcan: [5], blanche: [5] }, chrono: { calanques: [5], volcan: [5], blanche: [5] },
};
/** Ce que l'on trouve au ravito, selon le pays. */
export const AMBIANCES_PAYS: Record<string, string[]> = {
  calanques: ['Une table à l’ombre du sémaphore. Pastèque, olives, et un banc face à la mer. Personne ne regarde la pastèque.', 'Le gardien du sémaphore sert l’eau et surveille l’horizon. « Un bateau. » C’est tout ce qu’il dira. Il y a un banc.'],
  volcan: ['Ananas en tranches, bananes, et une bassine d’eau pour la tête. Le bénévole a de la cendre dans les sourcils et un banc à proposer.', 'Le refuge sert un bouillon qui a l’âge du volcan. Sur le mur, un panneau : « Dernière éruption : ». Le reste est effacé. Le banc, lui, est stable.'],
  blanche: ['Une marmite de soupe, un nuage de vapeur, trois paires de moufles qui servent. Le banc a une peau de mouton. C’est un piège.', 'Chocolat chaud, pain d’épices, et une guirlande allumée en plein jour. Le banc est contre le poêle. On ne voit plus celui qui est assis dessus.'],
};
