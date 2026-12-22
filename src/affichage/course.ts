import { html, nothing } from 'lit-html';
import { ALIMENTS } from '../donnees/materiel';
import { EFFORTS, longueurTotale, MoteurCourse, STYLES_DESCENTE, STYLES_MONTEE, terrain } from '../simulation/course';
import { chrono } from '../simulation/physio';
import type { Decisions } from '../simulation/types';
import { profil, NOM_PAYSAGE } from './dessins';
import { aller, jeu, nb } from './jeu';
import { ecrire } from './sauvegarde';
import { boutons, entreeDe } from './preparation';

const VITESSES = [{ id: '10', nom: 'Lent' }, { id: '22', nom: 'Normal' }, { id: '45', nom: 'Rapide' }];
let moteur: MoteurCourse | null = null, pause = false, vitesse = 22, image = 0, avant = 0, horloge = 0, brouillon: Decisions = {}, sortie = false, finir: (m: MoteurCourse) => void = () => {}, attente = 0;

/** Reconstruit la course à partir du journal : recharger la page ne fait rien perdre, ni rien effacer. */
export function lancer(f: (m: MoteurCourse) => void): void {
  const p = jeu.partie!; finir = f; pause = false; sortie = false; attente = 0;
  p.course ??= { t: 0, decisions: {} };
  moteur = new MoteurCourse(entreeDe(p.carriere));
  const j = p.course.decisions;
  while (moteur.etat.t < p.course.t && !moteur.etat.fini && !moteur.etat.abandon) {
    moteur.avancer(p.course.t - moteur.etat.t);
    const d = moteur.demande;
    if (!d) continue;
    if (!(d.cle in j)) break;
    moteur.repondre(Object.fromEntries(Object.entries(j).filter(([c]) => d.genre === 'section' ? c.endsWith(`:${d.index}`) && /^(effort|style|manger):/.test(c) : c === d.cle)));
  }
  horloge = moteur.etat.t;
  preparerBrouillon(); arreter(); avant = performance.now(); image = requestAnimationFrame(boucle);
}
export function arreter(): void { cancelAnimationFrame(image); image = 0; }
export const enCours = () => image !== 0;

function garder() { const p = jeu.partie!; if (moteur && p.course) { p.course = { t: moteur.etat.t, decisions: { ...moteur.decisions } }; ecrire(p); } }
/** Rien n'est coché d'avance : chaque étape se décide sur le moment. */
function preparerBrouillon() { const d = moteur?.demande; brouillon = d?.genre === 'section' ? { [`manger:${d.index}`]: 'rien' } : {}; }
const complet = (m: MoteurCourse) => { const i = m.demande!.index; return !!brouillon[`effort:${i}`] && (terrain(m.e.course.sections[i]) === 'plat' || !!brouillon[`style:${i}`]); };
let derniereSauvegarde = 0;
function boucle(t: number) {
  if (!moteur || !image) return;
  const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
  const m = moteur, e = m.etat;
  if (e.fini || e.abandon) { attente += dt; if (attente > 2.2) { arreter(); return finir(m); } }
  else if (!pause && !sortie && !m.demande) {
    // Le temps ralentit de lui-même pendant un creux et dans la dernière ligne droite.
    // Le moteur avance par pas de 20 m (plusieurs secondes) : l'horloge d'écran le suit sans jamais le dépasser d'un pas.
    horloge += dt * vitesse * (e.creux ? 0.65 : 1) * (m.total - e.d < 350 ? 0.45 : 1);
    if (horloge > e.t) m.avancer(horloge - e.t);
    if (m.demande) { preparerBrouillon(); garder(); }
    else if (t - derniereSauvegarde > 2500) { derniereSauvegarde = t; garder(); }
  }
  jeu.dessiner();
  image = requestAnimationFrame(boucle);
}
function repondre(r: Decisions) { horloge = moteur!.etat.t; moteur!.repondre(r); garder(); jeu.dessiner(); }

