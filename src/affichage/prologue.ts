import { html, nothing } from 'lit-html';
import { COURSES } from '../donnees/courses';
import type { Allures } from '../rendu3d/coureur';
import type { Autre, Etat, Fenetre, Fixe, Monde } from '../rendu3d/scene';
import type { Coureur } from '../simulation/types';
import { jeu } from './jeu';
import { reglages } from './reglages';
import { ambiance, apprendre, charger, jouer, musique, ouverture } from './sons';
import { habiller } from './tenue';
import { Tenir } from './tenir';
import type { Tableau } from './toile';
import { chut, dire, parole, REPLIQUES } from './voix';
import { DUREE } from './voixTable';

/**
 * Le début du jeu. La fin de La Grande Échine, de nuit : on joue les derniers mètres et l'on s'écroule juste avant l'arche.
 * « Un an plus tôt. » Un banc, un ami, une promesse. Puis la création du coureur. Moins de deux minutes, aucun prénom.
 * Le texte vient de docs/histoire.md ; les phrases sont dans donnees/repliques.json (`nuit.*`, `banc.*`).
 */
type Silhouette = Pick<Coureur, 'tenue' | 'peau' | 'coiffure' | 'cheveux' | 'femme' | 'visage'>;
type Temps = 'charge' | 'nuit' | 'tombe' | 'noir' | 'banc' | 'fin' | 'lire';
const VU = 'encore-un-col:prologue';
export const dejaVu = (): boolean => { try { return !!localStorage.getItem(VU); } catch { return true; } };
let soi: Silhouette, fini: () => void = () => {}, temps: Temps = 'charge', t = 0, tour = 0, part = 0, image = 0, avant = 0, dessin = 0, M: Monde | null = null, scene: HTMLElement | null = null;
let s = 0, arche = 0, lui: Autre | null = null, penche: Autre['c'] | null = null, ami: Fixe | null = null, jour: Fenetre | null = null, plan = 0, sBanc = 0, effort: Tenir | null = null, file: string[] = [], dit = '', repit = 0, page = 0, eclat = 0; let K: typeof import('../rendu3d/prologue') | null = null, lampe: ReturnType<typeof import('../rendu3d/prologue').lampe> | null = null;
const allure = { course: 1, vitesse: 1.7, pente: 0, fatigue: 1, mains: 0, trebuche: 0 }, genre = () => (soi.femme ? 'F' : 'H');
const LUI: Partial<Allures> & { femme: boolean } = { figure: { traits: [0.35, 0.6, 0.2, -0.5], barbe: 0.55 }, femme: false, coiffure: 'afro01', peau: '#a86f48', cheveux: '#1d1713', tenue: '#7a9a4c', gilet: '#22333b', short: '#20262c', accent: '#f0c93a', chaussures: '#e8543a', chaussettes: '#f7c81e', casquette: false, dossard: 118 };
const AMI: Allures = { figure: { traits: [0.55, 0.3, 0.6, -0.9], barbe: 0.35 }, femme: false, peau: '#d9a07a', coiffure: 'short02', cheveux: '#3a261a', tenue: '#41627a', manches: '#41627a', gilet: '', short: '#4d4a42', pantalon: '#4d4a42', accent: '#e9e7e1', chaussures: '#5a4a3a', chaussettes: '#2b3238', casquette: false };
const NUIT = () => ['nuit.1', `nuit.moi.${genre()}`, 'nuit.2'], BANC = () => ['banc.1', `banc.moi1.${genre()}`, 'banc.2', `banc.moi2.${genre()}`, 'banc.3', `banc.moi3.${genre()}`];

export function ouvrirPrologue(qui: Silhouette, f: () => void): void {
  soi = qui; fini = f; jeu.ecran = 'prologue'; temps = 'charge'; part = 0; page = 0; eclat = 0; apprendre(...NUIT(), 'nuit.3', ...BANC()); charger('pas-route', 'chute', 'souffle', 'souffleF', 'fond-pluie', 'fond-vent', 'fond-coeur', 'fond-campagne', 'fond-alpage');
  if (reglages.q === 'sans') { temps = 'lire'; jeu.dessiner(); } else void preparer(); jeu.dessiner();
}
function partir() { try { localStorage.setItem(VU, '1'); } catch { /* navigation privée : on le reverra */ } fermer(); fini(); }
function fermer() { tour++; cancelAnimationFrame(image); image = 0; chut(); musique(null); M?.fermer(); M = null; scene?.remove(); scene = null; lui = null; ami = null; penche = null; plan = 0; jour = null; effort = null; file = []; dit = ''; document.body.classList.remove('en3d'); }

