import { reglages } from './reglages';
import { BOUTONS } from './boutonsTable';
import { SONS as BRUITS } from './sonsTable';
/** Tout ce qui s'entend. Les fichiers arrivent à la demande ; sans son autorisé ou sans WebAudio, le jeu continue en silence. */
let ctx: AudioContext | null = null, voile: BiquadFilterNode, sortie: GainNode, monde: GainNode, orchestre: GainNode, combine: BiquadFilterNode, bouche: GainNode, porteVoix: BiquadFilterNode, ui: GainNode, echo: DelayNode;
const tampons = new Map<string, AudioBuffer | null>(), attente = new Map<string, Promise<void>>(), derniere = new Map<string, number>();
const SONS: Record<string, [number, number]> = { ...BRUITS, ...BOUTONS };
const AUTRES: Record<string, string> = { cloche: 'clarine', goeland: 'goelands', eau: 'verser', pas: 'pas-pierre', ruisseau: 'fond-ruisseau' };
function ouvrir() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) void ctx.resume(); return; } if (typeof AudioContext === 'undefined') return;
  ctx = new AudioContext({ latencyHint: 'interactive' }); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.connect(ctx.destination);
  sortie = ctx.createGain(); sortie.gain.value = reglages.son; sortie.connect(lim); monde = ctx.createGain(); voile = ctx.createBiquadFilter(); voile.type = 'lowpass'; voile.frequency.value = 20000; monde.connect(voile); voile.connect(sortie); orchestre = ctx.createGain(); orchestre.connect(sortie); ui = ctx.createGain(); ui.connect(sortie);
  bouche = ctx.createGain(); bouche.gain.value = 1.15; bouche.connect(sortie);
  // Le micro du speaker : un haut-parleur de village, un peu nasillard, qui rebondit sur les façades.
  porteVoix = ctx.createBiquadFilter(); porteVoix.type = 'highpass'; porteVoix.frequency.value = 330; const pic = ctx.createBiquadFilter(), loin = ctx.createDelay(1), lg = ctx.createGain(); pic.type = 'peaking'; pic.frequency.value = 1700; pic.gain.value = 5; loin.delayTime.value = 0.17; lg.gain.value = 0.2; porteVoix.connect(pic); pic.connect(bouche); pic.connect(loin); loin.connect(lg); lg.connect(bouche); lg.connect(loin);
  // Une voix au bout du fil : ni graves ni aigus, un peu pincée.
  combine = ctx.createBiquadFilter(); combine.type = 'highpass'; combine.frequency.value = 420; combine.Q.value = 0.9; const etroit = ctx.createBiquadFilter(), bosse = ctx.createBiquadFilter(); etroit.type = 'lowpass'; etroit.frequency.value = 3100; etroit.Q.value = 1.1; bosse.type = 'peaking'; bosse.frequency.value = 1500; bosse.gain.value = 6; combine.connect(bosse); bosse.connect(etroit); etroit.connect(bouche);
  echo = ctx.createDelay(1); echo.delayTime.value = 0.42; const r = ctx.createGain(); r.gain.value = 0.45; echo.connect(r); r.connect(echo); r.connect(monde); charger('ui-touche', 'ui-carte', 'ui-valide', 'ui-lien', 'ui-survol', 'page'); battre();
}
export function charger(...noms: string[]): void { for (const n of noms) void tampon(n); }
function tampon(n: string): Promise<void> {
  const v = n.startsWith('voix:'); if (!ctx || tampons.has(n) || (!v && !SONS[n])) return Promise.resolve(); let p = attente.get(n);
  if (!p) { p = fetch(`${import.meta.env.BASE_URL}${v ? `voix/${n.slice(5)}` : `sons/${n}`}.mp3`).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(b => ctx!.decodeAudioData(b)).then(b => { tampons.set(n, b); }).catch(() => { tampons.set(n, null); }).finally(() => attente.delete(n)); attente.set(n, p); }
  return p;
}
/** Joue un bruit. S'il n'est pas encore arrivé, il se joue dès qu'il est là, à condition que ce ne soit pas trop tard. */
export function jouer(nom: string, volume = 1, place = 0, o: { ui?: boolean; ton?: number; tard?: number } = {}): void {
  if (!ctx || ctx.state !== 'running' || reglages.son <= 0 || volume < 0.01) return; const n = AUTRES[nom] ?? nom, T = SONS[n]; if (!T) return;
  const b = tampons.get(n); if (b === null) return; if (!b) { const t = performance.now(); void tampon(n).then(() => { if (performance.now() - t < (o.tard ?? 900)) jouer(nom, volume, place, o); }); return; }
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), t = ctx.currentTime; s.buffer = b; s.playbackRate.value = (o.ton ?? 1) * (o.ui ? 1 : 0.95 + 0.1 * Math.random()); p.pan.value = Math.max(-1, Math.min(1, place)); s.connect(g).connect(p).connect(o.ui ? ui : monde);
  if (!T[0]) { const d = Math.min(16, T[1]); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 1.5); g.gain.setValueAtTime(volume, t + d - 5); g.gain.linearRampToValueAtTime(0, t + d); s.start(t, 0, d); return; }
  // Jamais deux fois de suite la même variante.
  let i = Math.floor(Math.random() * T[0]); if (T[0] > 1 && i === derniere.get(n)) i = (i + 1) % T[0]; derniere.set(n, i); g.gain.value = volume; s.start(t, i * T[1], T[1] - 0.02);
}
/* ---------- Voix : une à la fois ; le reste baisse un peu pour qu'on comprenne. ---------- */
let source: AudioBufferSourceNode | null = null, demande = 0;
export function apprendre(...ids: string[]): void { charger(...ids.map(x => `voix:${x}`)); }
/** `debut` au premier mot, `fin` quand c'est dit, ou tout de suite si la voix n'a pas pu arriver. */
let ici: { g: GainNode; p: StereoPannerNode } | null = null;
let parlant: { d: Float32Array; sr: number; t0: number; crete: number } | null = null;
/** De combien la bouche s'ouvre, là, maintenant : la force de la voix sur les 45 millièmes de seconde qu'on entend. */
export function ouverture(): number { if (!parlant || !ctx || !source) return 0; const { d, sr, t0, crete } = parlant, i = Math.floor((ctx.currentTime - t0) * sr), n = Math.floor(sr * 0.045); if (i < 0 || i >= d.length) return 0; let e = 0, k = 0; for (let j = i; j < Math.min(d.length, i + n); j += 3) { e += d[j] * d[j]; k++; } return Math.min(1, Math.max(0, (Math.sqrt(e / Math.max(1, k)) / crete - 0.035) * 2.6)); }
/** Celui qui parle a bougé, ou la caméra a tourné. */
export function accorder(v: number, place: number): void { if (ici && ctx) { ici.g.gain.setTargetAtTime(v, ctx.currentTime, 0.12); ici.p.pan.setTargetAtTime(place, ctx.currentTime, 0.12); } }
export function parler(id: string, o: { volume: number; place: number; micro: boolean; /** Au téléphone. */ fil?: boolean; /** Sous une voûte : la voix revient. */ voute?: boolean; debut: () => void; fin: () => void }): void {
  const n = ++demande; if (!ctx || ctx.state !== 'running') { o.fin(); return; } const t0 = performance.now();
  void tampon(`voix:${id}`).then(() => {
    if (n !== demande) return; const b = tampons.get(`voix:${id}`); if (!b || !ctx || performance.now() - t0 > 2500) { o.fin(); return; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; g.gain.value = o.volume; p.pan.value = o.place; s.connect(g).connect(p).connect(o.fil ? combine : o.micro ? porteVoix : bouche); source = s; ici = { g, p }; { const d = b.getChannelData(0); let c = 0; for (let i = 0; i < d.length; i += 7) c = Math.max(c, Math.abs(d[i])); parlant = { d, sr: b.sampleRate, t0: ctx.currentTime, crete: Math.max(0.05, c) }; } if (o.voute) p.connect(echo); baisser(0.5); o.debut();
    s.onended = () => { if (source === s) { source = null; ici = null; parlant = null; baisser(1); } if (n === demande) o.fin(); }; s.start();
  });
}
const baisser = (v: number) => { if (ctx) { monde.gain.setTargetAtTime(v, ctx.currentTime, v < 1 ? 0.08 : 0.4); orchestre.gain.setTargetAtTime(v < 1 ? 0.55 : 1, ctx.currentTime, v < 1 ? 0.12 : 0.5); } };
export function taire(): void { demande++; if (source) { try { source.stop(); } catch { /* déjà finie */ } source = null; baisser(1); } }
/** Vrai dès que le navigateur laisse sortir du son. */
export const audible = (): boolean => ctx?.state === 'running' && reglages.son > 0;
/** Coup de mou : le monde s'entend comme derrière un mur. 0 = net, 1 = tout au fond. */
let mur = 0;
export function etouffer(k: number): void { if (!ctx || Math.abs(k - mur) < 0.02) return; mur = k; voile.frequency.setTargetAtTime(20000 * 0.026 ** k, ctx.currentTime, 0.7); }
/* ---------- Musique : aux moments forts seulement, un morceau à la fois, qui se fond dans le suivant. ---------- */
export type Air = 'depart' | 'duel' | 'dur' | 'arrivee';
let air: { nom: Air; el: HTMLAudioElement; g: GainNode } | null = null;
/** Joue un morceau, change sa force, ou l'éteint doucement (`null`). */
export function musique(nom: Air | null, force = 0.6, vite = 1.2): void {
  if (!ctx || (nom && (!reglages.musique || ctx.state !== 'running'))) nom = null; if (!ctx) return; const t = ctx.currentTime;
  if (air && air.nom !== nom) { const a = air; air = null; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, vite); setTimeout(() => { a.el.pause(); a.g.disconnect(); a.el.removeAttribute('src'); }, vite * 5000); }
  if (!nom) return; if (!air) { const el = new Audio(`${import.meta.env.BASE_URL}musique/${nom}.mp3`), g = ctx.createGain(); g.gain.value = 0; el.loop = nom === 'duel' || nom === 'dur'; ctx.createMediaElementSource(el).connect(g).connect(orchestre); air = { nom, el, g }; void el.play().catch(() => { if (air?.el === el) air = null; }); }
  air.g.gain.setTargetAtTime(force, t, vite);
}
export const airJoue = (): Air | null => air?.nom ?? null;
/* ---------- Ambiances : des boucles qui se fondent l'une dans l'autre, et dans elles-mêmes. ---------- */
interface Fond { g: GainNode; but: number; suite: number; sources: AudioBufferSourceNode[] }
const fonds = new Map<string, Fond>(); const FONDU = 2.5;
/** Ce qui doit s'entendre maintenant, avec son volume. Tout le reste s'éteint doucement. */
export function ambiance(v: Record<string, number>, vite = 1.2): void {
  if (!ctx) return; const t = ctx.currentTime;
  for (const [n, x] of Object.entries(v)) if (x > 0.012 && !fonds.has(n) && SONS[`fond-${n}`]) { const g = ctx.createGain(); g.gain.value = 0; g.connect(monde); fonds.set(n, { g, but: 0, suite: 0, sources: [] }); void tampon(`fond-${n}`); }
  for (const [n, f] of fonds) { const x = v[n] ?? 0; if (Math.abs(x - f.but) > 0.008 || (x === 0 && f.but)) { f.but = x; f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(x, t, n.startsWith('essouffle') ? (x < 0.02 ? 0.09 : 0.35) : vite); } }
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
  document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()); if (air) { if (document.hidden) air.el.pause(); else void air.el.play().catch(() => {}); } });
  let vu: Element | null = null; const bouton = (e: Event) => (e.target as Element | null)?.closest?.('button, summary, label.case') ?? null;
  addEventListener('pointerover', e => { const b = bouton(e); if (b && b !== vu && !(b as HTMLButtonElement).disabled) jouer('ui-survol', 1, 0, { ui: true, tard: 60 }); vu = b; });
  addEventListener('click', e => { const b = bouton(e); if (!b || (b as HTMLButtonElement).disabled) return; const s = (b as HTMLElement).dataset.son ?? (b.classList.contains('or') ? 'ui-valide' : b.classList.contains('carte') || b.classList.contains('bib') ? 'ui-carte' : b.classList.contains('lien') ? 'ui-lien' : 'ui-touche'); jouer(s, 1, 0, { ui: true }); }, true);
}
