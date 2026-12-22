import type { Monde } from './scene';
/** La caméra à la souris : glisser pour tourner, molette pour s'approcher, V pour regarder derrière, C pour recentrer. */
export function commander(zone: HTMLElement, monde: () => Monde | null): () => void {
  let id = -1, x = 0, y = 0; const fleches = new Set<string>(); let image = 0, avant = 0;
  const bas = (e: PointerEvent) => { if (e.button > 1) return; id = e.pointerId; x = e.clientX; y = e.clientY; zone.setPointerCapture(id); zone.classList.add('tourne'); const m = monde(); if (m) m.tenue = true; };
  const bouge = (e: PointerEvent) => { if (e.pointerId !== id) return; monde()?.tourner(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; };
  const lache = () => { id = -1; zone.classList.remove('tourne'); const m = monde(); if (m) m.tenue = false; };
  const roue = (e: WheelEvent) => { e.preventDefault(); monde()?.zoomer(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); }, centre = () => monde()?.recentrer();
  const tourner = (t: number) => { image = 0; const m = monde(), d = Math.min(50, t - avant || 16) * 0.42; avant = t; if (!fleches.size) return; m?.tourner((fleches.has('ArrowLeft') ? d : 0) - (fleches.has('ArrowRight') ? d : 0), (fleches.has('ArrowUp') ? d : 0) - (fleches.has('ArrowDown') ? d : 0)); image = requestAnimationFrame(tourner); };
  const champ = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey;
  const enfonce = (e: KeyboardEvent) => { if (champ(e)) return; if (e.key.startsWith('Arrow')) { e.preventDefault(); fleches.add(e.key); if (!image) { avant = performance.now(); image = requestAnimationFrame(tourner); } } if (e.repeat) return; if (e.key.toLowerCase() === 'v') monde()?.regarderDerriere(true); if (e.key.toLowerCase() === 'c') centre(); };
  const relache = (e: KeyboardEvent) => { fleches.delete(e.key); if (e.key.toLowerCase() === 'v') monde()?.regarderDerriere(false); }, perdu = () => { fleches.clear(); monde()?.regarderDerriere(false); lache(); };
  zone.addEventListener('pointerdown', bas); zone.addEventListener('pointermove', bouge); zone.addEventListener('pointerup', lache); zone.addEventListener('pointercancel', lache); zone.addEventListener('wheel', roue, { passive: false }); zone.addEventListener('dblclick', centre); addEventListener('keydown', enfonce); addEventListener('keyup', relache); addEventListener('blur', perdu);
  return () => { cancelAnimationFrame(image); removeEventListener('keydown', enfonce); removeEventListener('keyup', relache); removeEventListener('blur', perdu); };
}
