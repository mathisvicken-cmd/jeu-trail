import { html, nothing } from 'lit-html';
import { ALIMENTS } from '../donnees/materiel';
import { EFFORTS, longueurTotale, MoteurCourse, pente, STYLES_DESCENTE, STYLES_MONTEE, terrain } from '../simulation/course';
import { chrono } from '../simulation/physio';
import type { Decisions } from '../simulation/types';
import { profil, NOM_PAYSAGE } from './dessins';
import { aller, jeu, nb } from './jeu';
import type { Direct } from '../rendu3d/direct';
/** Mètres de lancée avant la ligne de départ, dans le décor. Même valeur que `ELAN` de `direct.ts`, sans charger la 3D. */
const ELAN = 26;
import { QUALITES, reglages, retenir } from './reglages';
import { ecrire } from './sauvegarde';
import { boutons, entreeDe } from './preparation';

const VITESSES = [{ id: '10', nom: 'Lent' }, { id: '22', nom: 'Normal' }, { id: '45', nom: 'Rapide' }];
let moteur: MoteurCourse | null = null, pause = false, vitesse = 22, image = 0, avant = 0, horloge = 0, brouillon: Decisions = {}, sortie = false, finir: (m: MoteurCourse) => void = () => {}, attente = 0;
/** La course en 3D : chargée au départ, et jamais indispensable. Sans elle, la carte prend le relais. */
let direct: Direct | null = null, scene: HTMLElement | null = null, detacher = () => {}, vue: 'carte' | 'charge' | 'direct' = 'carte', part = 0, quoi = '', noir = false, tour = 0, avisVue = '', cle = '', outils = false, dessin = 0, temps0 = 0;
const RYTHMES = [{ id: '1', nom: 'Naturel' }, { id: '1.6', nom: 'Pressé' }];
async function ouvrir3d() {
  fermer3d(); if (reglages.q === 'sans' || !moteur) return; const n = ++tour, m = moteur; vue = 'charge'; part = 0; quoi = 'Chargement'; avisVue = '';
  scene = document.createElement('div'); scene.className = 'scene3d'; const c = document.createElement('canvas'); nuage = document.createElement('div'); nuage.className = 'nuage'; scene.append(c, nuage); document.body.append(scene); document.body.classList.add('en3d'); jeu.dessiner(); let d: Direct | null = null;
  try {
    const { Direct } = await import('../rendu3d/direct'), { commander } = await import('../rendu3d/commandes'); if (n !== tour) return; d = new Direct(c, reglages.q, m); c.addEventListener('webglcontextlost', () => { if (n === tour) echec(); });
    await d.charger((p, q) => { if (n === tour) { part = p; quoi = q; jeu.dessiner(); } }); if (n !== tour) { d.fermer(); return; }
    if (import.meta.env.DEV) (window as unknown as { direct: Direct }).direct = d; direct = d; detacher = commander(scene, () => direct?.monde ?? null); vue = 'direct'; temps0 = performance.now(); avant = temps0; jeu.dessiner();
  } catch (e) { console.error(e); if (n === tour) { echec(); } }
}
function echec() { fermer3d(); avisVue = 'La 3D n’a pas pu s’afficher ici. La course continue sur la carte.'; if (moteur) horloge = moteur.etat.t; jeu.dessiner(); }
function fermer3d() { tour++; detacher(); detacher = () => {}; direct?.fermer(); direct = null; scene?.remove(); scene = null; vue = 'carte'; noir = false; document.body.classList.remove('en3d', 'mou'); }
addEventListener('resize', () => direct?.monde.taille());
/** Fondu au noir, le temps de sauter quelques minutes. */
function fondu(pendant: () => void) { if (noir) return; const n = tour; noir = true; jeu.dessiner(); setTimeout(() => { if (n !== tour) return; pendant(); setTimeout(() => { if (n === tour) { noir = false; jeu.dessiner(); } }, 250); }, 520); }
/** S'envole tout de suite vers le prochain moment. */
function sauter() { if (direct?.partir()) { outils = false; garder(); } jeu.dessiner(); }
/** La question à l'écran. En 3D, elle attend que le coureur y soit. */
const posee = (m: MoteurCourse) => (direct?.occupe ? null : m.demande);
let nuage: HTMLElement | null = null;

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
  preparerBrouillon(); arreter(); avant = performance.now(); cle = moteur.demande?.cle ?? ''; image = requestAnimationFrame(boucle); void ouvrir3d();
}
export function arreter(): void { cancelAnimationFrame(image); image = 0; fermer3d(); }
export const enCours = () => image !== 0;

