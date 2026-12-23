import { ShaderChunk } from 'three';

import type { Style } from '../affichage/reglages';
export { STYLES, type Style } from '../affichage/reglages';
export interface Dessin { /** Taille du pinceau, en pixels, près puis loin. */ pinceau: [number, number]; /** Force et épaisseur du trait. */ trait: number; large: number; /** Teinte de l'ombre et de la lumière. */ ombre: string; clair: string; couleur: number; leve: number; vignette: number }
export const DESSINS: Record<Style, Dessin | null> = {
  actuel: null,
  gouache: { pinceau: [0.55, 3.4], trait: 0.42, large: 1, ombre: 'vec3(.93,1.02,1.05)', clair: 'vec3(1.02,1.01,.965)', couleur: 1.24, leve: 0.014, vignette: 0.12 },
  encre: { pinceau: [0.4, 2.6], trait: 0.85, large: 1.5, ombre: 'vec3(.88,1.0,1.12)', clair: 'vec3(1.03,1.015,.95)', couleur: 1.36, leve: 0.02, vignette: 0.06 },
};
const NEUF: Record<string, string> = {};
const chunk = ShaderChunk as Record<string, string>, garder = (k: string) => (NEUF[k] ??= chunk[k]);
/** À appeler avant de fabriquer les matières : la lumière tombe en aplats, les textures perdent leur grain de photo. */
export function styler(s: Style): void {
  for (const k of ['lights_physical_pars_fragment', 'lights_lambert_pars_fragment', 'map_fragment', 'normal_fragment_maps', 'shadowmap_pars_fragment']) chunk[k] = garder(k);
  if (s === 'actuel') return; const net = s === 'encre';
  // Du clair à l'ombre en deux marches adoucies, au lieu d'un dégradé continu.
  const bande = `float aplat(float x){return ${net ? '.92*smoothstep(.10,.17,x)+.14*smoothstep(.62,.70,x)' : '.62*smoothstep(.04,.24,x)+.36*smoothstep(.42,.66,x)'};}\n`;
  for (const k of ['lights_physical_pars_fragment', 'lights_lambert_pars_fragment']) chunk[k] = bande + NEUF[k].replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = aplat(dotNL) * directLight.color;');
  chunk.map_fragment = NEUF.map_fragment.replace('texture2D( map, vMapUv )', `texture2D( map, vMapUv, FLOU )`);
  chunk.map_fragment = `\n#ifdef USE_FOG\n#define FLOU ${net ? '1.6' : '1.1'}*smoothstep(3.,11.,length(vBrume))\n#else\n#define FLOU 0.\n#endif\n` + chunk.map_fragment;
  chunk.normal_fragment_maps = NEUF.normal_fragment_maps.replace('mapN.xy *= normalScale;', `mapN.xy *= normalScale * ${net ? '.35' : '.5'};`);
}
