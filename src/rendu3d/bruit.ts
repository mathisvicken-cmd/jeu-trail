/** Petits bruits reproductibles : même graine, même montagne. */
export const melanger = (a: number, b: number, t: number) => a + (b - a) * t;
export const doux = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hasard(x: number, y = 0, k = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (Math.imul(h, 2246822519) >>> 0) / 4294967296;
}
/** Bruit de valeur lissé, entre -1 et 1. */
export function bruit(x: number, y: number, k = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
  return melanger(melanger(hasard(xi, yi, k), hasard(xi + 1, yi, k), u), melanger(hasard(xi, yi + 1, k), hasard(xi + 1, yi + 1, k), u), v) * 2 - 1;
}
export function fbm(x: number, y: number, n = 4, k = 0): number { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * bruit(x, y, k + i); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s; }
/** Crêtes : arêtes vives, vallées douces. */
export function cretes(x: number, y: number, n = 6, k = 0): number {
  let s = 0, a = 0.55, p = 1;
  for (let i = 0; i < n; i++) { let v = 1 - Math.abs(bruit(x, y, k + i)); v *= v; s += v * a * p; p = Math.min(1, v * 1.7); x = x * 2.07 + 5.3; y = y * 2.07 + 1.7; a *= 0.5; }
  return s;
}
