export type Comp =
  | 'endurance' | 'vitesse' | 'montee' | 'descente' | 'technique' | 'renfo' | 'digestion'
  | 'allure' | 'mental' | 'climat' | 'orientation' | 'nuit' | 'recuperation';
export type Competences = Record<Comp, number>;
export type Cause = 'depart' | 'energie' | 'froid' | 'chaleur' | 'solitude' | 'montee' | 'ventre';
export type TemperamentId = 'fonceur' | 'solitaire' | 'solaire' | 'cogiteur';

export interface Temperament {
  id: TemperamentId; nom: string; force: string; faille: string; /** En trois mots, pour l'écran de départ. */ court: [string, string];
  /** Multiplie la vitesse à laquelle chaque cause use le moral (1 = neutre). */
  stress: Partial<Record<Cause, number>>;
  /** Multiplie le bien que font les gens croisés. */
  gens: number;
  /** Écart d'effort au départ, en part de VMA : positif = part trop vite. */
  emballement: number;
  /** Chance de lire un signe clair pendant un creux. */
  lucidite: number;
}

export interface Chaussure { id: string; nom: string; prix: number; accroche: number; amorti: number; confort: number; poids: number; vie: number; note: string }
export interface Objet { id: string; nom: string; /** À quoi ça sert, en quatre mots. */ utile: string; prix: number; poids: number; places: number; note: string }
export interface Aliment { id: string; nom: string; prix: number; glucides: number; risque: number; poids: number; note: string }

export interface Section {
  nom: string; paysage: 'village' | 'foret' | 'alpage' | 'crete' | 'pierrier'; longueur: number; denivele: number;
  technicite: number; solitude: number; exposition: number; texte: string;
  ravito?: { nom: string };
}
export interface Course {
  id: string; nom: string; massif: string; resume: string;
  sections: Section[]; altitudeDepart: number;
  /** Temps à battre pour valider la course et débloquer la suite (secondes). */
  qualification: number; barriere: number;
  objectifs: { id: string; nom: string; secondes?: number; place?: number }[];
  exigences: Partial<Competences>;
  peloton: { taille: number; median: number; dispersion: number };
  climat: { tMin: number; tMax: number; pluie: number };
  inscription: number;
  /** Vrai si des rencontres sont écrites pour les sections de ce parcours. */
  rencontres?: boolean;
}
export interface Meteo { temperature: number; pluie: boolean; vent: number }

export interface Coureur {
  prenom: string; tenue: string; peau: string; coiffure: string; temperament: TemperamentId;
  /** Silhouette et tenue. Absent des anciennes sauvegardes : homme. Sans effet sur la performance. */ femme?: boolean; /** Couleur des cheveux. */ cheveux?: string; /** Forme du visage, au choix à la création. */ visage?: string; barbe?: boolean;
  comp: Competences;
  /** Charge chronique (forme) et aiguë (fatigue), en points de charge par jour. */
  forme: number; fatigue: number; casse: number;
  moral: number; sommeil: number; proches: number; travail: number; argent: number;
  blessure: { nom: string; jours: number } | null;
  chaussures: Record<string, number>; // modèle -> km parcourus
  objets: string[]; testes: string[]; reperages: number; masse: number;
}
/** Ce qui reste sur le coureur en pleine course. */
export interface EtatPorte { eau: number; aliments: Record<string, number>; sansVeste?: boolean }
export interface Sac { chaussures: string; objets: string[]; eau: number; aliments: Record<string, number> }

/** Décisions du joueur, par clé. Ex. « effort:2 » -> « dur ». */
export type Decisions = Record<string, string>;
export interface EntreeCourse {
  coureur: Coureur; course: Course; meteo: Meteo; sac: Sac; dejeuner: string; graine: number;
  /** Rencontres des courses précédentes : elles laissent la place aux nouvelles. */
  dejaVus?: string[];
}
export interface Option { id: string; nom: string; detail?: string }
/** Une décision prise, avec ce qui était proposé : c'est ce que relit le bilan. */
export interface Trace { cle: string; genre: Demande['genre']; titre: string; options: Option[]; choix: string }
export interface Demande { cle: string; genre: 'section' | 'ravito' | 'evenement' | 'creux'; titre: string; texte: string; options: Option[]; index: number }
export interface Message { km: number; t: number; texte: string; ton: 'info' | 'bien' | 'mal' | 'voix' }
