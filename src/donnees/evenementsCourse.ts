import type { Cause, Coureur, Meteo, Sac } from '../simulation/types';
import { AILLEURS, PARTOUT } from './rencontresAilleurs';
export interface Effet { secondes?: number; moral?: number; fraicheur?: number; ampoule?: number; froid?: number; casse?: number; eau?: number; glucides?: number; gens?: boolean; texte: string; ton?: 'bien' | 'mal' | 'info' }
export interface Contexte { coureur: Coureur; meteo: Meteo; sac: Sac; decisions: Record<string, string>; eau: number; reserve: number }
export interface EvenementCourse {
  id: string; titre: string; texte: string;
  /** Sections (indices) des Mélèzes où la rencontre peut avoir lieu. */
  sections: number[];
  /** Et sur les autres courses. */
  ailleurs?: Record<string, number[]>;
  /** Toujours présent, à cette position (0 à 1) de la section. Sinon : tiré au sort. */
  fixe?: number;
  /** Un seul événement du groupe a lieu par course. */
  groupe?: string;
  condition?: (x: Contexte) => boolean;
  choix: { id: string; nom: string; detail?: string; besoin?: string; effet: Effet; rate?: { chance: number; competence?: 'orientation' | 'mental' | 'technique'; effet: Effet } }[];
  defaut: string;
  /** Au bilan, quand le choix honnête ou généreux a coûté du temps. */
  honneur?: { choix: string; texte: string };
}
const L: EvenementCourse[] = [
  { id: 'bouchon', sections: [0], titre: 'Le goulot', texte: 'Deux cents coureurs, un pont pour deux. Ça piétine. Certains passent par le talus.', defaut: 'attendre', choix: [
    { id: 'talus', nom: 'Doubler par le talus', detail: 'Ça va coûter des jambes', effet: { secondes: -16, fraicheur: -0.045, texte: 'Vingt places gagnées, des orties jusqu’aux genoux.' } },
    { id: 'attendre', nom: 'Attendre ton tour', effet: { secondes: 8, moral: 1, texte: 'Tu souffles. Tu écoutes la fanfare. Tu regrettes d’écouter la fanfare.' } } ] },
  { id: 'enfants', sections: [0, 5], titre: 'Une rangée de petites mains', texte: 'Six enfants tendent la main au bord de la route. Le plus petit a un gant de ski, on ne sait pas pourquoi.', defaut: 'passer', choix: [
    { id: 'taper', nom: 'Taper toutes les mains', detail: 'Quelques secondes', effet: { secondes: 5, moral: 9, gens: true, ton: 'bien', texte: 'Six mains, dont un gant. Tu souris encore cent mètres plus loin.' } },
    { id: 'passer', nom: 'Garder ta ligne', effet: { moral: -1, texte: 'Le gant de ski reste en l’air. Tu y repenseras.' } } ] },
  { id: 'rival', sections: [1], titre: 'Dossard 118', texte: 'Un coureur en chaussettes ananas te double en sifflotant. Dans une côte.', defaut: 'laisser', choix: [
    { id: 'suivre', nom: 'Prendre sa foulée', detail: 'Ça va coûter des jambes', effet: { secondes: -14, fraicheur: -0.07, moral: 5, texte: 'Tu colles aux ananas. Tu ne sifflotes pas, toi.' } },
    { id: 'laisser', nom: 'Le laisser filer', detail: 'La course est longue', effet: { moral: -4, texte: 'Les ananas s’éloignent. On verra bien là-haut.' } } ] },
  { id: 'ruisseau', sections: [1], titre: 'Le ruisseau a grossi', texte: 'Trois pierres rondes, luisantes, espacées par quelqu’un qui avait de grandes jambes.', condition: x => x.meteo.pluie, defaut: 'contourner', choix: [
    { id: 'sauter', nom: 'Sauter de pierre en pierre', effet: { moral: 4, texte: 'Hop, hop, hop. Personne n’a vu, évidemment.' }, rate: { chance: 0.5, competence: 'technique', effet: { secondes: 25, moral: -8, ampoule: 10, casse: 0.05, ton: 'mal', texte: 'Hop, hop, plouf. Tout le monde a vu, évidemment.' } } },
    { id: 'eau', nom: 'Traverser dans l’eau', effet: { secondes: 4, ampoule: 15, froid: 9, texte: 'Chaque pas fait maintenant « flouitch ».' } },
    { id: 'contourner', nom: 'Remonter jusqu’au pont', detail: '30 secondes', effet: { secondes: 30, texte: 'Pieds secs. Quinze dossards devant. Chacun ses priorités.' } } ] },
  { id: 'compagnon', sections: [1, 3], titre: 'Une voix à côté', texte: 'Une femme court à ta hauteur. « On fait un bout ensemble ? Je connais une blague, elle dure à peu près deux kilomètres. »', defaut: 'seul', choix: [
    { id: 'ensemble', nom: 'Caler ta foulée sur la sienne', detail: 'Un peu moins vite', effet: { secondes: 12, moral: 11, gens: true, fraicheur: 0.015, ton: 'bien', texte: 'La blague est mauvaise. Les deux kilomètres sont passés tout seuls.' } },
    { id: 'seul', nom: 'Rester à ton rythme', effet: { moral: -2, texte: 'Tu entends la chute de loin. Quelqu’un d’autre rit.' } } ] },
  { id: 'raccourci', sections: [1, 4], titre: 'Une trace qui coupe', texte: 'Le sentier fait un grand lacet. Une trace dans l’herbe, elle, n’en fait pas. Personne derrière.', defaut: 'sentier', honneur: { choix: 'sentier', texte: 'Le prix du chemin honnête. Il ne se discute pas.' }, choix: [
    { id: 'couper', nom: 'Couper', detail: 'Interdit', effet: { secondes: -35, moral: -3, texte: 'Personne n’a rien vu. À part toi.' }, rate: { chance: 0.45, effet: { secondes: 120, moral: -11, ton: 'mal', texte: 'Derrière le buisson, un commissaire de course mange un sandwich. Deux minutes de pénalité.' } } },
    { id: 'sentier', nom: 'Rester sur le sentier', effet: { moral: 3, texte: 'Le grand lacet. Il est joli, en plus.' } } ] },
  { id: 'balise', sections: [2], titre: 'Deux sentiers, une balise', texte: 'La rubalise pend entre deux chemins. Trois coureurs filent à gauche sans hésiter.', condition: x => x.coureur.reperages === 0, defaut: 'verifier', choix: [
    { id: 'suivre', nom: 'Suivre les trois', detail: 'Ils ont l’air sûrs d’eux', effet: { texte: 'Ils avaient raison. Ou de la chance.' }, rate: { chance: 0.45, competence: 'orientation', effet: { secondes: 95, moral: -12, ton: 'mal', texte: 'Cul-de-sac. Une vache vous regarde remonter tous les quatre.' } } },
    { id: 'verifier', nom: 'S’arrêter et chercher la suivante', detail: '12 secondes', effet: { secondes: 12, moral: 1, texte: 'Balise à droite. Tu siffles les trois autres, qui font demi-tour.' } } ] },
  { id: 'cloche', sections: [2], titre: 'Une cloche, tout en haut', texte: 'Un vieux monsieur agite une cloche de vache au sommet du mur. Il crie le prénom écrit sur ton dossard. Mal.', defaut: 'tete', choix: [
    { id: 'relancer', nom: 'Relancer pour lui', detail: 'Finir le mur en trottinant', effet: { secondes: -12, fraicheur: -0.05, moral: 9, gens: true, ton: 'bien', texte: 'La cloche s’emballe. Toi aussi. Il a dit « Camembert », mais l’intention y était.' } },
    { id: 'tete', nom: 'Lever le pouce et garder ton souffle', effet: { moral: 5, gens: true, texte: 'Il agite plus fort. On ne sait pas depuis quand il est là.' } } ] },
  { id: 'blesse', sections: [2, 4], titre: 'Quelqu’un au bord du chemin', texte: 'Un coureur se tient la cheville, le visage gris. « Ça va, ça va. » Ça ne va pas.', defaut: 'signaler', honneur: { choix: 'rester', texte: 'Du temps donné, pas du temps perdu.' }, choix: [
    { id: 'rester', nom: 'Rester jusqu’à l’arrivée des secours', detail: '2 min 30', effet: { secondes: 150, moral: 17, froid: 6, ton: 'bien', texte: 'Vous parlez de tout sauf de sa cheville. En partant, il te donne son dernier carré de chocolat.', glucides: 10 } },
    { id: 'signaler', nom: 'Prévenir le prochain bénévole', detail: '20 secondes', effet: { secondes: 20, moral: 3, texte: 'La bénévole part déjà en courant. Elle va plus vite que toi.' } },
    { id: 'passer', nom: 'Le croire et continuer', effet: { moral: -11, texte: '« Ça va, ça va. » La phrase court avec toi un bon moment.' } } ] },
  { id: 'vent', sections: [3], fixe: 0.12, titre: 'La crête te gifle', texte: 'Le vent traverse le t-shirt. Tes doigts commencent à répondre en différé.', condition: x => x.meteo.pluie || x.meteo.temperature < 10 || x.meteo.vent > 42, defaut: 'foncer', choix: [
    { id: 'veste', nom: 'Sortir la veste', detail: '25 secondes', besoin: 'veste', effet: { secondes: 25, froid: -60, moral: 3, ton: 'bien', texte: 'Fermeture remontée. Le vent peut parler tout seul.' } },
    { id: 'abri', nom: 'Courir caché derrière un grand', detail: 'À son allure', effet: { secondes: 14, froid: 8, moral: 2, texte: 'Il fait deux mètres. Tu fais connaissance avec son dos.' } },
    { id: 'foncer', nom: 'Serrer les dents et courir', effet: { froid: 26, texte: 'Tu cours pour te réchauffer. Ça marche à moitié.' } } ] },
  { id: 'soif', sections: [3, 4], titre: 'Une flasque vide', texte: '« Excuse-moi, il te reste un peu d’eau ? » Une coureuse, les lèvres blanches. Le ravito est derrière vous.', condition: x => x.eau >= 150, defaut: 'refuser', choix: [
    { id: 'donner', nom: 'Partager ce qu’il te reste', detail: 'La moitié de ton eau', effet: { secondes: 9, eau: 0.5, moral: 9, ton: 'bien', texte: 'Elle boit comme on rit. « Je te revaudrai ça. » Vous n’échangez pas vos prénoms.' } },
    { id: 'refuser', nom: 'Dire que tu en as juste assez', effet: { moral: -6, texte: 'C’est vrai. C’est ça qui est pénible.' } } ] },
  { id: 'vue', sections: [3], titre: 'La mer de nuages', texte: 'D’un coup tout s’ouvre. Des sommets posés sur du coton, jusqu’en Italie. Personne ne regarde : tout le monde regarde ses pieds.', condition: x => !x.meteo.pluie, defaut: 'courir', choix: [
    { id: 'regarder', nom: 'T’arrêter dix secondes', detail: 'Vraiment', effet: { secondes: 11, moral: 11, fraicheur: 0.008, ton: 'bien', texte: 'Tu te rappelles pourquoi tu as pris un dossard. Dix secondes bien dépensées.' } },
    { id: 'courir', nom: 'Regarder tes pieds', effet: { moral: -1, texte: 'Très beaux cailloux.' } } ] },
  { id: 'caillou', sections: [4], titre: 'Un caillou dans la chaussure', texte: 'Minuscule. Pointu. Pile sous le talon.', defaut: 'garder', choix: [
    { id: 'enlever', nom: 'S’arrêter et l’enlever', detail: '22 secondes', effet: { secondes: 22, moral: 2, texte: 'Il faisait deux millimètres. Tu en aurais juré dix.' } },
    { id: 'garder', nom: 'Faire avec', effet: { ampoule: 34, moral: -4, casse: 0.05, ton: 'mal', texte: 'Vous finirez ensemble, lui et toi.' } } ] },
  { id: 'ananas', sections: [4], titre: 'Les ananas ne sifflotent plus', texte: 'Le dossard 118 descend en marchant, une main sur chaque cuisse. Il te voit arriver.', condition: x => x.decisions['ev:rival'] === 'laisser', defaut: 'doubler', choix: [
    { id: 'doubler', nom: 'Le doubler au ralenti', detail: 'Avec le bruit de tambour dans ta tête', effet: { secondes: -5, moral: 9, fraicheur: -0.02, ton: 'bien', texte: 'Ralenti. Zoom. Tambour. Une chaussette ananas sort du cadre, floue.' } },
    { id: 'encourager', nom: '« Allez, accroche-toi à moi »', detail: '15 secondes', effet: { secondes: 15, moral: 13, gens: true, ton: 'bien', texte: 'Il s’accroche. Il a même recommencé à siffloter, le traître.' } } ] },
  { id: 'ines', sections: [5], fixe: 0.2, titre: 'Un prénom crié trop fort', texte: 'C’est Inès, debout sur une barrière, avec une pancarte. L’orthographe de « courage » est discutable.', condition: x => x.coureur.proches >= 58, defaut: 'signe', choix: [
    { id: 'bras', nom: 'Aller la prendre dans tes bras', detail: '8 secondes', effet: { secondes: 8, moral: 22, fraicheur: 0.05, gens: true, ton: 'bien', texte: '« Tu pues », dit-elle. Tu repars avec d’autres jambes.' } },
    { id: 'signe', nom: 'Lui faire signe et accélérer', effet: { secondes: -6, moral: 11, fraicheur: -0.015, gens: true, ton: 'bien', texte: 'Elle court à côté de toi sur vingt mètres, pancarte au vent.' } } ] },
  { id: 'lacet', sections: [0], titre: 'Un lacet qui bat la mesure', texte: 'Gauche, droite, clac. Gauche, droite, clac. Tu avais pourtant fait un double nœud. Un double nœud de touriste.', defaut: 'refaire', choix: [
    { id: 'refaire', nom: 'S’arrêter et le refaire', detail: '14 secondes', effet: { secondes: 14, moral: 1, texte: 'Un genou à terre, on croit que tu demandes la montagne en mariage.' } },
    { id: 'laisser', nom: 'Courir avec', effet: { moral: -1, texte: 'Clac, clac, clac. Il tient. Tu n’as pas pensé à autre chose depuis deux kilomètres.' }, rate: { chance: 0.6, competence: 'technique', effet: { secondes: 24, moral: -9, casse: 0.07, ton: 'mal', texte: 'Tu marches dessus. Le sol arrive vite, la fanfare s’arrête par respect.' } } } ] },
  { id: 'fanfare', sections: [0], titre: 'La grosse caisse', texte: 'La fanfare du village joue un air trop rapide. Tout le peloton cale sa foulée dessus, sans s’en rendre compte.', defaut: 'rythme', choix: [
    { id: 'suivre', nom: 'Te laisser porter par le tempo', detail: 'Ça va coûter des jambes', effet: { secondes: -18, fraicheur: -0.05, moral: 7, texte: 'Le trombone t’a fait gagner quinze places. Le trombone ne monte pas au col.' } },
    { id: 'rythme', nom: 'Compter tes propres pas', effet: { moral: 1, texte: 'Un, deux, trois, quatre. Tu cours à contretemps de tout un village.' } } ] },
  { id: 'debutant', sections: [0, 1], titre: 'Dossard 239', texte: 'Un gars en short de foot souffle comme un phoque. « C’est encore loin, l’arrivée ? » Vous avez fait douze minutes.', defaut: 'sourire', choix: [
    { id: 'conseil', nom: 'Lui dire de marcher dans les côtes', detail: '10 secondes', effet: { secondes: 10, moral: 8, gens: true, ton: 'bien', texte: 'Il ralentit, soulagé d’avoir la permission. Au passage, tu écoutes ton propre conseil.', fraicheur: 0.012 } },
    { id: 'sourire', nom: '« On y est presque »', effet: { moral: 2, texte: 'Il accélère. Tu portes désormais une responsabilité.' } } ] },
  { id: 'chien', sections: [1, 5], titre: 'Un chien sans dossard', texte: 'Un border collie a rejoint la course. Il court à côté de toi, frais, impeccable, un peu déçu par ton allure.', defaut: 'ignorer', choix: [
    { id: 'suivre', nom: 'Prendre son rythme', detail: 'Il a quatre pattes', effet: { secondes: -15, fraicheur: -0.06, moral: 10, texte: 'Tu tiens quatre cents mètres. Il se retourne deux fois pour vérifier que tu vas bien.' } },
    { id: 'rendre', nom: 'Le ramener à son maître', detail: '20 secondes', effet: { secondes: 20, moral: 9, gens: true, texte: 'Il s’appelle Bernard. Bernard est désolé. Son maître aussi.' } },
    { id: 'ignorer', nom: 'Le laisser trotter à côté', effet: { moral: 4, texte: 'Il bifurque vers un troupeau. Lui aussi avait un objectif.' } } ] },
  { id: 'arbre', sections: [1, 4], titre: 'Un mélèze en travers', texte: 'Un tronc barre le sentier, à hauteur de hanche. Trop haut pour l’enjamber dignement, trop bas pour l’ignorer.', defaut: 'contourner', choix: [
    { id: 'sauter', nom: 'Le passer d’un appui', effet: { secondes: 1, moral: 6, texte: 'Une main, un appui, une réception parfaite. Tu regardes autour de toi. Personne. Évidemment.' }, rate: { chance: 0.5, competence: 'technique', effet: { secondes: 18, casse: 0.08, moral: -7, ton: 'mal', texte: 'Le tibia a touché le tronc. Le tronc n’a rien.' } } },
    { id: 'dessous', nom: 'Ramper dessous', effet: { secondes: 9, fraicheur: -0.008, moral: 2, texte: 'De la résine sur le dos et une dignité à reconstruire.' } },
    { id: 'contourner', nom: 'Faire le tour par le talus', detail: '15 secondes', effet: { secondes: 15, texte: 'Une file se forme derrière toi. Tu ouvres la route, comme un explorateur prudent.' } } ] },
  { id: 'batonscoup', sections: [1, 2], titre: 'Des bâtons dans les tibias', texte: 'Le coureur de devant plante ses bâtons loin derrière lui. Très loin. Dans tes tibias, en fait.', defaut: 'dire', choix: [
    { id: 'dire', nom: 'Le lui dire gentiment', effet: { secondes: 4, moral: 3, gens: true, texte: '« Oh, pardon ! » Il se retourne pour s’excuser, et ses bâtons avec lui.' } },
    { id: 'doubler', nom: 'Le doubler dans le raide', detail: 'Ça va coûter des jambes', effet: { secondes: -10, fraicheur: -0.045, moral: 4, texte: 'Devant, plus de bâtons. Derrière, un petit « tic, tic, tic » menaçant.' } },
    { id: 'distance', nom: 'Laisser trois mètres', effet: { secondes: 9, moral: -2, texte: 'Trois personnes se glissent dans tes trois mètres.' } } ] },
  { id: 'isard', sections: [2, 3], titre: 'Un chamois, immobile', texte: 'À vingt mètres, sur un rocher de la taille d’une chaise. Il mâche. Il te regarde monter comme on regarde un film lent.', defaut: 'monter', choix: [
    { id: 'imiter', nom: 'Faire comme lui : petits pas, dos droit', effet: { secondes: 5, fraicheur: 0.022, moral: 6, ton: 'bien', texte: 'Petits pas, dos droit. Ça marche. Il hoche la tête, ou bien il mâche.' } },
    { id: 'monter', nom: 'Continuer sans le quitter des yeux', effet: { moral: 5, texte: 'Trois bonds, il est au sommet. Il t’a montré le temps de passage.' } } ] },
  { id: 'photographe', sections: [2, 3], titre: 'Le photographe de la course', texte: 'Il est couché dans l’herbe, juste après le passage le plus raide. Il y a toujours un photographe juste après le passage le plus raide.', defaut: 'marcher', choix: [
    { id: 'courir', nom: 'Courir pour la photo', detail: 'Ça va coûter des jambes', effet: { secondes: -7, fraicheur: -0.035, moral: 8, texte: 'Dix mètres de foulée de rêve. Puis tu t’accroches à tes genoux, hors cadre.' } },
    { id: 'marcher', nom: 'Marcher et assumer', effet: { moral: 2, texte: 'Sur la photo, tu auras l’air de chercher tes clés. Mais tu auras l’air vrai.' } } ] },
  { id: 'genoupierre', sections: [2], titre: 'Pierre !', texte: 'Quelqu’un crie au-dessus. Un caillou de la taille d’un melon dévale en rebondissant.', defaut: 'abri', choix: [
    { id: 'abri', nom: 'Te plaquer contre le rocher', detail: '10 secondes', effet: { secondes: 10, moral: 1, texte: 'Il passe en sifflant. Tu cries « Pierre ! » à ton tour. Un certain Pierre répond.' } },
    { id: 'courir', nom: 'Traverser vite', effet: { secondes: -4, fraicheur: -0.02, moral: 3, texte: 'Passé. Ton cœur, lui, arrive une minute plus tard.' }, rate: { chance: 0.35, competence: 'technique', effet: { secondes: 30, casse: 0.12, moral: -10, ton: 'mal', texte: 'Il t’a frôlé la cuisse. Rien de cassé, mais elle s’en souviendra dans la descente.' } } } ] },
  { id: 'brume', sections: [3], titre: 'Le nuage s’assoit sur la crête', texte: 'En trente secondes, plus rien. Tu vois tes pieds, une balise, et peut-être la suivante.', condition: x => x.meteo.pluie || x.meteo.temperature < 12, defaut: 'prudent', choix: [
    { id: 'foncer', nom: 'Garder l’allure', effet: { secondes: -5, moral: 4, texte: 'Tu cours dans du lait. Les balises arrivent une par une, comme des amies.' }, rate: { chance: 0.42, competence: 'orientation', effet: { secondes: 80, moral: -11, froid: 8, ton: 'mal', texte: 'Plus de balises depuis un moment. Demi-tour, à tâtons, en parlant tout haut.' } } },
    { id: 'attendre', nom: 'Attendre un autre coureur', detail: '20 secondes', effet: { secondes: 20, moral: 7, froid: 5, gens: true, texte: 'À deux, le brouillard fait moins de bruit.' } },
    { id: 'prudent', nom: 'Ralentir d’une balise à l’autre', effet: { secondes: 16, texte: 'Une balise. Une autre. C’est lent, et c’est juste.' } } ] },
  { id: 'veste2', sections: [3], titre: 'Une coureuse grelotte', texte: 'Elle est assise contre un cairn, bras nus, et répète qu’elle a « juste un peu frais ». Ses lèvres sont bleues.', condition: x => x.meteo.temperature < 12 || x.meteo.vent > 45, defaut: 'prevenir', honneur: { choix: 'preter', texte: 'Du temps donné, pas du temps perdu.' }, choix: [
    { id: 'preter', nom: 'Lui laisser ta veste', besoin: 'veste', detail: '30 secondes, et tu auras froid', effet: { secondes: 30, froid: 14, moral: 16, ton: 'bien', texte: 'Elle te la rendra à l’arrivée, lavée, avec un mot plié dans la poche.' } },
    { id: 'lever', nom: 'La relever et courir avec elle', detail: '50 secondes', effet: { secondes: 50, moral: 12, gens: true, texte: 'Au bout de cinq cents mètres elle recommence à se plaindre du parcours. Elle est sauvée.' } },
    { id: 'prevenir', nom: 'Prévenir le poste de secours', detail: '15 secondes', effet: { secondes: 15, moral: 3, texte: 'Le secouriste part avec une couverture et un thermos. Tu regardes surtout le thermos.' } } ] },
  { id: 'vaches', sections: [3, 5], titre: 'Le troupeau a priorité', texte: 'Quarante vaches traversent. La dernière s’arrête au milieu du chemin et te regarde avec beaucoup de calme.', defaut: 'attendre', choix: [
    { id: 'attendre', nom: 'Attendre qu’elle ait fini de réfléchir', detail: '22 secondes', effet: { secondes: 22, moral: 3, fraicheur: 0.012, texte: 'Elle a réfléchi. Elle est partie de l’autre côté.' } },
    { id: 'contourner', nom: 'Passer large, dans l’herbe haute', effet: { secondes: 11, ampoule: 9, texte: 'De l’herbe, de la boue, et autre chose que de la boue.' } },
    { id: 'parler', nom: 'Lui demander poliment', effet: { secondes: 5, moral: 7, texte: '« Pardon madame. » Elle s’écarte. Tu ne raconteras ça à personne.' }, rate: { chance: 0.5, effet: { secondes: 30, moral: 2, texte: 'Elle s’assoit.' } } } ] },
  { id: 'crampe', sections: [4], titre: 'Le mollet clignote', texte: 'Un petit coup sec, à droite. Puis un autre. La crampe n’est pas là. Elle visite.', condition: x => x.reserve < 0.55, defaut: 'raccourcir', choix: [
    { id: 'etirer', nom: 'S’arrêter et étirer', detail: '25 secondes', effet: { secondes: 25, fraicheur: 0.015, casse: -0.05, moral: 2, texte: 'Le mollet râle, puis se tait. Vous avez un accord.' } },
    { id: 'raccourcir', nom: 'Raccourcir la foulée', detail: 'Un peu moins vite', effet: { secondes: 14, texte: 'Petits pas, talons bas. Tu descends comme on ferme une porte la nuit.' } },
    { id: 'pousser', nom: 'Faire comme si de rien n’était', effet: { secondes: -4, texte: 'Elle est repartie visiter quelqu’un d’autre.' }, rate: { chance: 0.5, competence: 'mental', effet: { secondes: 48, casse: 0.1, moral: -10, ton: 'mal', texte: 'Elle emménage. Tu te tiens à un arbre en expliquant ta vie à l’écorce.' } } } ] },
  { id: 'train', sections: [4], titre: 'Le petit train', texte: 'Cinq coureurs descendent à la queue leu leu, foulées calées, sans un mot. Il reste une place dans le dernier wagon.', defaut: 'seul', choix: [
    { id: 'monter', nom: 'Prendre le wagon', detail: 'À leur allure, qui est rapide', effet: { secondes: -16, fraicheur: -0.03, moral: 9, gens: true, texte: 'Tu ne regardes que les talons de devant. Les racines passent toutes seules.' }, rate: { chance: 0.32, competence: 'technique', effet: { secondes: 20, casse: 0.12, moral: -8, ton: 'mal', texte: 'Les talons de devant ont sauté une racine. Pas toi. Le train ne s’arrête pas en gare.' } } },
    { id: 'seul', nom: 'Descendre à ta main', effet: { moral: -1, texte: 'Leurs pas s’éloignent. La forêt revient.' } } ] },
  { id: 'verre', sections: [5], titre: 'Le ravito pirate', texte: 'Une mamie a installé une table de camping devant sa clôture : sirop, tarte aux myrtilles, parasol. Rien de tout ça n’est prévu au règlement.', defaut: 'merci', choix: [
    { id: 'tarte', nom: 'Prendre une part de tarte', detail: '18 secondes', effet: { secondes: 18, moral: 14, glucides: 18, gens: true, ton: 'bien', texte: 'Tu finis la course avec les dents bleues. Aucun regret, dans aucune langue.' } },
    { id: 'merci', nom: 'Remercier sans t’arrêter', effet: { moral: 4, gens: true, texte: '« Au retour, alors ! » C’est une boucle. Tu n’oses pas le lui dire.' } } ] },
  { id: 'micro', sections: [5], titre: 'Le speaker parle de toi', texte: 'Le vent porte le micro. Il annonce ton dossard, ton prénom, et ton club. Tu n’as pas de club.', defaut: 'calme', choix: [
    { id: 'relancer', nom: 'Relancer, il t’attend', detail: 'Ça va coûter des jambes', effet: { secondes: -14, fraicheur: -0.05, moral: 8, texte: 'Il reste presque un kilomètre. Le speaker a déjà changé de sujet.' } },
    { id: 'calme', nom: 'Rester dans ta foulée', effet: { moral: 5, texte: 'Tu souris bêtement. Un club, quelle idée.' } } ] },
  { id: 'sprint', groupe: 'final', sections: [5], fixe: 0.72, titre: 'Dernière ligne droite', texte: 'L’arche est là. Devant toi, un dossard qui faiblit.', defaut: 'tenir', choix: [
    { id: 'tout', nom: 'Tout lâcher', detail: 'S’il reste quelque chose', effet: { secondes: -14, fraicheur: -0.05, moral: 6, ton: 'bien', texte: 'Ralenti, zoom, bruit de tambour : dossard doublé. Il ne t’a pas vu arriver.' }, rate: { chance: 0.5, competence: 'mental', effet: { secondes: 9, moral: -4, texte: 'Tu appuies. Rien ne vient. L’arche a la politesse de t’attendre.' } } },
    { id: 'tenir', nom: 'Tenir l’allure et profiter', effet: { moral: 5, texte: 'Tu lèves la tête. Il y a du monde. C’est pour toi aussi.' } } ] },
  { id: 'duel', groupe: 'final', sections: [5], fixe: 0.72, titre: 'Une ombre à côté de la tienne', texte: 'Quelqu’un revient. Tu entends son souffle, puis tu vois son ombre dépasser la tienne. L’arche est en vue.', defaut: 'main', choix: [
    { id: 'attaquer', nom: 'Attaquer le premier', detail: 'S’il reste quelque chose', effet: { secondes: -15, fraicheur: -0.05, moral: 7, ton: 'bien', texte: 'Ralenti, zoom, tambour. L’ombre recule, recule, disparaît.' }, rate: { chance: 0.5, competence: 'mental', effet: { secondes: 7, moral: -4, texte: 'Parti trop tôt. L’ombre repasse, avec le bruit de tambour qui était prévu pour toi.' } } },
    { id: 'coller', nom: 'Rester dans sa foulée, sprinter à la fin', effet: { secondes: -9, fraicheur: -0.03, moral: 6, texte: 'Vingt mètres de l’arche, tu déboîtes. Une demi-chaussure d’avance.' }, rate: { chance: 0.35, competence: 'mental', effet: { secondes: -4, moral: 2, texte: 'Une demi-chaussure de retard. Vous vous tombez dans les bras quand même.' } } },
    { id: 'main', nom: 'Lui tendre la main', effet: { secondes: 3, moral: 14, gens: true, ton: 'bien', texte: 'Vous passez l’arche ensemble. Le speaker se trompe dans les deux prénoms.' } } ] },
  { id: 'chrono', groupe: 'final', sections: [5], fixe: 0.72, titre: 'L’horloge de l’arche', texte: 'Des chiffres rouges, énormes, qui avancent plus vite que toi. Tu fais le calcul. Tu refais le calcul.', defaut: 'regulier', choix: [
    { id: 'fixer', nom: 'Fixer les chiffres et tout donner', detail: 'S’il reste quelque chose', effet: { secondes: -16, fraicheur: -0.05, moral: 5, ton: 'bien', texte: 'Tu passes l’arche en regardant une horloge. Il y aura une photo de ça.' }, rate: { chance: 0.5, competence: 'mental', effet: { secondes: 10, moral: -5, texte: 'Les jambes font grève à cent mètres. Les chiffres, eux, sont en pleine forme.' } } },
    { id: 'regulier', nom: 'Oublier l’horloge, finir propre', effet: { secondes: -3, moral: 5, texte: 'Dos droit, bras souples. Tu passes la ligne comme si tu n’avais rien fait.' } } ] },
];
export const EVENEMENTS: Record<string, EvenementCourse> = Object.fromEntries([...L.map(e => ({ ...e, ailleurs: PARTOUT[e.id] })), ...AILLEURS].map(e => [e.id, e]));
/** Sections d'une course où cette rencontre peut avoir lieu. */
export const sectionsDe = (e: EvenementCourse, course: string): number[] => (course === 'melezes' ? e.sections : e.ailleurs?.[course] ?? []);
export const REMEDES: { id: string; nom: string; detail: string }[] = [
  { id: 'ralentir', nom: 'Lever le pied deux minutes', detail: 'Laisser redescendre le souffle' },
  { id: 'manger', nom: 'Avaler quelque chose', detail: 'Prend dans ton sac' },
  { id: 'parler', nom: 'Parler à quelqu’un', detail: 'Rattraper un dossard et faire un bout ensemble' },
  { id: 'decouper', nom: 'Découper : juste le prochain virage', detail: 'Ne plus penser à l’arrivée' },
  { id: 'soin', nom: 'S’occuper de toi', detail: '15 s : boire, se couvrir ou se rafraîchir' },
  { id: 'ignorer', nom: 'Serrer les dents', detail: 'Ça passera. Peut-être.' },
];
/** Efficacité de chaque remède selon la vraie cause du creux (0 à 1). */
export const EFFICACITE: Record<Cause, Record<string, number>> = {
  depart: { ralentir: 1, manger: 0.1, parler: 0.35, decouper: 0.2, soin: 0.3, ignorer: 0 },
  energie: { ralentir: 0.3, manger: 1, parler: 0.2, decouper: 0.1, soin: 0.35, ignorer: 0 },
  froid: { ralentir: 0, manger: 0.4, parler: 0.3, decouper: 0.1, soin: 1, ignorer: 0.1 },
  chaleur: { ralentir: 0.7, manger: 0, parler: 0.2, decouper: 0.1, soin: 1, ignorer: 0 },
  solitude: { ralentir: 0.1, manger: 0.2, parler: 1, decouper: 0.25, soin: 0.2, ignorer: 0.1 },
  montee: { ralentir: 0.4, manger: 0.15, parler: 0.45, decouper: 1, soin: 0.2, ignorer: 0.2 },
  ventre: { ralentir: 0.9, manger: -0.6, parler: 0.3, decouper: 0.2, soin: 0.55, ignorer: 0 },
};
/** Signes : le premier est clair, les suivants sont ambigus. */
export const SIGNES: Record<Cause, string[]> = {
  depart: ['Tu souffles comme une locomotive depuis le village. Le cœur tape jusque dans les oreilles.', 'Les jambes sont lourdes, alors que la course vient presque de commencer. Pourquoi tu fais ça, déjà ?'],
  energie: ['Un creux dans le ventre, les mains qui tremblent un peu. Tu lis « bananes » sur un panneau qui dit « balises ».', 'Tout t’agace. La pente, le ciel, ce dossard qui claque. La foulée devient vague.'],
  froid: ['Tes doigts ne sentent plus la bretelle du sac. Les épaules remontent toutes seules.', 'Tu te recroquevilles sans t’en rendre compte. Le chemin paraît gris.'],
  chaleur: ['La sueur pique les yeux, la bouche est en carton. Chaque plaque d’ombre est une négociation.', 'La tête bourdonne. Tu ralentis sans l’avoir décidé.'],
  solitude: ['Plus un bruit de pas, plus une voix depuis un moment. Tu te retournes : personne.', 'Une petite voix demande qui, au juste, remarquerait que tu t’arrêtes.'],
  montee: ['Tu lèves les yeux. Ça monte encore. Tu les baisses. Ça monte quand même.', 'Le sommet recule à mesure que tu avances. Qui a dessiné ce parcours ?'],
  ventre: ['L’estomac fait des vagues. La simple idée du sucré te ferme la gorge.', 'Tu n’es pas bien. Une sueur froide, la bouche pâteuse, plus envie de rien.'],
};
export const NOM_CAUSE: Record<Cause, string> = { depart: 'un départ trop rapide', energie: 'un manque de glucides', froid: 'le froid', chaleur: 'la chaleur', solitude: 'la solitude', montee: 'une montée qui n’en finit pas', ventre: 'un ventre surchargé' };

/** Le ravito change de visage à chaque passage. */
export const AMBIANCES_RAVITO = [
  'Une bénévole tend un gobelet. Derrière elle, un banc au soleil et un saladier de quartiers d’orange. Le banc est dangereux.',
  'Un haut-parleur crache un tube des années 80. Le bénévole au Coca connaît toutes les paroles, et les vit. Il y a aussi un banc. Il a l’air moelleux.',
  'Trois ados servent la soupe avec un sérieux de chirurgien. « Vous êtes le premier ! » Vous êtes le premier depuis deux minutes. Un banc attend.',
  'Le berger a sorti son fromage et son avis sur le trail. Le fromage est excellent. Son banc aussi, dit-il, et il n’en part jamais.',
  'Une petite fille tamponne les dossards avec un tampon en forme de marmotte. Personne ne le lui a demandé. Le banc est déjà pris à moitié.',
];