async function preparer() {
  const n = ++tour; scene = document.createElement('div'); scene.className = 'scene3d'; const c = document.createElement('canvas'); scene.append(c); document.body.append(scene); document.body.classList.add('en3d'); let m: Monde | null = null;
  try {
    K = await import('../rendu3d/prologue'); if (n !== tour) return; const { Monde, tranche, lieuDe, ELAN, Plateau, AMBIANCES } = K;
    const course = COURSES.melezes, lieu = lieuDe(course); arche = lieu.arrivee!; s = arche - 40; m = new Monde(c, reglages.q === 'sans' ? 'legere' : reglages.q, lieu); m.ambiance = AMBIANCES.nuit; lampe = K.lampe(); m.scene.add(lampe); c.addEventListener('webglcontextlost', () => { if (n === tour) lire(); });
    await m.charger(habiller({ ...soi, objets: ['gilet'] } as never), p => { if (n === tour) { part = p; if (temps === 'charge') jeu.dessiner(); } }, s); if (n !== tour) { m.fermer(); return; }
    M = m; m.regler(AMBIANCES.nuit, 1, 1.3); { const q = m.parcours.point(arche - 0.6, 0); lampe.position.set(q.x, m.parcours.poser(q.x, q.z) + 3.4, q.z); }
    // Trois heures du matin : plus personne au bord de la route, et personne d'autre sur le chemin.
    if (m.foule) { m.foule.groupe.removeFromParent(); m.foule = null; } for (const u of m.fixes) u.c.racine.visible = false; m.fixes.length = 0; for (const o of m.autres) { o.la = false; o.attente = 1e9; o.c.racine.visible = false; }
    m.heros.foulee.essouffle = 1; m.heros.equiper({ eau: 40, plein: 500, aliments: {}, batons: false, veste: false, montre: true, gilet: true, dossard: 119 });
    const P = new Plateau(m, 'nuit', s, s); lui = P.coureur('lui', P.look(1, LUI), 0.3, 0.3, 0.85, 1); lui.s = s + 0.3; lui.role = { sR: s - 1, k0: 0.3, k1: 0.3, s0: s - 2, apres: 1, marche: false, d: 0.85, fin: 1e9, colle: 0.35 }; lui.c.fondu.value = 1; lui.allure.fatigue = 0.8;
    m.entendre = (x, v, p) => jouer(x === 'souffle' && soi.femme ? 'souffleF' : x, v, p); m.pas = cote => jouer('pas-route', 0.42, cote * 0.12, { tard: 80 });
    // Le banc se construit pendant qu'on court dans la nuit.
    let d = ELAN; for (const x of course.sections) { if (x.paysage === 'alpage') break; d += x.longueur; } sBanc = d + 318; const calme = tranche(4, true), M0 = m; void m.preparer(sBanc, async () => { if (n !== tour) throw new Error('fermé'); await calme(); }).then(f => { if (M === M0) jour = f; }).catch(e => { if (n === tour) console.error(e); });
    if (import.meta.env.DEV) Object.assign(window, { prologue: { m, etat: () => ({ temps, t, s, reste: arche - s, dit, file: file.length, jour: !!jour }) } });
    commencer();
  } catch (e) { console.error(e); if (M !== m) m?.fermer(); if (n === tour) lire(); }
}
/** Sans 3D, les deux scènes se lisent. */
function lire() { fermer(); temps = 'lire'; page = 0; jeu.dessiner(); }
const aller = (x: Temps) => { temps = x; t = 0; jeu.dessiner(); };
function commencer() { scene!.classList.add('prete'); ambiance({ pluie: 0.75, vent: 0.45, [soi.femme ? 'essouffleF' : 'essouffle']: 0.75, coeur: 0.35 }, 1.5); musique('dur', 0.32, 2.5); file = NUIT(); repit = 1.6; aller('nuit'); avant = performance.now(); image = requestAnimationFrame(boucle); }

/** La phrase suivante, quand la précédente est finie. Rend vrai quand tout est dit. */
function parler(dt: number, silence: number): boolean {
  if (dit) { if (parole?.id === dit || repit > 0) { repit -= dt; return false; } dit = ''; repit = silence; }
  if (repit > 0) { repit -= dt; return false; } const id = file.shift(); if (!id) return true; dit = id; repit = reglages.voix ? 0.6 : DUREE[id] ?? 2.5; if (!dire(id, { priorite: 2, volume: 0.95 })) repit = (DUREE[id] ?? 2.5) + 0.3; return false;
}
/** Le texte suit même quand les voix sont coupées. */
const soustitre = () => (parole ?? (dit && repit > 0 ? { qui: REPLIQUES[dit].qui, texte: REPLIQUES[dit].texte } : null));
function levres() { const id = parole?.id ?? '', v = ouverture() * 0.72, moi = REPLIQUES[id]?.qui === 'Toi', autre = temps === 'banc' || temps === 'fin' ? ami?.c : lui?.c ?? penche; M!.heros.parler(moi ? v : 0); autre?.parler(id && !moi ? v : 0); }

