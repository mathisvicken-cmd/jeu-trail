import { reglages } from './reglages';
import { SONS } from './sonsTable';
/** Tout ce qui s'entend. Les fichiers arrivent à la demande ; sans son autorisé ou sans WebAudio, le jeu continue en silence. */
let ctx: AudioContext | null = null, sortie: GainNode, monde: GainNode, ui: GainNode, echo: DelayNode;
const tampons = new Map<string, AudioBuffer | null>(), attente = new Map<string, Promise<void>>(), derniere = new Map<string, number>();
const AUTRES: Record<string, string> = { cloche: 'clarine', goeland: 'goelands', eau: 'verser', pas: 'pas-pierre', ruisseau: 'fond-ruisseau' };
function ouvrir() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) void ctx.resume(); return; } if (typeof AudioContext === 'undefined') return;
  ctx = new AudioContext({ latencyHint: 'interactive' }); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.connect(ctx.destination);
  sortie = ctx.createGain(); sortie.gain.value = reglages.son; sortie.connect(lim); monde = ctx.createGain(); monde.connect(sortie); ui = ctx.createGain(); ui.connect(sortie);
  echo = ctx.createDelay(1); echo.delayTime.value = 0.42; const r = ctx.createGain(); r.gain.value = 0.45; echo.connect(r); r.connect(echo); r.connect(monde); charger('clic', 'touche', 'page', 'glisseUI', 'survol'); battre();
}
export function charger(...noms: string[]): void { for (const n of noms) void tampon(n); }
function tampon(n: string): Promise<void> {
  if (!ctx || tampons.has(n) || !SONS[n]) return Promise.resolve(); let p = attente.get(n);
  if (!p) { p = fetch(`${import.meta.env.BASE_URL}sons/${n}.mp3`).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(b => ctx!.decodeAudioData(b)).then(b => { tampons.set(n, b); }).catch(() => { tampons.set(n, null); }).finally(() => attente.delete(n)); attente.set(n, p); }
  return p;
}
/** Joue un bruit. S'il n'est pas encore arrivé, il se joue dès qu'il est là, à condition que ce ne soit pas trop tard. */
export function jouer(nom: string, volume = 1, place = 0, o: { ui?: boolean; ton?: number; tard?: number } = {}): void {
  if (!ctx || ctx.state !== 'running' || reglages.son <= 0 || volume < 0.01) return; const echoue = nom === 'echo', n = echoue ? 'aie' : (AUTRES[nom] ?? nom), T = SONS[n]; if (!T) return;
  const b = tampons.get(n); if (b === null) return; if (!b) { const t = performance.now(); void tampon(n).then(() => { if (performance.now() - t < (o.tard ?? 900)) jouer(nom, volume, place, o); }); return; }
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), t = ctx.currentTime; s.buffer = b; s.playbackRate.value = (o.ton ?? 1) * (o.ui ? 1 : 0.95 + 0.1 * Math.random()); p.pan.value = Math.max(-1, Math.min(1, place)); s.connect(g).connect(p).connect(o.ui ? ui : monde); if (echoue) p.connect(echo);
  if (!T[0]) { const d = Math.min(16, T[1]); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 1.5); g.gain.setValueAtTime(volume, t + d - 5); g.gain.linearRampToValueAtTime(0, t + d); s.start(t, 0, d); return; }
  // Jamais deux fois de suite la même variante.
  let i = Math.floor(Math.random() * T[0]); if (T[0] > 1 && i === derniere.get(n)) i = (i + 1) % T[0]; derniere.set(n, i); g.gain.value = volume; s.start(t, i * T[1], T[1] - 0.02);
}
/* ---------- Ambiances : des boucles qui se fondent l'une dans l'autre, et dans elles-mêmes. ---------- */
interface Fond { g: GainNode; but: number; suite: number; sources: AudioBufferSourceNode[] }
const fonds = new Map<string, Fond>(); const FONDU = 2.5;
/** Ce qui doit s'entendre maintenant, avec son volume. Tout le reste s'éteint doucement. */
export function ambiance(v: Record<string, number>, vite = 1.2): void {
  if (!ctx) return; const t = ctx.currentTime;
  for (const [n, x] of Object.entries(v)) if (x > 0.012 && !fonds.has(n) && SONS[`fond-${n}`]) { const g = ctx.createGain(); g.gain.value = 0; g.connect(monde); fonds.set(n, { g, but: 0, suite: 0, sources: [] }); void tampon(`fond-${n}`); }
  for (const [n, f] of fonds) { const x = v[n] ?? 0; if (Math.abs(x - f.but) > 0.008 || (x === 0 && f.but)) { f.but = x; f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(x, t, vite); } }
}
let coeur = 0;
function battre() {
  clearInterval(coeur); coeur = window.setInterval(() => {
    if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime;
    for (const [n, f] of fonds) {
      const b = tampons.get(`fond-${n}`); if (b === null || (f.but === 0 && f.g.gain.value < 0.004 && f.suite)) { for (const s of f.sources) try { s.stop(); } catch { /* déjà finie */ } f.g.disconnect(); fonds.delete(n); continue; }
      if (!b || t < f.suite - 0.6) continue; const d0 = Math.max(t, f.suite), s = ctx.createBufferSource(), g = ctx.createGain(), dep = f.suite ? 0 : Math.random() * b.duration * 0.5, dur = b.duration - dep; s.buffer = b; s.connect(g).connect(f.g);
      g.gain.setValueAtTime(0, d0); g.gain.linearRampToValueAtTime(1, d0 + FONDU); g.gain.setValueAtTime(1, d0 + dur - FONDU); g.gain.linearRampToValueAtTime(0, d0 + dur); s.start(d0, dep, dur); f.suite = d0 + dur - FONDU; f.sources = [...f.sources.slice(-2), s];
    }
  }, 250);
}
export function volume(v: number): void { reglages.son = v; if (ctx) sortie.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
export const silence = (): void => ambiance({}, 0.5);
/** Bruits d'interface : un seul endroit, tous les boutons du jeu y passent. `data-son` choisit un autre bruit. */
export function brancher(): void {
  const debut = () => ouvrir(); addEventListener('pointerdown', debut, true); addEventListener('keydown', debut, true);
  document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()); });
  let vu: Element | null = null; const bouton = (e: Event) => (e.target as Element | null)?.closest?.('button, summary, label.case') ?? null;
  addEventListener('pointerover', e => { const b = bouton(e); if (b && b !== vu && !(b as HTMLButtonElement).disabled) jouer('survol', 0.7, 0, { ui: true, tard: 60 }); vu = b; });
  addEventListener('click', e => { const b = bouton(e); if (!b || (b as HTMLButtonElement).disabled) return; const s = (b as HTMLElement).dataset.son ?? (b.classList.contains('or') ? 'glisseUI' : b.classList.contains('carte') ? 'page' : b.classList.contains('lien') ? 'clic' : 'touche'); jouer(s, 1, 0, { ui: true }); }, true);
}
