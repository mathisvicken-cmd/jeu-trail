import { html, nothing, render } from 'lit-html';
import { vitesseCourse, vitesseMarche } from '../simulation/physio';
import { AMBIANCES } from './ciel';
import type { Allures } from './coureur';
import type { Allure } from './foulee';
import { Monde, type Qualite } from './scene';

const CLE = 'encore-un-col:3d', EFFORTS = [{ nom: 'Tranquille', p: 9.5 }, { nom: 'Soutenu', p: 12.2 }, { nom: 'À bloc', p: 15.5 }], QUALITES: [Qualite, string][] = [['legere', 'Légère'], ['normale', 'Normale'], ['belle', 'Belle']];
export interface Apparence { tenue: string; peau: string; coiffure: string }
const habiller = (a: Apparence, femme: boolean): Allures => ({ femme, peau: a.peau, tenue: a.tenue, short: '#22303a', gilet: '#1f5560', accent: '#f2b632', chaussures: a.tenue === '#f2b632' ? '#e4572e' : '#f2b632', cheveux: '#46301f', casquette: a.coiffure === 'casquette', coiffure: a.coiffure === 'boucle' ? 'afro01' : a.coiffure === 'long' ? (femme ? 'ponytail01' : 'short04') : a.coiffure === 'casquette' && femme ? 'ponytail01' : femme ? 'short04' : 'short02' });
const virgule = (x: number, n = 1) => x.toFixed(n).replace('.', ',');

