import type { Cause } from '../simulation/types';
export interface Effet { secondes?: number; moral?: number; fraicheur?: number; ampoule?: number; froid?: number; gens?: boolean; texte: string; ton?: 'bien' | 'mal' | 'info' }
export interface EvenementCourse {
  id: string; section: number; position: number; titre: string; texte: string;
  condition?: 'mauvais-temps' | 'non-repere';
  choix: { id: string; nom: string; detail?: string; besoin?: string; effet: Effet; rate?: { chance: number; competence?: 'orientation' | 'mental'; effet: Effet } }[];
  defaut: string;
}
export const EVENEMENTS: Record<string, EvenementCourse> = {
  enfants: { id: 'enfants', section: 0, position: 0.55, titre: 'Une rangée de petites mains', texte: 'Six enfants tendent la main au bord de la route. Le plus petit a un gant de ski, on ne sait pas pourquoi.', defaut: 'passer', choix: [
    { id: 'taper', nom: 'Taper toutes les mains', detail: 'Quelques secondes', effet: { secondes: 5, moral: 9, gens: true, ton: 'bien', texte: 'Six mains, dont un gant. Tu souris encore cent mètres plus loin.' } },
    { id: 'passer', nom: 'Garder ta ligne', effet: { moral: -1, texte: 'Le gant de ski reste en l’air. Tu y repenseras.' } } ] },
  rival: { id: 'rival', section: 1, position: 0.45, titre: 'Dossard 118', texte: 'Un coureur en chaussettes ananas te double en sifflotant. Dans une côte.', defaut: 'laisser', choix: [
    { id: 'suivre', nom: 'Prendre sa foulée', detail: 'Ça va coûter des jambes', effet: { secondes: -14, fraicheur: -0.09, moral: 5, texte: 'Tu colles aux ananas. Tu ne sifflotes pas, toi.' } },
    { id: 'laisser', nom: 'Le laisser filer', detail: 'La course est longue', effet: { moral: -4, texte: 'Les ananas s’éloignent. On verra bien là-haut.' } } ] },
  balise: { id: 'balise', section: 2, position: 0.25, condition: 'non-repere', titre: 'Deux sentiers, une balise', texte: 'La rubalise pend entre deux chemins. Trois coureurs filent à gauche sans hésiter.', defaut: 'verifier', choix: [
    { id: 'suivre', nom: 'Suivre les trois', detail: 'Ils ont l’air sûrs d’eux', effet: { texte: 'Ils avaient raison. Ou de la chance.' }, rate: { chance: 0.45, competence: 'orientation', effet: { secondes: 95, moral: -12, ton: 'mal', texte: 'Cul-de-sac. Une vache vous regarde remonter tous les quatre.' } } },
    { id: 'verifier', nom: 'S’arrêter et chercher la suivante', detail: '12 secondes', effet: { secondes: 12, moral: 1, texte: 'Balise à droite. Tu siffles les trois autres, qui font demi-tour.' } } ] },
  vent: { id: 'vent', section: 3, position: 0.08, condition: 'mauvais-temps', titre: 'La crête te gifle', texte: 'Le vent traverse le t-shirt. Tes doigts commencent à répondre en différé.', defaut: 'foncer', choix: [
    { id: 'veste', nom: 'Sortir la veste', detail: '25 secondes', besoin: 'veste', effet: { secondes: 25, froid: -60, moral: 3, ton: 'bien', texte: 'Fermeture remontée. Le vent peut parler tout seul.' } },
    { id: 'foncer', nom: 'Serrer les dents et courir', effet: { froid: 22, texte: 'Tu cours pour te réchauffer. Ça marche à moitié.' } } ] },
  caillou: { id: 'caillou', section: 4, position: 0.2, titre: 'Un caillou dans la chaussure', texte: 'Minuscule. Pointu. Pile sous le talon.', defaut: 'garder', choix: [
    { id: 'enlever', nom: 'S’arrêter et l’enlever', detail: '22 secondes', effet: { secondes: 22, moral: 2, texte: 'Il faisait deux millimètres. Tu en aurais juré dix.' } },
    { id: 'garder', nom: 'Faire avec', effet: { ampoule: 26, moral: -4, ton: 'mal', texte: 'Vous finirez ensemble, lui et toi.' } } ] },
  sprint: { id: 'sprint', section: 5, position: 0.72, titre: 'Dernière ligne droite', texte: 'L’arche est là. Devant toi, un dossard qui faiblit.', defaut: 'tenir', choix: [
    { id: 'tout', nom: 'Tout lâcher', detail: 'S’il reste quelque chose', effet: { secondes: -11, fraicheur: -0.05, moral: 6, ton: 'bien', texte: 'Ralenti, zoom, bruit de tambour : dossard doublé. Il ne t’a pas vu arriver.' }, rate: { chance: 0.6, competence: 'mental', effet: { secondes: 4, moral: -4, texte: 'Tu appuies. Rien ne vient. L’arche a la politesse de t’attendre.' } } },
    { id: 'tenir', nom: 'Tenir l’allure et profiter', effet: { moral: 5, texte: 'Tu lèves la tête. Il y a du monde. C’est pour toi aussi.' } } ] },
};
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
  depart: { ralentir: 1, manger: 0.1, parler: 0.35, decouper: 0.45, soin: 0.3, ignorer: 0 },
  energie: { ralentir: 0.3, manger: 1, parler: 0.2, decouper: 0.2, soin: 0.35, ignorer: 0 },
  froid: { ralentir: 0, manger: 0.4, parler: 0.3, decouper: 0.2, soin: 1, ignorer: 0.1 },
  chaleur: { ralentir: 0.7, manger: 0, parler: 0.2, decouper: 0.2, soin: 1, ignorer: 0 },
  solitude: { ralentir: 0.1, manger: 0.2, parler: 1, decouper: 0.45, soin: 0.2, ignorer: 0.1 },
  montee: { ralentir: 0.4, manger: 0.15, parler: 0.45, decouper: 1, soin: 0.2, ignorer: 0.2 },
  ventre: { ralentir: 0.9, manger: -0.6, parler: 0.3, decouper: 0.2, soin: 0.55, ignorer: 0 },
};
/** Signes : le premier est clair, les suivants sont ambigus. */
export const SIGNES: Record<Cause, string[]> = {
  depart: ['Tu souffles comme une locomotive depuis le village. Le cœur tape jusque dans les oreilles.', 'Les jambes sont lourdes, alors que la course vient presque de commencer. Pourquoi tu fais ça, déjà ?'],
  energie: ['Un creux dans le ventre, les mains qui tremblent un peu. Tu lis « bananes » sur un panneau qui dit « balises ».', 'Tout t’agace. La pente, le ciel, ce dossard qui claque. La foulée devient vague.'],
  froid: ['Tes doigts ne sentent plus la bretelle du sac. Les épaules remontent toutes seules.', 'Tu te recroquevilles sans t’en rendre compte. Le chemin paraît gris.'],
  chaleur: ['La sueur pique les yeux, la bouche est en carton. Chaque plaque d’ombre est une négociation.', 'La tête bourdonne. Tu ralentis sans l’avoir décidé.'],
  solitude: ['Plus un bruit de pas, plus une voix depuis un moment. Tu te retournes : personne.', 'Une petite voix demande qui, au juste, remarquerait que tu t’arrêtes.'],
  montee: ['Tu lèves les yeux. Ça monte encore. Tu les baisses. Ça monte quand même.', 'Le sommet recule à mesure que tu avances. Qui a dessiné ce parcours ?'],
  ventre: ['L’estomac fait des vagues. La simple idée du sucré te ferme la gorge.', 'Tu n’es pas bien. Une sueur froide, la bouche pâteuse, plus envie de rien.'],
};
export const NOM_CAUSE: Record<Cause, string> = { depart: 'un départ trop rapide', energie: 'un manque de glucides', froid: 'le froid', chaleur: 'la chaleur', solitude: 'la solitude', montee: 'une montée qui n’en finit pas', ventre: 'un ventre surchargé' };