export function touche(ev: KeyboardEvent): void {
  if (!moteur || !image) return;
  if (ev.code === 'Space' && !(ev.target instanceof HTMLButtonElement)) { ev.preventDefault(); pause = !pause; }
  const n = Number(ev.key) - 1, d = moteur.demande;
  if (d && d.genre !== 'section' && d.options[n]) repondre({ [d.cle]: d.options[n].id });
  if (d?.genre === 'section') { if (EFFORTS[n]) brouillon[`effort:${d.index}`] = EFFORTS[n].id; if (ev.key === 'Enter' && complet(moteur) && !(ev.target instanceof HTMLButtonElement)) repondre(brouillon); }
}

function sensations(m: MoteurCourse): string {
  const e = m.etat, l: string[] = [];
  if (e.d < 100) return 'Les mains sur la montre. Le ventre qui papillonne.';
  l.push(e.part > 0.88 ? 'Souffle court, bouche ouverte.' : e.part > 0.77 ? 'Souffle fort, mais régulier.' : 'Souffle calme.');
  l.push(e.reserve < 0.15 ? 'Il ne reste presque rien.' : e.reserve < 0.35 ? 'Ça commence à tirer partout.' : e.reserve < 0.6 ? 'Les jambes travaillent.' : 'Les jambes répondent.');
  if (e.casse > 0.45) l.push('Chaque appui tape dans les cuisses.');
  if (e.sang < 0.5) l.push('Tête un peu vide.');
  if (e.estomac > 58) l.push('Le ventre ballotte.');
  if (e.froid > 28) l.push('Les doigts sont raides.');
  if (e.ampoule > 22) l.push('Ça chauffe au talon.');
  if (e.perteEau > 1.6) l.push('Bouche sèche.');
  return l.join(' ');
}

const decision = (m: MoteurCourse) => {
  const d = m.demande!;
  if (d.genre !== 'section') return html`<section class="panneau decision ${d.genre === 'creux' ? 'creux' : ''}"><div><h2>${d.titre}</h2><p style="font-size:19px">${d.texte}</p></div>
    <div class="cartes">${d.options.map((o, i) => html`<button class="carte" data-choix @click=${() => repondre({ [d.cle]: o.id })}><b>${i + 1}. ${o.nom}</b>${o.detail ? html`<span class="petit doux">${o.detail}</span>` : nothing}</button>`)}</div></section>`;
  const i = d.index, s = m.e.course.sections[i], t = terrain(s), dispo = ALIMENTS.filter(a => m.etat.aliments[a.id] > 0);
  const mettre = (c: string) => (id: string) => { brouillon[`${c}:${i}`] = id; jeu.dessiner(); };
  return html`<section class="panneau decision"><div><h2>Étape ${i + 1} : ${d.titre}</h2><p class="doux">${nb(s.longueur / 1000, 1)} km · ${s.denivele > 0 ? '+' : '−'}${Math.abs(s.denivele)} m · ${NOM_PAYSAGE[s.paysage]}. Ton choix vaut pour toute cette étape.</p>${i ? html`<p style="margin-top:6px">${sensations(m)} À ce rythme, arrivée vers <b>${chrono(Math.round(m.etat.t / m.avancement() / 60) * 60).slice(0, 4)}</b>. Il faut ${chrono(m.e.course.qualification).slice(0, 4)}.</p>` : nothing}</div>
    <div class="cartes efforts">${EFFORTS.map(e => html`<button class="carte ${brouillon[`effort:${i}`] === e.id ? 'pris' : ''}" aria-pressed=${brouillon[`effort:${i}`] === e.id} @click=${() => mettre('effort')(e.id)}><b>${e.nom}</b><span class="petit doux">${e.detail}</span></button>`)}</div>
    ${t === 'plat' ? nothing : html`<div class="rang"><span class="doux">${t === 'montee' ? 'Dans la montée' : 'Dans la descente'}</span>${boutons(t === 'montee' ? STYLES_MONTEE : STYLES_DESCENTE, brouillon[`style:${i}`], mettre('style'), 'Style')}</div>`}
    ${dispo.length ? html`<div class="rang"><span class="doux">Manger maintenant</span>${boutons([{ id: 'rien', nom: 'Rien' }, ...dispo], brouillon[`manger:${i}`], mettre('manger'), 'Manger')}</div>` : nothing}
    <div class="rang entre"><span class="petit doux">${complet(m) ? '' : t === 'plat' ? 'Choisis ton allure.' : 'Choisis ton allure et ta façon de courir.'}</span><button class="btn or" data-valider ?disabled=${!complet(m)} @click=${() => repondre(brouillon)}>${i ? 'Continuer' : 'Partir'}</button></div></section>`;
};