function garder() { const p = jeu.partie!; if (moteur && p.course) { p.course = { t: moteur.etat.t, decisions: { ...moteur.decisions } }; ecrire(p); } }
/** Rien n'est coché d'avance : chaque étape se décide sur le moment. */
function preparerBrouillon() { const d = moteur?.demande; brouillon = d?.genre === 'section' ? { [`manger:${d.index}`]: 'rien' } : {}; }
const complet = (m: MoteurCourse) => { const i = m.demande!.index; return !!brouillon[`effort:${i}`] && (terrain(m.e.course.sections[i]) === 'plat' || !!brouillon[`style:${i}`]); };
let derniereSauvegarde = 0;
function boucle(t: number) {
  if (!moteur || !image) return;
  const dt = Math.max(0, Math.min(0.25, (t - avant) / 1000)); avant = t;
  const m = moteur, e = m.etat;
  if (vue === 'charge') { image = requestAnimationFrame(boucle); return; }
  if (direct) {
    const chutes = e.chutes, vrai = Math.min(0.25, dt), q = posee(m); direct.monde.marge = q ? (q.genre === 'section' ? 0.5 : 0.34) : 0; if (!document.hidden) direct.image(vrai, { pause: pause || sortie, rythme: reglages.rythme }); if (nuage) nuage.style.opacity = String(direct.voile);
    document.body.classList.toggle('mou', !!e.creux); if (e.chutes > chutes && !direct.enVol) fondu(() => {});
    if (direct.arrive || (e.abandon && !direct.enVol)) { attente += dt; if (attente > (e.fini ? 7.5 : 3)) { arreter(); return finir(m); } }
    const nouvelle = posee(m)?.cle ?? ''; if (nouvelle !== cle) { cle = nouvelle; if (cle) { preparerBrouillon(); garder(); dessin = 0; } } else if (!nouvelle && t - derniereSauvegarde > 2500) { derniereSauvegarde = t; garder(); }
    if (t - dessin > 110) { dessin = t; jeu.dessiner(); }
    image = requestAnimationFrame(boucle); return;
  }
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
function repondre(r: Decisions) { const m = moteur!, t = m.etat.t; horloge = t; m.repondre(r); garder(); jeu.dessiner(); if (direct && m.etat.t - t > 24) fondu(() => {}); }

export function touche(ev: KeyboardEvent): void {
  if (!moteur || !image || vue === 'charge') return;
  if (ev.code === 'Space' && !(ev.target instanceof HTMLButtonElement)) { ev.preventDefault(); pause = !pause; }
  const n = Number(ev.key) - 1, d = posee(moteur);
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

const abandon = (m: MoteurCourse) => sortie ? html`<div class="modale"><div class="panneau" role="dialog" aria-modal="true"><h2>S’arrêter là ?</h2><p class="dit">Aucune honte à rendre un dossard. Mais la course ne sera pas validée, et un coup de mou finit souvent par passer.</p><div class="rang"><button class="btn or" @click=${() => { sortie = false; }}>Repartir</button><button class="btn" @click=${() => { sortie = false; m.abandonner(); }}>Rendre le dossard</button></div></div></div>` : nothing;
const changer = (q: string) => { reglages.q = q as typeof reglages.q; retenir(); outils = false; if (q === 'sans') { fermer3d(); horloge = moteur!.etat.t; } else void ouvrir3d(); jeu.dessiner(); };
const affichage = () => html`<div class="rang"><span class="doux">Image</span>${boutons(QUALITES, reglages.q, changer, 'Qualité de l’image')}</div>`;

/** L'habillage de la course en 3D : le moins de texte possible, l'image d'abord. */
const ecranDirect = (m: MoteurCourse) => {
  const c = m.e.course, e = m.etat;
  if (!direct) return html`<div class="attente"><div class="panneau pile"><h2>${c.nom}</h2><p class="doux">${quoi}…</p><div class="jauge"><i style="width:${Math.round(part * 100)}%"></i></div><button class="lien" style="justify-self:start" @click=${() => changer('sans')}>Courir sur la carte, sans 3D</button></div></div>`;
  const d = Math.min(m.total, direct.d), demande = posee(m), fini = direct.arrive, vol = direct.enVol, H = direct.monde.parcours, alt = c.altitudeDepart + H.lire(H.h, ELAN + d) - H.lire(H.h, ELAN); let ou = 0, reste = d; while (ou < c.sections.length - 1 && reste >= c.sections[ou].longueur) reste -= c.sections[ou++].longueur;
  const s = c.sections[ou], fil = m.messages.filter(x => e.t - x.t < 420).slice(-2).reverse(), pe = Math.round((demande || fini || vol ? 0 : pente(c, ou, reste)) * 100);
  return html`<div class="voile ${e.creux ? 'la' : ''}"></div><div class="noir ${noir ? 'oui' : ''}"></div><div class="direct ${demande ? 'choisit' : ''}">
    <header class="tete"><div class="panneau pile serre"><h3>${s.nom}</h3><p class="doux">${Math.round(alt)} m${pe ? ` · ${pe > 0 ? '+' : '−'}${Math.abs(pe)} %` : ''} · ${m.e.meteo.temperature} °C</p><p class="doux">${demande || fini ? nothing : vol ? 'Le sentier défile' : html`${e.marche ? 'Tu marches' : 'Tu cours'} à <span class="chiffre">${nb(e.vitesse * 3.6, 1)}</span> km/h`}</p></div>
      <div class="panneau cadran"><div class="rang"><span class="chiffre">${nb(d / 1000, 1)}<small> km sur ${nb(m.total / 1000, 1)}</small></span><span class="chiffre">${chrono(direct.t)}</span><span class="chiffre">${m.place()}<small>e sur ${c.peloton.taille}</small></span></div>${profil(c, { d, actif: ou, tenue: m.e.coureur.tenue, hauteur: 96 })}</div>
      <div class="panneau pile serre" style="text-align:right"><p class="doux">À battre : ${chrono(c.qualification)}</p><p class="doux">Eau : ${Math.round(e.eau)} mL</p><p class="doux">${ALIMENTS.filter(a => e.aliments[a.id]).map(a => `${e.aliments[a.id]} ${a.nom.toLowerCase()}`).join(', ') || 'Plus rien à manger'}</p></div></header>
    ${demande ? decision(m) : html`<div class="pied"><section class="fil" aria-live="polite">${fil.map(x => html`<p class=${x.ton}>${x.texte}</p>`)}${fini || e.abandon || vol ? nothing : html`<p class="ressenti">${sensations(m)}</p>`}</section>
      ${fini ? html`<h2 class="arche">L’arche. C’est fait.</h2>` : e.abandon && !vol ? html`<h2 class="arche">La course s’arrête ici.</h2>` : html`<div class="outils">${outils || pause ? html`<div class="panneau pile"><div class="rang"><span class="doux">Rythme</span>${boutons(RYTHMES, String(reglages.rythme), id => { reglages.rythme = +id; retenir(); jeu.dessiner(); }, 'Rythme')}</div>${affichage()}<p class="petit doux">${Math.round(direct.monde.ips)} images par seconde. Le parcours est à taille réelle. On joue les moments qui comptent ; entre deux, tu le survoles.</p><div class="rang"><button class="lien" @click=${() => { garder(); aller('menu'); }}>Menu</button><button class="lien" @click=${() => { sortie = true; jeu.dessiner(); }}>Abandonner</button></div></div>` : nothing}
        <div class="rang"><button class="btn" @click=${() => { pause = !pause; outils = false; jeu.dessiner(); }}>${pause ? 'Reprendre' : 'Pause'}</button><button class="btn" @click=${sauter} ?disabled=${pause || direct.occupe || m.total - e.d < 170}>Moment suivant</button><button class="btn" aria-expanded=${outils} @click=${() => { outils = !outils; jeu.dessiner(); }}>Réglages</button></div></div>`}</div>`}
    ${(performance.now() - temps0 < 30000 && !demande && !fini && !vol) || pause ? html`<p class="aide">Glisse la souris pour tourner la caméra. Molette : plus près ou plus loin. V : regarder derrière. C : revenir.</p>` : nothing}${reglages.ips ? html`<p class="ips chiffre">${Math.round(direct.monde.ips)} images/s</p>` : nothing}</div>${abandon(m)}`;
};

export const ecranCourse = () => {
  const m = moteur;
  if (!m) return nothing;
  if (vue !== 'carte') return ecranDirect(m);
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
        <div class="rang entre">${boutons(VITESSES, String(vitesse), id => { vitesse = +id; }, 'Vitesse du temps')}<div class="rang"><button class="btn" @click=${() => { pause = !pause; }}>${pause ? 'Reprendre' : 'Pause'}</button><button class="lien" @click=${() => { garder(); aller('menu'); }}>Menu</button><button class="lien" @click=${() => { sortie = true; }}>Abandonner</button></div></div>${affichage()}</section>`}</div></div>
    ${abandon(m)}${avisVue ? html`<p class="avis3d" role="status">${avisVue}</p>` : nothing}`;
};
