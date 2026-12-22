import { borner } from './alea';
import type { Competences } from './types';

/* Coût énergétique par mètre parcouru, selon la pente (J/kg/m). Minetti et al., 2002, J Appl Physiol. */
export const coutCourse = (i: number) => 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6;
export const coutMarche = (i: number) => 280.5 * i ** 5 - 58.7 * i ** 4 - 76.8 * i ** 3 + 51.9 * i ** 2 + 19.6 * i + 2.5;

/** Vitesse maximale aérobie, km/h. Réglage de jeu : 0 -> 10,2 (sédentaire), 100 -> 23 (élite). */
export const vma = (c: Competences) => 10.2 + 0.13 * (0.65 * c.vitesse + 0.35 * c.endurance);

/** Perte de part de VMA par log de durée. Réglage : 0,105 (peu endurant) à 0,05 (élite). */
export const declin = (c: Competences) => 0.105 - 0.055 * (c.endurance / 100);

/** Durée tenable (s) à une part donnée de VMA : loi logarithmique, 7 min à 100 %. */
export const dureeTenable = (part: number, c: Competences) => 420 * Math.exp((1 - part) / declin(c));

/** Part de VMA tenable pendant une durée donnée (s). */
export const partTenable = (secondes: number, c: Competences) => borner(1 - declin(c) * Math.log(secondes / 420), 0.3, 1);

/** Vitesse en marche (m/s) pour une puissance en W/kg. Le coût grimpe quand on marche vite. */
export function vitesseMarche(p: number, i: number, k: number): number {
  const base = Math.max(0.8, coutMarche(i)) * k;
  let v = 1.2;
  for (let n = 0; n < 12; n++) v = 0.5 * v + 0.5 * (p / (base * (1 + 0.3 * Math.max(0, v - 1.1) ** 2)));
  return v;
}
export const vitesseCourse = (p: number, i: number, k: number) => p / (Math.max(1.5, coutCourse(i)) * k);

/** Part des glucides dans l'énergie dépensée : elle monte avec l'intensité. */
export const partGlucides = (part: number) => borner(0.45 + 0.8 * (part - 0.45), 0.3, 0.98);

export function formater(s: number): string {
  const n = Math.round(Math.abs(s)), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), r = n % 60;
  if (n < 60) return `${n} s`;
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min ${String(r).padStart(2, '0')}`;
}
export function chrono(s: number): string {
  const n = Math.round(s);
  return `${Math.floor(n / 3600)}:${String(Math.floor((n % 3600) / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}
