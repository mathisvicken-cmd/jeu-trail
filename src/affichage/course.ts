import { html, nothing } from 'lit-html';
import { keyed } from 'lit-html/directives/keyed.js';
import { ref } from 'lit-html/directives/ref.js';
import { ALIMENTS } from '../donnees/materiel';
import { EFFORTS, longueurTotale, MoteurCourse, pente, STYLES_DESCENTE, STYLES_MONTEE, terrain } from '../simulation/course';
import { chrono } from '../simulation/physio';
import type { Decisions } from '../simulation/types';
import { profil, NOM_PAYSAGE } from './dessins';
import { aller, garder as sauver, jeu, nb } from './jeu';
import type { Direct } from '../rendu3d/direct';
/** Mètres de lancée avant la ligne de départ, dans le décor. Même valeur que `ELAN` de `direct.ts`, sans charger la 3D. */
const ELAN = 26;
import { ambianceEcran, Oreilles } from './ambiance';
import { icone } from './icones';
import { QUALITES, STYLES, reglages, retenir } from './reglages';
import { boutons, entreeDe, rangee } from './preparation';
import { musique, volume } from './sons';
import { classement, type Ligne } from '../simulation/rival';
import { compter, Dialogues, parole, chut } from './voix';

const VITESSES = [{ id: '10', nom: 'Lent' }, { id: '22', nom: 'Normal' }, { id: '45', nom: 'Rapide' }];
let moteur: MoteurCourse | null = null, pause = false, vitesse = 22, image = 0, avant = 0, horloge = 0, brouillon: Decisions = {}, sortie = false, finir: (m: MoteurCourse) => void = () => {}, attente = 0;
/** La course en 3D : chargée au départ, et jamais indispensable. Sans elle, la carte prend le relais. */
let direct: Direct | null = null, scene: HTMLElement | null = null, detacher = () => {}, vue: 'carte' | 'charge' | 'direct' = 'carte', part = 0, quoi = '', tour = 0, avisVue = '', cle = '', outils = false, dessin = 0, temps0 = 0, mou = 0, oreilles: Oreilles | null = null, dialogues: Dialogues | null = null, pris = '';
const RYTHMES = [{ id: '1', nom: 'Naturel' }, { id: '1.6', nom: 'Pressé' }];
async function ouvrir3d() {
  fermer3d(); if (reglages.q === 'sans' || !moteur) return; const n = ++tour, m = moteur; vue = 'charge'; part = 0; quoi = 'Chargement'; avisVue = '';
  scene = document.createElement('div'); scene.className = 'scene3d'; scene.style.backgroundImage = `url(${import.meta.env.BASE_URL}fonds/${m.e.course.id}.webp)`; const c = document.createElement('canvas'); scene.append(c); document.body.append(scene); document.body.classList.add('en3d'); jeu.dessiner(); let d: Direct | null = null;
  try {
    const { Direct } = await import('../rendu3d/direct'), { commander } = await import('../rendu3d/commandes'); if (n !== tour) return; d = new Direct(c, reglages.q, m); { const k = jeu.partie?.carriere, force = import.meta.env.DEV && location.search.includes('histoire'); d.adieu = m.e.course.id === 'melezes' && (!k?.libre || force); d.histoire = d.adieu && (k?.tentative ?? 1) <= 1; } c.addEventListener('webglcontextlost', () => { if (n === tour) echec(); });
    await d.charger((p, q) => { if (n === tour) { part = p; quoi = q; jeu.dessiner(); } }); if (n !== tour) { d.fermer(); return; }
    if (import.meta.env.DEV) (window as unknown as { direct: Direct }).direct = d; direct = d; detacher = commander(scene, () => direct?.monde ?? null); oreilles = new Oreilles(d, m); dialogues = new Dialogues(d, m); scene.classList.add('prete'); vue = 'direct'; temps0 = performance.now(); avant = temps0; jeu.dessiner();
  } catch (e) { console.error(e); if (n === tour) { echec(); } }
}
function echec() { fermer3d(); avisVue = 'La 3D n’a pas pu s’afficher ici. La course continue sur la carte.'; if (moteur) horloge = moteur.etat.t; jeu.dessiner(); const dit = avisVue; setTimeout(() => { if (avisVue === dit) { avisVue = ''; jeu.dessiner(); } }, 6000); }
function fermer3d() { tour++; oreilles?.fermer(); oreilles = null; dialogues?.fermer(); dialogues = null; detacher(); detacher = () => {}; direct?.fermer(); direct = null; scene?.remove(); scene = null; vue = 'carte'; document.body.classList.remove('en3d', 'mou'); }
addEventListener('resize', () => direct?.monde.taille());
/** S'envole tout de suite vers le prochain moment. */
function sauter() { if (direct?.partir()) { outils = false; garder(); } jeu.dessiner(); }
/** La question à l'écran. En 3D, elle attend que le coureur y soit. */
const posee = (m: MoteurCourse) => (direct?.occupe ? null : m.demande);

