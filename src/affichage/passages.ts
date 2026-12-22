/** Ce qui rend l'interface vivante : la poussière sous le clic, et le glissement d'un écran à l'autre. */
type Doc = Document & { startViewTransition?: (f: () => void) => { finished: Promise<void>; ready: Promise<void> } };
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let cle = '', rang = 0;
/** Peint l'écran. Si l'on change de page, l'ancienne part d'un côté pendant que la nouvelle arrive de l'autre. */
export function passer(nouvelle: string, niveau: number, peindre: () => void): void {
  const d = document as Doc; if (nouvelle === cle) return peindre(); const premier = !cle, sens = niveau >= rang ? 'avant' : 'arriere'; cle = nouvelle; rang = niveau;
  if (premier || calme() || !d.startViewTransition || document.hidden) return peindre(); document.documentElement.dataset.sens = sens; const t = d.startViewTransition(() => { peindre(); }); t.ready.catch(() => {}); t.finished.catch(() => {});
}
export function eclats(): void {
  addEventListener('click', e => {
    const b = (e.target as Element | null)?.closest?.('button'); if (!b || b.disabled || calme()) return; const r = b.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2, fort = b.classList.contains('or') || b.classList.contains('bib'), s = document.createElement('div'); s.className = 'eclats'; s.style.cssText = `left:${x}px;top:${y}px`;
    for (let i = 0; i < (fort ? 14 : 6); i++) { const a = Math.PI * (1 + Math.random()), l = (fort ? 34 : 18) * (0.6 + Math.random()), p = document.createElement('i'); p.style.cssText = `--x:${(Math.cos(a) * l).toFixed(0)}px;--y:${(Math.sin(a) * l * 0.8).toFixed(0)}px;--t:${(3 + Math.random() * 6).toFixed(0)}px;--d:${(Math.random() * 60).toFixed(0)}ms`; s.append(p); }
    document.body.append(s); setTimeout(() => s.remove(), 800);
  }, true);
}