function boucle(x: number) {
  const m = M; if (!m) return; image = requestAnimationFrame(boucle); const dt = Math.max(0, Math.min(0.1, (x - avant) / 1000)); avant = x; if (document.hidden) return; t += dt; let e: Partial<Etat> = {}, ralenti = 1; const reste = arche - s;
  if (temps === 'nuit') {
    const tout = parler(dt, 0.7); if (tout && !effort && t > 4) { effort = new Tenir('relance', 6.4); jeu.dessiner(); }
    if (effort) effort.maj(dt); const u = effort ? effort.t / effort.duree : 0;
    // On tape, il repart un peu ; puis plus rien ne répond.
    const but = !effort ? 1.7 : u < 0.55 ? 1.8 + 0.9 * effort.elan : 1.8 - 1.1 * ((u - 0.55) / 0.45); allure.vitesse += (Math.max(0.75, but) - allure.vitesse) * (1 - Math.exp(-2.2 * dt)); allure.course += ((allure.vitesse > 1.35 ? 1 : 0) - allure.course) * (1 - Math.exp(-2.5 * dt)); s += allure.vitesse * dt;
    allure.trebuche = u > 0.55 ? 0.5 * Math.sin(effort!.t * 2.6) * Math.min(1, (u - 0.55) * 4) : 0.12 * Math.sin(t * 1.7); e = { angle: u > 0.5 ? 0.5 : t < 5 ? 0.12 : 2.55, zoom: u > 0.5 ? 0.85 : t < 5 ? 1.1 : 0.72, leve: 0.1, tete: 0.25 };
    if ((effort?.fini) || reste < 5.5) { effort = null; allure.trebuche = 0; jouer('chute', 0.9, 0, { tard: 500 }); m.heros.refaire(); if (lui?.role) Object.assign(lui.role, { colle: 0.5, face: true }); aller('tombe'); }
  } else if (temps === 'tombe') {
    allure.vitesse = 0; ralenti = t < 0.7 ? 1 : Math.max(0.12, 1 - (t - 0.7) * 0.8); e = { geste: 'chuter', duree: 3.4, angle: 0.55, zoom: 0.85 }; // Il se penche sur toi.
    if (lui && t > 0.8) { const L = lui, q = L.c.foulee.racine.position; m.autres.splice(m.autres.indexOf(L), 1); L.role = undefined; const h = m.heros.foulee.racine.position; m.fixes.push({ c: L.c, x: q.x, z: q.z, cap: Math.atan2(h.x - q.x, h.z - q.z), s: L.s, joie: 0, geste: 'aider', jetable: true }); penche = L.c; lui = null; }
    if (t > 0.75 && t - dt <= 0.75) ambiance({ pluie: 0.35, coeur: 0.9 }, 0.8);
    if (t > 2.3) { file = ['nuit.3']; repit = 0.5; musique(null); aller('noir'); }
  } else if (temps === 'noir') {
    // Le noir : sa voix d'abord, puis la date. Le jour se lève derrière.
    const tout = parler(dt, 0.4); if (tout && !eclat) { eclat = t; ambiance({}, 1.5); jeu.dessiner(); } if (eclat && jour && t > eclat + 1.6 && !ami) asseoir(); if (ami && t > eclat + 3.4) { file = BANC(); repit = 1.4; ambiance({ campagne: 0.5, alpage: 0.4, vent: 0.15 }, 2); aller('banc'); } if (!ami) { if (x - dessin > 200) { dessin = x; jeu.dessiner(); } return; }
  } else if (temps === 'banc') { if (parler(dt, dit === 'banc.3' ? 1.3 : 0.55) && t > 3) aller('fin'); }
  else if (temps === 'fin' && t > 2.6) { partir(); return; }
  if (ami) { const moi = parole && REPLIQUES[parole.id]?.qui === 'Toi'; // D'abord le banc et la montagne, de dos. Ensuite leurs visages, celui qui parle d'abord.
    const face = temps === 'banc' && t > 4.2 ? (moi ? 2 : 3) : 1; if (face !== plan) { if (face > 1 && plan < 2) (m as unknown as { mise: { a: number; z: number } }).mise = { a: -Math.PI / 2 - 0.5, z: 0.5 }; plan = face; }
    // Pour les visages, l'objectif descend à hauteur d'yeux.
    { const c = m as unknown as { but: { p: number }; vue: { p: number } }; c.but.p = c.vue.p = plan === 1 ? 0 : -0.3; }
    e = { statique: false, geste: 'assis', siege: [sBanc + 0.42, 4.05], vers: [sBanc + 0.42, 16], cadre: true, angle: plan === 1 ? Math.PI / 2 - 0.3 : -Math.PI / 2 + (plan === 2 ? -0.12 : -0.62), zoom: plan === 1 ? 0.7 : plan === 2 ? 0.46 : 0.52, leve: 0.1, regard: 0.75, d: 3.6 }; allure.vitesse = 0; allure.fatigue = 0.1; }
  levres(); m.image({ s, allure, joie: 0, ...e }, dt, ralenti); if (x - dessin > (effort ? 40 : 110)) { dessin = x; jeu.dessiner(); }
}
/** Un an plus tôt : un banc au-dessus du village, un ami, une canne, un dossard qui ne servira pas. */
function asseoir() {
  const m = M!, P = new K!.Plateau(m, 'banc', sBanc, sBanc); if (penche) { penche.racine.visible = false; m.fixes.length = 0; penche = null; } K!.salete.value = 0; m.heros.traces.value.set(0, 0, 0, 0); m.installer(jour!); s = sBanc; m.regler(K!.AMBIANCES.matin, 0, 0.7); m.heros.equiper({ eau: 0, plein: 0, aliments: {}, batons: false, veste: false, montre: false, gilet: false, dossard: undefined }); const sac = m.heros.racine.getObjectByName('gilet'); if (sac) sac.visible = false; m.heros.foulee.essouffle = 0; m.couper(sBanc); (m as unknown as { ecart: number }).ecart = 3.6; if (lampe) lampe.intensity = 0;
  for (const o of m.autres) { o.la = false; o.attente = 1e9; o.c.racine.visible = false; } const q = P.point(0, 4.05), y = m.parcours.poser(q.x, q.z), g = K!.banc(); g.position.set(q.x, y, q.z); g.rotation.y = q.cap + Math.PI / 2; m.scene.add(g);
  ami = P.gens('ami', AMI, -0.42, 4.05, { geste: 'assis', tour: Math.PI / 2 - 0.35 }); ami.c.fondu.value = 1; ami.c.pres.value = 0.7;
}
/* ---------- À l'écran ---------- */
const passer = () => html`<button class="btn petit-btn" data-passer @click=${partir}>Passer</button>`;
const lignes = (l: string[]) => l.map(id => html`<p class="replique ${REPLIQUES[id].qui === 'Toi' ? 'moi' : ''}"><b>${REPLIQUES[id].qui}</b>${REPLIQUES[id].texte}</p>`);
export const ecranPrologue = () => {
  if (temps === 'lire') return html`<div class="ecran ouv"><div class="coin">${passer()}</div><section class="volet"><article class="panneau histoire"><h2>${page ? 'Un an plus tôt' : 'La Grande Échine, trois heures du matin'}</h2>${page ? nothing : html`<p>L’arche est là, au bout de la rue. Tu n’arrives plus à lever les pieds.</p>`}${lignes(page ? BANC() : [...NUIT(), 'nuit.3'])}</article><button class="btn or" data-suite style="justify-self:end" @click=${() => { if (page) partir(); else { page = 1; jeu.dessiner(); } }}>${page ? 'Se préparer' : 'Un an plus tôt'}</button></section></div>`;
  const p = soustitre(), sombre = temps === 'charge' || temps === 'noir' || temps === 'fin';
  return html`<div class="direct ouv prologue"><header class="rang entre"><span></span>${passer()}</header>
    ${effort ? html`<div class="effort" @pointerdown=${() => effort?.appui('espace')} @pointerup=${() => effort?.relache()}>${effort.vue()}</div>` : nothing}</div>
    <div class="rideau ${sombre ? 'la' : ''}" role="status">${temps === 'charge' ? html`<div class="jauge" role="progressbar" aria-label="Chargement"><i style="width:${Math.round(part * 100)}%"></i></div>` : temps === 'noir' && eclat ? html`<p>Un an plus tôt.</p>` : nothing}</div>
    ${p ? html`<p class="soustitre bas"><b>${p.qui === 'Dossard 118' ? 'Dossard 118' : p.qui}</b>${p.texte}</p>` : nothing}${sombre ? html`<div class="coin haut">${passer()}</div>` : nothing}`;
};
export const tableauPrologue = (): Tableau | null => (temps === 'lire' ? { pays: page ? 'melezes' : 'soiree', vue: 'entier', look: null } : null);
export function touchePrologue(ev: KeyboardEvent, bas = true): void {
  if (effort && [' ', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(ev.key)) { ev.preventDefault(); if (bas) { if (!ev.repeat) effort.appui('espace'); } else effort.relache(); return; }
  if (bas && ev.key === 'Escape') partir(); else if (bas && ev.key === 'Enter' && !(ev.target instanceof HTMLButtonElement)) document.querySelector<HTMLButtonElement>('[data-suite]')?.click();
}
