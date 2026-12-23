import type { Ambiance } from './ciel';
import type { Espece } from './betes';

type V = [number, number, number];
/** Tout ce qui change d'un pays à l'autre. Le reste du moteur n'en sait rien : il lit ces valeurs. */
export interface Decor {
  graine: number;
  /** Photos du sol propres à ce pays, dans `3d/<dossier>/`. Celles qui manquent viennent du fonds commun. */ dossier?: string; photos: string[];
  /** Teintes du sol : pré sec et pré vert, sous-bois, sentier, roche, lointain. `gris` : part de couleur gardée. */
  pre: [V, V]; bois: [V, V]; sentier: V; roche: V; loin: V; garde: number;
  /** Fond de vallée ou mer. `mer` : profondeur sous le point le plus bas ; `large` : secteur ouvert sur la mer (endroit du parcours et demi-ouverture, en radians), ou toute l'île. */
  mer?: { sous: number; /** Part du parcours tournée vers le large. */ vers?: number; ouvert?: number; ile?: boolean; peu: string; fond: string };
  /** Montagnes au loin. `haut` : part de leur hauteur. `neige` : altitude où elle commence. */
  monts: { haut: number; roche: [V, V]; pre: V; bois: V; neige: number }; volcan?: { x: number; z: number; r: number; h: number };
  /** Arbres : silhouette, couleurs (teinte, saturation, lumière : deux familles), part de la première, densité, neige posée dessus. */
  arbre: 'conifere' | 'pin' | 'palmier'; /** Part des maisons bardées de bois. */ bardage: number; dore: [number, number, number, number]; vert: [number, number, number, number]; familles: number; taille: number; dense: number; neige: number; tronc: string;
  /** Herbe : sèche et verte, sous-bois, hauteur, densité, fleurs. */ herbe: { a: V; b: V; ombre: V; haut: number; dense: number; fleurs: number }; fougere: number; /** Buissons au bord du sentier. */ buissons: number; rocher: V; roches: number;
  pierre: string; poussiere: string; toit: string; crepi: string[];
  ambiances: { beau: Partial<Ambiance>; frais: Partial<Ambiance>; mauvais: Partial<Ambiance> }; flocons?: boolean;
  betes: Espece[]; /** Animaux au loin, en liberté : espèce, nombre, milieu. */ libres: [Espece, number, 'pre' | 'crete'][];
}
export const DECORS_PAYS: Record<string, Decor> = {
  melezes: {
    graine: 11, photos: [], pre: [[0.44, 0.7, 0.21], [0.74, 0.83, 0.3]], bois: [[0.66, 0.5, 0.33], [0.52, 0.6, 0.28]], sentier: [1.18, 1.05, 0.88], roche: [1.08, 1.04, 0.98], loin: [0.075, 0.105, 0.045], garde: 0.9,
    monts: { haut: 1, roche: [[0.15, 0.15, 0.17], [0.46, 0.43, 0.4]], pre: [0.17, 0.21, 0.07], bois: [0.04, 0.07, 0.035], neige: 720 },
    arbre: 'conifere', bardage: 0.5, dore: [0.095, 0.135, 0.72, 0.235], vert: [0.22, 0.31, 0.34, 0.155], familles: 0.12, taille: 1, dense: 1, neige: 0, tronc: '#b9a48e',
    herbe: { a: [0.58, 0.86, 0.27], b: [1.1, 1.02, 0.42], ombre: [0.58, 0.6, 0.52], haut: 1, dense: 1, fleurs: 1 }, fougere: 1, buissons: 0.12, rocher: [1, 1, 1], roches: 1,
    pierre: '#8d8880', poussiere: '#9e8560', toit: '#d8d8dc', crepi: ['#fff6e2', '#f6e0bd', '#f1d3b4', '#ffffff', '#ead9c4'], ambiances: { beau: {}, frais: {}, mauvais: {} },
    betes: ['vache', 'chien', 'chamois'], libres: [['vache', 14, 'pre'], ['chamois', 5, 'crete'], ['aigle', 6, 'crete']],
  },
  calanques: {
    graine: 23, dossier: 'calanques', photos: ['sol_sentier', 'sol_pre', 'sol_foret', 'sol_roche'], pre: [[0.86, 0.84, 0.5], [1.18, 1.02, 0.62]], bois: [[1.0, 0.8, 0.58], [0.9, 0.8, 0.5]], sentier: [1.12, 1.06, 0.95], roche: [1.62, 1.56, 1.44], loin: [0.23, 0.235, 0.14], garde: 0.8,
    mer: { sous: 5, vers: 0.42, ouvert: 1.5, peu: '#35c0b4', fond: '#0d4f86' }, monts: { haut: 0.34, roche: [[0.52, 0.49, 0.43], [0.86, 0.82, 0.74]], pre: [0.27, 0.27, 0.13], bois: [0.075, 0.105, 0.045], neige: 1e5 },
    arbre: 'pin', bardage: 0, dore: [0.2, 0.25, 0.42, 0.21], vert: [0.23, 0.3, 0.38, 0.16], familles: 0, taille: 0.85, dense: 0.8, neige: 0, tronc: '#c49a78',
    herbe: { a: [0.8, 0.86, 0.42], b: [1.5, 1.22, 0.6], ombre: [0.95, 0.8, 0.6], haut: 0.8, dense: 0.55, fleurs: 0.5 }, fougere: 0, buissons: 1, rocher: [1.55, 1.48, 1.36], roches: 1.5,
    pierre: '#d9d2c2', poussiere: '#c9b792', toit: '#d98a5c', crepi: ['#fff3dc', '#ffd9a4', '#ffb98a', '#ffe2c8', '#ffffff'],
    ambiances: { beau: { hauteur: 41, azimut: 118, soleil: '#fff0cf', force: 6.2, zenith: '#1f6fd0', horizon: '#cfe6ee', lueur: '#fff1cf', couvert: 0.56, brume: 0.55, exposition: 0.86 }, frais: { hauteur: 26, azimut: 100, soleil: '#ffdcae', force: 5.4, zenith: '#2f78c8', horizon: '#e4e2d8', couvert: 0.5, brume: 0.8 }, mauvais: { brume: 2.2 } },
    betes: ['chat', 'goeland', 'chevre'], libres: [['goeland', 9, 'crete'], ['chevre', 9, 'crete']],
  },
  volcan: {
    graine: 37, dossier: 'volcan', photos: ['sol_sentier', 'sol_pre', 'sol_roche'], pre: [[0.62, 0.6, 0.52], [0.78, 0.66, 0.52]], bois: [[0.42, 0.5, 0.26], [0.36, 0.52, 0.2]], sentier: [0.72, 0.68, 0.66], roche: [0.62, 0.55, 0.52], loin: [0.045, 0.052, 0.032], garde: 0.75,
    mer: { sous: 5, ile: true, vers: 0.9, ouvert: 0.7, peu: '#1f7f8c', fond: '#0a3557' }, monts: { haut: 0.3, roche: [[0.045, 0.038, 0.037], [0.2, 0.13, 0.105]], pre: [0.075, 0.1, 0.04], bois: [0.03, 0.062, 0.022], neige: 1e5 }, volcan: { x: 0.55, z: 0.85, r: 2500, h: 1050 },
    arbre: 'palmier', bardage: 0.22, dore: [0.2, 0.27, 0.55, 0.2], vert: [0.25, 0.34, 0.5, 0.16], familles: 0.1, taille: 0.95, dense: 0.95, neige: 0, tronc: '#7d6c60',
    herbe: { a: [0.42, 0.8, 0.22], b: [0.95, 0.88, 0.32], ombre: [0.42, 0.68, 0.32], haut: 1.1, dense: 0.62, fleurs: 0.45 }, fougere: 1.6, buissons: 0.55, rocher: [0.42, 0.36, 0.34], roches: 1.8,
    pierre: '#453b37', poussiere: '#5a4c46', toit: '#b85a45', crepi: ['#ffe6b0', '#f4b27a', '#9ccfc4', '#ffffff', '#f3d2d0'],
    ambiances: { beau: { hauteur: 25, azimut: 82, soleil: '#ffc88a', force: 6.4, zenith: '#2c6bb4', horizon: '#f0d2b4', lueur: '#ffb877', couvert: 0.47, brume: 0.85, exposition: 1.16 }, frais: { hauteur: 18, azimut: 70, soleil: '#ffb98a', force: 5, horizon: '#e6cfc2', couvert: 0.44, brume: 1.5, exposition: 1.2 }, mauvais: { brume: 3.4 } },
    betes: ['cochon'], libres: [],
  },
  blanche: {
    graine: 53, dossier: 'blanche', photos: ['sol_sentier', 'sol_pre', 'sol_foret', 'sol_roche'], pre: [[0.96, 0.99, 1.05], [1.04, 1.04, 1.06]], bois: [[0.94, 0.97, 1.03], [0.98, 1.0, 1.04]], sentier: [0.9, 0.93, 0.98], roche: [0.9, 0.92, 0.96], loin: [0.72, 0.78, 0.86], garde: 0.35,
    monts: { haut: 1.05, roche: [[0.15, 0.16, 0.19], [0.42, 0.42, 0.44]], pre: [0.74, 0.79, 0.87], bois: [0.2, 0.26, 0.29], neige: 260 },
    arbre: 'conifere', bardage: 0.6, dore: [0.32, 0.4, 0.2, 0.13], vert: [0.3, 0.38, 0.24, 0.11], familles: 0.3, taille: 1, dense: 1, neige: 1, tronc: '#8f8478',
    herbe: { a: [0.95, 0.9, 0.7], b: [1.2, 1.1, 0.85], ombre: [0.7, 0.68, 0.6], haut: 0.75, dense: 0.02, fleurs: 0 }, fougere: 0, buissons: 0, rocher: [1.3, 1.35, 1.45], roches: 0.5,
    pierre: '#a9adb3', poussiere: '#aebccb', toit: '#ffffff', crepi: ['#f4e4c8', '#e8c49a', '#ffffff', '#ead9c4', '#f1d3b4'],
    ambiances: { beau: { hauteur: 13, azimut: 52, soleil: '#ffc79a', force: 5, zenith: '#3f78be', horizon: '#f3d6cc', lueur: '#ffc4a0', ombreNuage: '#a99cc0', couvert: 0.53, ciel: 1.0, brume: 0.9, exposition: 0.8 }, frais: { hauteur: 11, azimut: 48, soleil: '#ffbf9c', force: 4.6, zenith: '#3f78be', horizon: '#f0d5d2', lueur: '#ffbfa4', ombreNuage: '#a99cc0', couvert: 0.52, ciel: 1.0, brume: 1.0, exposition: 0.8 }, mauvais: { zenith: '#8d9bab', horizon: '#ccd4db', nuage: '#cdd4da', ombreNuage: '#96a2ae', soleil: '#eef2f6', ciel: 1.25, brume: 6, exposition: 0.8 } }, flocons: true,
    betes: ['husky', 'renard'], libres: [],
  },
};
export const paysDe = (id: string): Decor => DECORS_PAYS[id] ?? DECORS_PAYS.melezes;