/** Reconstruit la course à partir du journal : recharger la page ne fait rien perdre, ni rien effacer. */
export function lancer(f: (m: MoteurCourse) => void): void {
  const p = jeu.partie!; finir = f; pause = false; sortie = false; attente = 0;
  p.course ??= { t: 0, decisions: {} };
  moteur = new MoteurCourse(entreeDe(p.carriere));
  const j = p.course.decisions;
  moteur.rejouer(j);
  while (moteur.etat.t < p.course.t && !moteur.etat.fini && !moteur.etat.abandon) {
    moteur.avancer(p.course.t - moteur.etat.t);
    const d = moteur.demande;
    if (!d) continue;
    if (!(d.cle in j)) break;
    moteur.repondre(Object.fromEntries(Object.entries(j).filter(([c]) => d.genre === 'section' ? c.endsWith(`:${d.index}`) && /^(effort|style|manger):/.test(c) : c === d.cle)));
  }
  horloge = moteur.etat.t;
  preparerBrouillon(); arreter(); ambianceEcran('jeu', 'course'); pris = ''; avant = performance.now(); cle = moteur.demande?.cle ?? ''; image = requestAnimationFrame(boucle); void ouvrir3d();
}
export function arreter(): void { cancelAnimationFrame(image); image = 0; fermer3d(); }
export const enCours = () => image !== 0;