/** Le kilomètre d'essai en 3D : on règle l'effort, la fatigue, l'heure et la qualité, et on regarde. */
export function ouvrirEssai(look: Apparence, quitter: () => void): void {
  const boite = document.createElement('div'); boite.className = 'essai'; document.body.append(boite); document.body.classList.add('en3d');
  const garde = (() => { try { return JSON.parse(localStorage.getItem(CLE) ?? '{}') as { q?: Qualite; femme?: boolean }; } catch { return {}; } })();
  let qualite: Qualite = garde.q ?? 'normale', femme = garde.femme ?? false, effort = 1, fatigue = 0.1, moment = 'soir', monde: Monde | null = null, tour = 0, avis = '', part = 0, quoi = 'Chargement', panneau = true, pause = false, noir = false, denivele = 0, s = 3, dernier = 0, tic = 0;
  const a: Allure = { course: 1, vitesse: 2.6, pente: 0, fatigue, mains: 0 };
  const retenir = () => { try { localStorage.setItem(CLE, JSON.stringify({ q: qualite, femme })); } catch { /* stockage refusé : sans importance ici */ } };

  async function preparer() {
    const n = ++tour; monde?.fermer(); monde = null; part = 0; dessiner();
    const c = document.createElement('canvas'), place = boite.querySelector('.toile')!; place.replaceChildren(c);
    try {
      const m = new Monde(c, qualite); m.ambiance = AMBIANCES[moment];
      await m.charger(habiller(look, femme), (p, q) => { if (n === tour) { part = p; quoi = q; dessiner(); } });
      if (n !== tour) { m.fermer(); return; }
      monde = m; dernier = 0; dessiner();
    } catch (e) { console.error(e); if (n === tour) { avis = 'La 3D n’a pas pu démarrer sur ce navigateur. Vérifie ta connexion et que l’accélération matérielle est activée, puis réessaie.'; dessiner(); } }
  }
  function avancer(t: number) {
    if (!boite.isConnected) return; requestAnimationFrame(avancer);
    const m = monde; if (!m) return; const dt = dernier ? Math.min(0.25, (t - dernier) / 1000) : 0.016; dernier = t; if (document.hidden) return;
    const p = m.parcours, pente = (p.lire(p.h, s + 2.5) - p.lire(p.h, s - 1.5)) / 4, W = EFFORTS[effort].p * (1 - 0.34 * fatigue), k = 1.12;
    // Même physique que la simulation : on marche dès que courir coûterait trop cher pour cet effort.
    const vc = vitesseCourse(W, pente, k), marche = a.course > 0.5 ? vc < 1.75 : vc < 1.95, v = marche ? Math.min(1.75, vitesseMarche(W * 0.94, pente, k)) : Math.min(4.6, vc * (pente < -0.08 ? 0.86 : 1));
    const d = pause ? 0 : dt, vers = (x: number, but: number, r: number) => x + (but - x) * (1 - Math.exp(-r * d));
    a.pente = vers(a.pente, pente, 3); a.course = vers(a.course, marche ? 0 : 1, 2.6); a.vitesse = vers(a.vitesse, v, 1.6); a.fatigue = vers(a.fatigue, fatigue, 1.5); a.mains = vers(a.mains, marche && pente > 0.16 ? 1 : 0, 2.2);
    const av = p.lire(p.h, s); s += a.vitesse * d; denivele += Math.max(0, p.lire(p.h, s) - av);
    if (s > p.longueur - 26 && !noir) { noir = true; dessiner(); setTimeout(() => { s = 3; denivele = 0; monde?.couper(); noir = false; dessiner(); }, 900); }
    if (!pause) m.image({ s: Math.min(s, p.longueur - 4), allure: a }, dt); else m.image({ s, allure: a }, 0);
    if (t - tic > 250) { tic = t; dessiner(); }
  }
  const boutons = <T,>(l: [T, string][], v: T, f: (x: T) => void) => html`<div class="choix">${l.map(([x, n]) => html`<button class=${x === v ? 'pris' : ''} aria-pressed=${x === v} @click=${() => { f(x); dessiner(); }}>${n}</button>`)}</div>`;
  const vue = () => {
    const m = monde, p = m?.parcours, pente = Math.round(a.pente * 100), allure = 1000 / Math.max(0.3, a.vitesse) / 60, min = Math.floor(allure), sec = Math.floor((allure - min) * 60);
    return html`<div class="toile"></div><div class="noir ${noir ? 'oui' : ''}"></div>
      ${m && p ? html`<div class="essai-tete"><div class="panneau grand3d"><span class="chiffre">${virgule(7 + s / 1000, 2)}<small> km</small></span><span class="chiffre">${min}:${String(sec).padStart(2, '0')}<small> /km</small></span><span class="chiffre">${pente > 0 ? '+' : ''}${pente}<small> %</small></span><span class="chiffre">${Math.round(denivele)}<small> m D+</small></span></div></div>
        <div class="essai-etat">${a.course > 0.5 ? (pente < -7 ? 'Il déroule en descente' : 'Il court') : a.mains > 0.5 ? 'Il marche, mains sur les cuisses' : 'Il marche'}</div>
        <div class="essai-bas">${panneau ? html`<section class="panneau reglages">
          <div><b>Effort demandé</b>${boutons(EFFORTS.map((e, i) => [i, e.nom] as [number, string]), effort, x => { effort = x; })}</div>
          <div><label for="fat"><b>Fatigue</b> <span class="doux">${fatigue < 0.25 ? 'frais' : fatigue < 0.6 ? 'entamé' : fatigue < 0.85 ? 'dans le dur' : 'à bout'}</span></label><input id="fat" type="range" min="0" max="1" step="0.05" .value=${String(fatigue)} @input=${(e: Event) => { fatigue = +(e.target as HTMLInputElement).value; dessiner(); }}></div>
          <div><b>Moment</b>${boutons(Object.entries(AMBIANCES).map(([i, x]) => [i, x.nom] as [string, string]), moment, x => { moment = x; m.regler(AMBIANCES[x]); })}</div>
          <div><b>Aller à</b>${boutons([[30, 'Forêt'], [345, 'Alpage'], [545, 'Le raide'], [630, 'Crête'], [765, 'Descente']], -1, x => { s = x; m.couper(); })}</div>
          <div><b>Coureur</b>${boutons([[false, 'Homme'], [true, 'Femme']], femme, x => { femme = x; retenir(); void preparer(); })}</div>
          <div><b>Qualité</b> <span class="doux">${Math.round(m.ips)} images/s</span>${boutons(QUALITES, qualite, x => { qualite = x; retenir(); void preparer(); })}</div></section>` : nothing}
          <div class="rang"><button class="btn" @click=${fermer}>Retour au menu</button><button class="btn" @click=${() => { pause = !pause; dessiner(); }}>${pause ? 'Reprendre' : 'Pause'}</button><button class="btn" @click=${() => { panneau = !panneau; dessiner(); }}>${panneau ? 'Cacher les réglages' : 'Réglages'}</button></div></div>`
      : html`<div class="attente"><div class="panneau pile"><h2>${avis ? 'Pas de 3D ici' : 'On monte au départ'}</h2>${avis ? html`<p>${avis}</p><button class="btn or" @click=${() => { avis = ''; void preparer(); }}>Réessayer</button>` : html`<p class="doux">${quoi}…</p><div class="jauge"><i style="width:${Math.round(part * 100)}%"></i></div>`}<button class="lien" style="justify-self:start" @click=${fermer}>Retour au menu</button></div></div>`}`;
  };
  function dessiner() { render(vue(), boite); }
  const taille = () => monde?.taille(), touche = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); if (e.key === 'h') { panneau = !panneau; dessiner(); } };
  function fermer() { tour++; monde?.fermer(); monde = null; removeEventListener('resize', taille); removeEventListener('keydown', touche); boite.remove(); document.body.classList.remove('en3d'); quitter(); }
  addEventListener('resize', taille); addEventListener('keydown', touche); dessiner(); void preparer(); requestAnimationFrame(avancer);
}