export const ecranCourse = () => {
  const m = moteur;
  if (!m) return nothing;
  const e = m.etat, c = m.e.course, s = c.sections[e.section];
  const fige = !!m.demande || e.fini || !!e.abandon, retard = fige ? 0 : Math.max(0, e.t - horloge), t = e.t - retard, d = Math.max(0, e.d - Math.min(20, retard * e.vitesse));
  const fil = m.messages.slice(-5).reverse();
  return html`<div class="voile ${e.creux ? 'la' : ''}"></div><div class="course">
    <header class="tete">
      <div class="panneau pile" style="gap:3px"><h3>${s.nom}</h3><p class="doux">${Math.round(e.altitude)} m · ${m.e.meteo.temperature} °C${m.e.meteo.pluie ? ', pluie' : ''}</p><p class="doux">${e.marche ? 'Tu marches' : 'Tu cours'} à <span class="chiffre">${nb(e.vitesse * 3.6, 1)}</span> km/h</p></div>
      <div class="panneau grand"><div class="etiquette">${nb(d / 1000, 1)} km sur ${nb(longueurTotale(c) / 1000, 1)}</div><div class="chiffre">${chrono(t)}</div><div class="doux petit">À battre : ${chrono(c.qualification)}</div></div>
      <div class="panneau pile" style="gap:3px;text-align:right"><h3>${m.place()}e <span class="doux">sur ${c.peloton.taille}</span></h3><p class="doux">Eau : ${Math.round(e.eau)} mL</p><p class="doux">${ALIMENTS.filter(a => e.aliments[a.id]).map(a => `${e.aliments[a.id]} ${a.nom.toLowerCase()}`).join(', ') || 'Plus rien à manger'}</p></div>
    </header>
    <section class="panneau">${profil(c, { d, actif: e.section, tenue: m.e.coureur.tenue, hauteur: m.demande?.genre === 'section' ? 130 : 170 })}</section>
    <div class="bas"><section class="panneau fil" aria-live="polite">${fil.map(x => html`<p class=${x.ton}>${x.texte}${x.km > 0.05 ? html` <small>km ${nb(x.km, 1)}</small>` : nothing}</p>`)}</section>
      ${m.demande ? decision(m) : html`<section class="panneau pile"><h3>${e.fini ? 'L’arche. C’est fait.' : e.abandon ? 'La course s’arrête ici.' : 'Ce que tu ressens'}</h3><p style="font-size:19px">${sensations(m)}</p>
        <div class="rang entre">${boutons(VITESSES, String(vitesse), id => { vitesse = +id; }, 'Vitesse du temps')}<div class="rang"><button class="btn" @click=${() => { pause = !pause; }}>${pause ? 'Reprendre' : 'Pause'}</button><button class="lien" @click=${() => { garder(); aller('menu'); }}>Menu</button><button class="lien" @click=${() => { sortie = true; }}>Abandonner</button></div></div></section>`}</div></div>
    ${sortie ? html`<div class="modale"><div class="panneau" role="dialog" aria-modal="true"><h2>S’arrêter là ?</h2><p class="dit">Aucune honte à rendre un dossard. Mais la course ne sera pas validée, et un coup de mou finit souvent par passer.</p><div class="rang"><button class="btn or" @click=${() => { sortie = false; }}>Repartir</button><button class="btn" @click=${() => { sortie = false; m.abandonner(); }}>Rendre le dossard</button></div></div></div>` : nothing}`;
};