function garder() { const p = jeu.partie!; if (moteur && p.course) { p.course = { t: moteur.etat.t, decisions: { ...moteur.decisions } }; sauver(); } }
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
    const vrai = Math.min(0.25, dt), q = posee(m); direct.monde.marge = q ? (q.genre === 'section' ? 0.5 : 0.34) : 0; if (!document.hidden) direct.image(vrai, { pause: pause || sortie, rythme: reglages.rythme }); oreilles?.maj(vrai, pause || sortie, !!q); dialogues?.maj(vrai, pause || sortie, pris ? null : q);
    { const g = e.creux ? (e.creux.repondu ? 0.55 + 0.45 * Math.min(1, e.creux.reste / 400) - 0.45 * (direct.tenir?.quoi === 'souffle' ? direct.tenir.score : 0) : 1) : 0; mou += (Math.max(0, g) - mou) * (1 - Math.exp(-1.1 * vrai)); document.body.classList.toggle('mou', mou > 0.02); document.body.style.setProperty('--mou', mou.toFixed(2)); }
    if (direct.arrive ? direct.accueilli : e.abandon && !direct.enVol) { attente += dt; if (attente > (e.fini ? 4 : 3)) { arreter(); return finir(m); } }
    const nouvelle = posee(m)?.cle ?? ''; if (nouvelle !== cle) { cle = nouvelle; if (cle) { preparerBrouillon(); garder(); dessin = 0; } } else if (!nouvelle && t - derniereSauvegarde > 2500) { derniereSauvegarde = t; garder(); }
    if (t - dessin > (direct.tenir ? 30 : 110)) { dessin = t; jeu.dessiner(); }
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
/** La carte choisie s'enfonce, les autres tombent, puis seulement la réponse part : on voit ce qu'on a choisi. */
function repondre(r: Decisions, id = 'ok') {
  // Au départ, le speaker compte ; on s'élance sur « Partez ».
  if (pris) return; const m = moteur!, q = m.demande?.cle, attendre = direct && m.etat.d === 0 && m.demande?.genre === 'section' ? compter() : 0; pris = id; jeu.dessiner();
  setTimeout(() => { pris = ''; if (m !== moteur || !image || m.demande?.cle !== q) return; horloge = m.etat.t; const effort = m.demande?.genre === 'section' ? r[`effort:${m.demande.index}`] : '', mange = !!effort && (r[`manger:${m.demande!.index}`] ?? 'rien') !== 'rien'; if (direct) direct.repondre(r); else m.repondre(r); if (effort) dialogues?.etape(effort, mange); garder(); jeu.dessiner(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? attendre : Math.max(attendre, 340));
}
/** Allure en minutes et secondes au kilomètre, comme sur une montre. */
const allure = (s: number) => (s > 0 && s < 3600 ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : '–:––');

/** On relâche : le souffle repart. */
addEventListener('keyup', e => { if (e.code === 'Space' || e.key.startsWith('Arrow')) direct?.tenir?.relache(); }); addEventListener('pointerup', () => direct?.tenir?.relache()); addEventListener('blur', () => direct?.tenir?.relache());
export function touche(ev: KeyboardEvent): void {
  if (!moteur || !image || vue === 'charge') return;
  // Un effort à tenir passe avant tout : les touches lui appartiennent.
  const T = direct?.tenir; if (T && !pause && (ev.code === 'Space' || ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) { ev.preventDefault(); if (!ev.repeat) T.appui(ev.key === 'ArrowLeft' ? 'gauche' : ev.key === 'ArrowRight' ? 'droite' : 'espace'); return; }
  if (ev.code === 'Space' && !(ev.target instanceof HTMLButtonElement)) { ev.preventDefault(); pause = !pause; }
  if (ev.key === 'm' || ev.key === 'M') { volume(reglages.son ? 0 : 0.8); retenir(); jeu.dessiner(); return; }
  const n = Number(ev.key) - 1, d = posee(moteur);
  if (d && d.genre !== 'section' && d.options[n]) repondre({ [d.cle]: d.options[n].id }, d.options[n].id);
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
  const d = m.demande!, etat = (id: string) => (pris ? (pris === id ? 'parti pris' : 'tombe') : '');
  if (d.genre !== 'section') return keyed(d.cle, html`<section class="decision question ${d.genre === 'creux' ? 'creux' : ''} ${pris ? 'sort' : ''}">${d.genre === 'ravito' ? html`<div class="panneau cote"><div><h2>${d.titre}</h2><p>${d.texte}</p></div>${tableau(rangs(m))}</div>` : html`<div class="panneau"><h2>${d.titre}</h2><p>${d.texte}</p></div>`}
    <div class="bibs trois-col" data-n=${d.options.length} style="--n:${rangee(d.options.length)}">${d.options.map((o, i) => html`<button class="bib ${etat(o.id)}" data-choix data-son="page" @click=${() => repondre({ [d.cle]: o.id }, o.id)}><u class="numero">${i + 1}</u><b>${o.nom}</b>${o.detail ? html`<small>${o.detail}</small>` : nothing}</button>`)}</div></section>`);
  const i = d.index, s = m.e.course.sections[i], t = terrain(s), dispo = ALIMENTS.filter(a => m.etat.aliments[a.id] > 0), prevu = i ? Math.round(m.etat.t / m.avancement() / 60) * 60 : 0;
  const mettre = (c: string) => (id: string) => { brouillon[`${c}:${i}`] = id; jeu.dessiner(); };
  return keyed(d.cle, html`<section class="decision etape ${pris ? 'sort' : ''}"><div class="panneau rang entre"><div><h2>${d.titre}</h2><p class="etiquettes"><span>${nb(s.longueur / 1000, 1)} km</span><span>${s.denivele > 0 ? '+' : '−'}${Math.abs(s.denivele)} m</span><span>${NOM_PAYSAGE[s.paysage]}</span></p></div>
      ${i ? html`<div class="prevision"><span>À ce rythme</span><b class=${prevu > m.e.course.qualification ? 'mal' : 'bien'}>${chrono(prevu).slice(0, 4)}</b><span>à battre ${chrono(m.e.course.qualification).slice(0, 4)}</span></div>` : nothing}${direct ? html`<div class="trace">${profil(m.e.course, { d: m.etat.d, actif: i, tenue: m.e.coureur.tenue, hauteur: 70 })}</div>` : nothing}${i ? html`<p class="corps">${sensations(m)}</p>` : nothing}</div>
    <div class="bibs efforts">${EFFORTS.map((e, n) => html`<button class="bib ${brouillon[`effort:${i}`] === e.id ? 'pris' : ''}" data-effort=${e.id} aria-pressed=${brouillon[`effort:${i}`] === e.id} @click=${() => mettre('effort')(e.id)}><span class="dose">${EFFORTS.map((_, k) => html`<u class=${k <= n ? 'oui' : ''}></u>`)}</span><b>${e.nom}</b><small>${e.detail}</small></button>`)}</div>
    <div class="panneau rang entre reste">${t === 'plat' ? nothing : html`<div class="rang"><span>${icone(t)}${t === 'montee' ? 'Montée' : 'Descente'}</span>${boutons(t === 'montee' ? STYLES_MONTEE : STYLES_DESCENTE, brouillon[`style:${i}`], mettre('style'), 'Style')}</div>`}
      ${dispo.length ? html`<div class="rang"><span>${icone('repas')}Manger</span>${boutons([{ id: 'rien', nom: 'Rien' }, ...dispo], brouillon[`manger:${i}`], mettre('manger'), 'Manger')}</div>` : nothing}
      <button class="btn or" data-valider ?disabled=${!complet(m)} title=${complet(m) ? '' : t === 'plat' ? 'Choisis ton allure.' : 'Choisis ton allure et ta façon de courir.'} @click=${() => repondre(brouillon)}>${i ? 'Continuer' : 'Partir'}</button></div></section>`);
};

const abandon = (m: MoteurCourse) => sortie ? html`<div class="modale"><div class="panneau" role="dialog" aria-modal="true"><h2>S’arrêter là ?</h2><p class="dit">Aucune honte à rendre un dossard. Mais la course ne sera pas validée, et un coup de mou finit souvent par passer.</p><div class="rang"><button class="btn or" @click=${() => { sortie = false; }}>Repartir</button><button class="btn" @click=${() => { sortie = false; m.abandonner(); }}>Rendre le dossard</button></div></div></div>` : nothing;
const changer = (q: string) => { reglages.q = q as typeof reglages.q; retenir(); outils = false; if (q === 'sans') { fermer3d(); horloge = moteur!.etat.t; } else void ouvrir3d(); jeu.dessiner(); };
const affichage = () => html`<div class="rang son"><span class="doux">Son</span><input type="range" min="0" max="1" step="0.05" aria-label="Volume" .value=${String(reglages.son)} @input=${(e: Event) => { volume(+(e.target as HTMLInputElement).value); retenir(); }}><label class="case"><input type="checkbox" .checked=${reglages.voix} @change=${(e: Event) => { reglages.voix = (e.target as HTMLInputElement).checked; if (!reglages.voix) chut(); retenir(); }}>Voix</label><label class="case"><input type="checkbox" .checked=${reglages.musique} @change=${(e: Event) => { reglages.musique = (e.target as HTMLInputElement).checked; if (!reglages.musique) musique(null); retenir(); }}>Musique</label><label class="case" title="Tenir le souffle, relancer, sprinter au clavier"><input type="checkbox" .checked=${reglages.tenir} @change=${(e: Event) => { reglages.tenir = (e.target as HTMLInputElement).checked; retenir(); }}>Efforts au clavier</label></div><div class="rang"><span class="doux">Image</span>${boutons(QUALITES, reglages.q, changer, 'Qualité de l’image')}</div>${reglages.q === 'sans' ? nothing : html`<div class="rang"><span class="doux">Style</span>${boutons(STYLES, reglages.style, id => { if (id === reglages.style) return; reglages.style = id; retenir(); outils = false; { const u = new URL(location.href); if (u.searchParams.has('style')) { u.searchParams.delete('style'); history.replaceState(null, '', u); } } void ouvrir3d(); jeu.dessiner(); }, 'Style de l’image')}</div>`}`;

/** L'habillage de la course en 3D : le moins de texte possible, l'image d'abord. */
const ecranDirect = (m: MoteurCourse) => {
  const c = m.e.course, e = m.etat;
  if (!direct) return html`<div class="attente"><div class="panneau pile depart"><h2>${c.nom}</h2><p class="doux">${quoi}…</p><div class="jauge"><i style="width:${Math.round(part * 100)}%"></i></div><button class="lien" style="justify-self:start" @click=${() => changer('sans')}>Courir sur la carte, sans 3D</button></div></div>`;
  const d = Math.min(m.total, direct.d), demande = posee(m), fini = direct.arrive, vol = direct.enVol, H = direct.monde.parcours, alt = c.altitudeDepart + H.lire(H.h, ELAN + d) - H.lire(H.h, ELAN); let ou = 0, reste = d; while (ou < c.sections.length - 1 && reste >= c.sections[ou].longueur) reste -= c.sections[ou++].longueur;
  const s = c.sections[ou], pe = Math.round((demande || fini || vol ? 0 : pente(c, ou, reste)) * 100), dit = m.messages.at(-1), recent = dit && dit !== lu.x ? (lu = { x: dit, t: performance.now() }) : lu, montre = recent.x && performance.now() - recent.t < 5200 && !fini && !parole && !direct.tenir ? recent.x : null, cherche = outils || pause;
  const place = demande && !e.d ? 0 : m.place(), ec = Math.round(direct.duel.ecart), rival = direct.duel.connu && !fini; if (place !== rang.n) { rang = { sens: rang.n && place ? (place < rang.n ? 'gagne' : 'perd') : '', n: place, t: performance.now() }; }
  return html`<div class="voile ${e.creux ? 'la' : ''}"></div><div class="direct ${demande ? 'choisit' : ''}">
    <header class="fin-tete"><div class="mesures"><span class="chiffre">${nb(d / 1000, 1)}<small> km</small></span><span class="chiffre">${chrono(direct.t)}</span>${place && e.d > 300 ? keyed(rang.t, html`<span class="chiffre place ${rang.sens}">${place}<small>e sur ${c.peloton.taille}</small></span>`) : nothing}${rival ? keyed(ec < 0, html`<span class="chiffre lui ${ec < 0 ? 'devant' : 'derriere'}"><b>118</b>${Math.abs(ec) < 1 ? html`<small> à côté de toi</small>` : html` ${Math.abs(ec)}<small> s ${ec < 0 ? 'devant' : 'derrière'}</small>`}</span>`) : nothing}</div></header>
    ${demande ? decision(m) : html`<div class="pied"><section class="fil" aria-live="polite">${montre ? keyed(recent.t, html`<p class=${montre.ton}>${montre.texte}</p>`) : nothing}</section>
      ${fini ? html`<div class="outils"><div class="rang"><button class="btn petit-btn" @click=${() => { direct?.passer(); attente = 9; }}>${icone('suivant')}Voir mon résultat</button></div></div>${direct.monde.titre ? html`<p class="mystere">${direct.monde.titre}</p>` : nothing}` : direct.scene ? html`<div class="outils"><div class="rang"><button class="btn petit-btn" data-passer @click=${() => { chut(); direct?.finScene(); jeu.dessiner(); }}>${icone('suivant')}Passer</button></div></div>` : e.abandon && !vol ? html`<h2 class="arche">La course s’arrête ici.</h2>` : html`<div class="outils">${cherche ? html`<div class="panneau pile carte-pause"><h3>${s.nom}</h3><p class="doux">${Math.round(alt)} m${pe ? ` · ${pe > 0 ? '+' : '−'}${Math.abs(pe)} %` : ''} · ${m.e.meteo.temperature} °C · à battre ${chrono(c.qualification)}</p>${profil(c, { d, actif: ou, tenue: m.e.coureur.tenue, hauteur: 96 })}<p class="poches"><span title="Eau">${icone('eau')}${Math.round(e.eau)} mL</span>${ALIMENTS.filter(a => e.aliments[a.id]).map(a => html`<span title=${a.nom}>${icone(a.id)}${e.aliments[a.id]}</span>`)}</p><div class="rang"><span class="doux">Rythme</span>${boutons(RYTHMES, String(reglages.rythme), id => { reglages.rythme = +id; retenir(); jeu.dessiner(); }, 'Rythme')}</div>${affichage()}<p class="petit doux">${Math.round(direct.monde.ips)} images par seconde. Glisse la souris pour tourner la caméra. V : regarder derrière. C : revenir. M : son.</p><div class="rang"><button class="lien" @click=${() => { garder(); aller('menu'); }}>Menu</button><button class="lien" @click=${() => { sortie = true; jeu.dessiner(); }}>Abandonner</button></div></div>` : nothing}
        <div class="rang discret"><button class="btn petit-btn rond" title=${pause ? 'Reprendre' : 'Pause'} aria-label=${pause ? 'Reprendre' : 'Pause'} @click=${() => { pause = !pause; outils = false; jeu.dessiner(); }}>${icone(pause ? 'lecture' : 'pause')}</button><button class="btn petit-btn rond" title="Moment suivant" aria-label="Moment suivant" @click=${sauter} ?disabled=${pause || direct.occupe || !!direct.tenir || m.total - e.d < 170}>${icone('suivant')}</button><button class="btn petit-btn rond" title="Réglages" aria-label="Réglages" aria-expanded=${outils} @click=${() => { outils = !outils; jeu.dessiner(); }}>${icone('reglages')}</button></div></div>`}</div>`}
    ${direct.tenir && !pause ? html`<div class="effort" @pointerdown=${(ev: PointerEvent) => { ev.preventDefault(); direct?.tenir?.appui(direct.tenir.quoi === 'sprint' ? 'espace' : 'souris'); }}>${direct.tenir.vue()}</div>` : direct.note ? html`<p class="note">${direct.note.score > 0.75 ? 'Bien tenu.' : direct.note.score > 0.35 ? 'Tenu.' : 'Ça ira.'}</p>` : nothing}
    ${reglages.ips ? html`<p class="ips chiffre">${Math.round(direct.monde.ips)} images/s</p>` : nothing}${parole ? html`<p class="soustitre"><b>${parole.qui}</b>${parole.texte}</p>` : nothing}</div>${abandon(m)}`;
};
let lu: { x: MoteurCourse['messages'][number] | null; t: number } = { x: null, t: 0 }, rang: { n: number; t: number; sens: string } = { n: 0, t: 0, sens: '' };
/** Calculé une fois par ravito : il ne bouge pas pendant qu'on le lit. */
let liste: { cle: string; l: Ligne[] } = { cle: '', l: [] }; const rangs = (m: MoteurCourse) => { const cle = `${m.e.graine}:${m.demande?.cle}`; if (liste.cle !== cle) liste = { cle, l: classement(m, jeu.partie?.carriere.coureur.prenom ?? 'Toi') }; return liste.l; };
/** Le classement entier, qui s'ouvre sur sa propre ligne. */
export const tableau = (l: Ligne[]) => html`<div class="classement" tabindex="0" aria-label="Classement"><table><thead><tr><th>Place</th><th>Dossard</th><th>Nom</th><th>Temps</th></tr></thead><tbody>${l.map(l => html`<tr class=${l.moi ? 'moi' : l.lui ? 'lui' : ''} ${ref(l.moi ? centrer : undefined)}><td class="chiffre">${l.place}</td><td>${l.dossard}</td><td>${l.nom}</td><td class="chiffre">${chrono(l.temps)}</td></tr>`)}</tbody></table></div>`;
let centre: Element | null = null;
const centrer = (el?: Element) => { if (!el || el === centre) return; centre = el; requestAnimationFrame(() => { const b = el.closest('.classement'); if (b) b.scrollTop = (el as HTMLElement).offsetTop - b.clientHeight / 2; }); };

export const ecranCourse = () => {
  const m = moteur;
  if (!m) return nothing;
  if (vue !== 'carte') return ecranDirect(m);
  const e = m.etat, c = m.e.course, s = c.sections[e.section];
  const fige = !!m.demande || e.fini || !!e.abandon, retard = fige ? 0 : Math.max(0, e.t - horloge), t = e.t - retard, d = Math.max(0, e.d - Math.min(20, retard * e.vitesse));
  const fil = m.messages.slice(-5).reverse();
  return html`<div class="voile ${e.creux ? 'la' : ''}"></div><div class="course">
    <header class="tete">
      <div class="panneau pile" style="gap:3px"><h3>${s.nom}</h3><p class="doux">${Math.round(e.altitude)} m · ${m.e.meteo.temperature} °C${m.e.meteo.pluie ? ', pluie' : ''}</p><p class="doux">${e.marche ? 'Tu marches' : 'Tu cours'} à <span class="chiffre">${allure(e.vitesse ? 1000 / e.vitesse : 0)}</span> min/km</p></div>
      <div class="panneau grand"><div class="etiquette">${nb(d / 1000, 1)} km sur ${nb(longueurTotale(c) / 1000, 1)}</div><div class="chiffre">${chrono(t)}</div><div class="doux petit">À battre : ${chrono(c.qualification)}</div></div>
      <div class="panneau pile" style="gap:3px;text-align:right"><h3>${m.place()}e <span class="doux">sur ${c.peloton.taille}</span></h3><p class="doux">Eau : ${Math.round(e.eau)} mL</p><p class="doux">${ALIMENTS.filter(a => e.aliments[a.id]).map(a => `${e.aliments[a.id]} ${a.nom.toLowerCase()}`).join(', ') || 'Plus rien à manger'}</p></div>
    </header>
    <section class="panneau">${profil(c, { d, actif: e.section, tenue: m.e.coureur.tenue, hauteur: m.demande?.genre === 'section' ? 130 : 170 })}</section>
    <div class="bas"><section class="panneau fil" aria-live="polite">${fil.map(x => html`<p class=${x.ton}>${x.texte}${x.km > 0.05 ? html` <small>km ${nb(x.km, 1)}</small>` : nothing}</p>`)}</section>
      ${m.demande ? decision(m) : html`<section class="panneau pile"><h3>${e.fini ? 'L’arche. C’est fait.' : e.abandon ? 'La course s’arrête ici.' : 'Ce que tu ressens'}</h3><p style="font-size:19px">${sensations(m)}</p>
        <div class="rang entre">${boutons(VITESSES, String(vitesse), id => { vitesse = +id; }, 'Vitesse du temps')}<div class="rang"><button class="btn" @click=${() => { pause = !pause; }}>${pause ? 'Reprendre' : 'Pause'}</button><button class="lien" @click=${() => { garder(); aller('menu'); }}>Menu</button><button class="lien" @click=${() => { sortie = true; }}>Abandonner</button></div></div>${affichage()}</section>`}</div></div>
    ${abandon(m)}${avisVue ? html`<p class="avis3d" role="status">${avisVue}</p>` : nothing}`;
};
