import { jeu } from './jeu';
import { chut, dire } from './voix';
import { html, nothing } from 'lit-html';
import { ALIMENTS, CHAUSSURES, DEJEUNERS, OBJETS } from '../donnees/materiel';
import { CALENDRIER } from '../donnees/courses';
import { CARTE } from '../donnees/cartesVie';
import { COMP_IDS, COMPETENCES } from '../donnees/competences';
import { choisirOrientation, courseDe, graineCourse, meteoDe, orientationsProposees, payable, placesDuSac, SALAIRE, sante, suite, vivre, type Carriere, type Jauge } from '../simulation/carriere';
import { chrono } from '../simulation/physio';
import type { EntreeCourse, Meteo } from '../simulation/types';
import type { Vue } from '../rendu3d/vestiaire';
import { profil } from './dessins';
import { icone } from './icones';
import { aller, maj, signe } from './jeu';
import { gestuelle } from './toile';

const NOM_JAUGE: Record<Jauge, string> = { sante: 'Santé', moral: 'Moral', sommeil: 'Sommeil', proches: 'Proches', travail: 'Travail', argent: 'Argent', conges: 'Congés' }, ICONE: Record<Jauge, string> = { sante: 'coeur', moral: 'moral', sommeil: 'sommeil', proches: 'proches', travail: 'travail', argent: 'argent', conges: 'conges' };
const haut = () => { maj(); window.scrollTo(0, 0); };
export const ciel = (m: Meteo) => html`${icone(m.pluie ? (m.temperature < 2 ? 'neige' : 'pluie') : 'soleil')}<b>${m.temperature} °C</b>${m.vent >= 25 ? html`${icone('vent')}<b>${m.vent} km/h</b>` : nothing}`;
/** Part du niveau demandé par la course déjà atteinte, toutes qualités confondues. */
const niveau = (k: Carriere) => { const l = Object.entries(courseDe(k).exigences) as [keyof typeof COMPETENCES, number][]; return Math.round((l.reduce((a, [id, v]) => a + Math.min(1, k.coureur.comp[id] / v), 0) / l.length) * 100); };

/** Sous le coureur : sa vie en cinq cadrans, sa bourse et ses congés. */
const vie = (k: Carriere) => {
  const c = k.coureur, v: [Jauge, number][] = [['sante', sante(c)], ['moral', c.moral], ['sommeil', c.sommeil], ['proches', c.proches], ['travail', c.travail]];
  return html`<aside class="vie"><div class="bourse"><span title="+ ${SALAIRE} € par semaine">${icone('argent')}<b>${c.argent} €</b></span><span>${icone('conges')}<b>${k.conges}</b> congé${k.conges > 1 ? 's' : ''}</span></div>
    <div class="cadrans">${v.map(([j, x]) => html`<div class="cadran-vie ${x < 32 ? 'basse' : ''}" style="--v:${Math.round(x)}" title="${NOM_JAUGE[j]} : ${Math.round(x)} sur 100"><i>${icone(ICONE[j])}</i><span>${NOM_JAUGE[j]}</span></div>`)}</div>
    ${c.blessure ? html`<p class="avertit">${c.blessure.nom} : encore ${c.blessure.jours} jours sans courir.</p>` : nothing}</aside>`;
};
const qualites = (k: Carriere) => {
  const c = k.coureur, ex = courseDe(k).exigences, d0 = k.depart.coureur.comp, n = niveau(k);
  return html`<details class="panneau qualites"><summary><span>Prêt à <b>${n} %</b> pour la course</span><div class="jauge"><i style="width:${n}%"></i></div><em>Détail</em></summary>
    <div class="grille-comp">${COMP_IDS.filter(id => ex[id]).map(id => html`<div class="comp" title=${COMPETENCES[id].aide}><span>${COMPETENCES[id].nom}</span><span class="d ${c.comp[id] >= d0[id] ? 'bien' : 'mal'}">${signe(c.comp[id] - d0[id], 0)}</span><span class="n">${Math.round(c.comp[id])}</span><div class="jauge"><i style="width:${c.comp[id]}%"></i><em style="left:${ex[id]}%"></em></div></div>`)}</div><p class="petit doux">Le trait clair : ce que demande la course.</p></details>`;
};
const frise = (k: Carriere) => { const la = Math.floor((k.semaine - (k.phase === 'compte-rendu' ? 1 : 0)) / 2), n = Math.ceil(k.semaines / 2); return html`<header class="bandeau"><div><b>${courseDe(k).nom}</b><span>${k.libre ? 'Course libre' : k.tentative > 1 ? `Tentative ${k.tentative}` : ''} À battre : ${chrono(courseDe(k).qualification)}</span></div>
  ${k.libre ? nothing : html`<div class="frise" aria-label="Semaine ${Math.min(k.semaine + 1, k.semaines)} sur ${k.semaines}">${Array.from({ length: n }, (_, i) => html`<i class=${i < la ? 'fait' : i === la ? 'ici' : ''} title=${`Semaines ${2 * i + 1} et ${2 * i + 2}`}>${i + 1}</i>`)}<i class="arrivee ${k.phase === 'materiel' ? 'ici' : ''}">${icone('depart')}</i></div>`}
  <button class="btn petit-btn" @click=${() => aller('menu')}>Menu</button></header>`; };

export const ecranOrientation = (k: Carriere) => {
  const c = courseDe(k);
  return html`<div class="ecran haut">${frise(k)}<section class="volet large"><h2>${k.tentative === 1 ? `${k.semaines} semaines pour te préparer` : `${k.semaines} semaines pour revenir`}</h2><div class="panneau">${profil(c, { hauteur: 105 })}</div>
    <div class="bibs un">${orientationsProposees(k).map(o => html`<button class="bib couche" data-orientation=${o.id} @click=${() => { choisirOrientation(k, o.id); haut(); }}>${icone(o.icone)}<b>${o.nom}<small>${o.accroche}</small></b><span class="signes"><i class="plus">${o.plus}</i><i class="moins">${o.moins}</i></span><em class="dose" title="${o.seances} séances par semaine">${Array.from({ length: 6 }, (_, i) => html`<u class=${i < o.seances ? 'oui' : ''}></u>`)}</em></button>`)}</div>
    <p class="petit doux droite">Les traits : le nombre de séances par semaine.</p></section></div>`;
};

const prix = (x?: { argent?: number; conges?: number }) => x ? html`<span class="cout">${x.argent ? html`${x.argent} €` : nothing}${x.argent && x.conges ? ' + ' : ''}${x.conges ? `${x.conges} congé` : ''}</span>` : nothing;
const semaine = (k: Carriere, centre: unknown) => html`<div class="ecran haut">${frise(k)}${vie(k)}<section class="volet large">${centre}${qualites(k)}</section></div>`;
let entendue = '';
/** La personne qui a quelque chose à te demander le dit à voix haute, une fois. */
function entendre(k: Carriere, id: string) { const x = `${k.semaine}:${id}`; if (x === entendue) return; entendue = x; setTimeout(() => { if (entendue === x && jeu.ecran === 'jeu') dire(`vie.${id}`); }, 650); }
export const ecranSemaine = (k: Carriere) => {
  const c = CARTE[k.carte!]; entendre(k, c.id);
  return semaine(k, html`<article class="panneau histoire"><h2>${c.qui}</h2><p class="dit">${c.texte}</p></article>
    <div class="bibs un">${c.choix.map((x, i) => html`<button class="bib couche choix-vie" data-choix ?disabled=${!payable(k, i)} @click=${() => { chut(); entendue = ''; vivre(k, i); haut(); }}><u class="numero">${i + 1}</u><b>${x.nom}</b>${prix(x.cout)}</button>`)}</div>`);
};
export const ecranCompteRendu = (k: Carriere) => {
  const r = k.rendu!, change = (Object.keys(r.apres) as Jauge[]).map(j => ({ j, d: r.apres[j] - r.avant[j] })).filter(x => Math.abs(x.d) >= (x.j === 'conges' ? 1 : 2));
  const g = (Object.entries(r.gains) as [keyof typeof COMPETENCES, number][]).filter(([, v]) => v > 0.35).sort((a, b) => b[1] - a[1]).slice(0, 4), dose = r.intensite < 0.5 ? 'Presque pas d’entraînement' : r.intensite < 0.9 ? 'Entraînement allégé' : 'Toutes les séances faites';
  return semaine(k, html`<article class="panneau histoire"><p class="doux">${r.choix}</p><p class="dit">${r.texte}</p>
    <div class="deltas">${change.map((x, i) => html`<span class="delta ${x.d > 0 ? 'plus' : 'moins'}" style="--i:${i}">${icone(ICONE[x.j])}${NOM_JAUGE[x.j]} <b>${x.d > 0 ? '+' : '−'}${Math.abs(x.d)}${x.j === 'argent' ? ' €' : ''}</b></span>`)}</div>
    <div class="deltas"><span class="delta fort">${icone('chaussure')}${dose}</span>${g.map(([id, v], i) => html`<span class="delta plus" style="--i:${i + change.length}">${icone(id)}${COMPETENCES[id].nom} <b>${signe(v)}</b></span>`)}</div>${r.notes.map(n => html`<p>${n}</p>`)}</article>
    <button class="btn or" data-suite style="justify-self:end" @click=${() => { suite(k); haut(); }}>${k.semaine >= k.semaines ? 'Préparer le sac' : 'Deux semaines plus tard'}</button>`);
};

/* ---------- La veille : un budget, peu de place, et tout se voit sur le coureur. ---------- */
export const entreeDe = (k: Carriere): EntreeCourse => ({ coureur: structuredClone(k.coureur), course: courseDe(k), meteo: meteoDe(k), sac: structuredClone(k.sac), dejeuner: k.dejeuner, graine: graineCourse(k), dejaVus: [...(k.rencontresVues ?? [])] });
const occupees = (k: Carriere) => k.sac.objets.reduce((a, o) => a + (OBJETS.find(x => x.id === o)?.places ?? 0), 0) + ALIMENTS.reduce((a, x) => a + k.sac.aliments[x.id], 0) + (k.sac.eau - 250) / 250;
const ONGLETS = [['chaussure', 'Aux pieds'], ['sac', 'Sur toi'], ['repas', 'À manger'], ['objectif', 'Le départ']] as const;
let onglet = 0, vue: Vue = 'pieds'; export const vueDuSac = (): Vue => vue;
const VUE_ONGLET: Vue[] = ['pieds', 'lit', 'buste', 'entier'], points = (n: string, v: number) => html`<span class="points"><small>${n}</small>${[20, 40, 60, 80].map(s => html`<i class=${v > s ? 'oui' : ''}></i>`)}</span>`;

/** Un clic sur un objet du lit fait la même chose que sa carte. */
export let toucher: (id: string) => void = () => {};
export const ecranMateriel = (k: Carriere, partir: () => void) => {
  const c = k.coureur, s = k.sac, m = meteoDe(k), course = courseDe(k), total = placesDuSac(c), pris = occupees(k), libre = total - pris, aussi = (n: number) => { onglet = n; vue = VUE_ONGLET[n]; maj(); };
  const chausser = (id: string, p: number) => { if (!(id in c.chaussures)) { c.argent -= p; c.chaussures[id] = 0; } s.chaussures = id; vue = 'pieds'; maj(); };
  const objet = (id: string, p: number, places: number) => {
    if (!c.objets.includes(id)) { c.argent -= p; c.objets.push(id); if (places <= libre) s.objets.push(id); }
    else if (id !== 'gilet') s.objets = s.objets.includes(id) ? s.objets.filter(x => x !== id) : [...s.objets, id];
    // On tourne autour du coureur pour montrer l'endroit où ça se range.
    vue = id === 'batons' ? 'litdos' : 'lit'; maj();
  };
  toucher = id => { const x = OBJETS.find(o => o.id === id); if (!x) return; const a = c.objets.includes(id); if ((!a && c.argent < x.prix) || (!s.objets.includes(id) && id !== 'gilet' && x.places > total - occupees(k))) return; onglet = 1; objet(id, x.prix, x.places); };
  const dos = !c.objets.includes('gilet'), nourriture = (id: string, p: number, d: number) => { s.aliments[id] += d; c.argent -= p * d; vue = 'buste'; maj(); }, boire = (d: number) => { s.eau += d; vue = dos ? 'dos' : 'buste'; maj(); }, ici = CHAUSSURES.find(x => x.id === s.chaussures)!, usure = c.chaussures[s.chaussures] ?? 0;
  const compte = (n: string, moins: boolean, plus: boolean, d: (x: number) => void, v: unknown) => html`<div class="compteur"><button aria-label="Moins : ${n}" ?disabled=${moins} @click=${() => d(-1)}>−</button><b>${v}</b><button aria-label="Plus : ${n}" ?disabled=${plus} @click=${() => d(1)}>+</button></div>`;
  return html`<div class="ecran haut">${frise(k)}<section class="volet large"><div class="rang entre"><h2>La veille</h2><div class="meteo">${ciel(m)}</div></div>
    <div class="onglets">${ONGLETS.map(([i, n], j) => html`<button class=${j === onglet ? 'pris' : ''} aria-pressed=${j === onglet} @click=${() => aussi(j)}>${icone(i)}<span>${n}</span></button>`)}</div>
    ${onglet === 0 ? html`<div class="bibs trois-col" data-n=${CHAUSSURES.length} style="--n:${rangee(CHAUSSURES.length)}">${CHAUSSURES.map(x => { const a = x.id in c.chaussures; return html`<button class="bib ${s.chaussures === x.id ? 'pris' : ''}" data-chaussure=${x.id} aria-pressed=${s.chaussures === x.id} ?disabled=${!a && c.argent < x.prix} @click=${() => chausser(x.id, x.prix)}><b>${x.nom}</b>${points('Accroche', x.accroche)}${points('Amorti', x.amorti)}${points('Confort', x.confort)}${a ? html`<span class="cout a-toi">À toi</span>` : html`<span class="cout">${x.prix} €</span>`}</button>`; })}</div><p class="note">${ici.note}${usure < 35 ? html` <b class="mal">Toutes neuves : gare aux ampoules.</b>` : nothing}</p>`
      : onglet === 1 ? html`<div class="bibs trois-col" data-n=${OBJETS.length} style="--n:${rangee(OBJETS.length)}">${OBJETS.map(x => { const a = c.objets.includes(x.id), d = s.objets.includes(x.id) || (x.id === 'gilet' && a), plein = !d && x.places > libre; return html`<button class="bib ${d ? 'pris' : ''}" data-objet=${x.id} aria-pressed=${d} title=${x.note} ?disabled=${(!a && c.argent < x.prix) || plein} @click=${() => objet(x.id, x.prix, x.places)}>${icone(x.id)}<b>${x.nom}</b><small>${x.utile}</small>${a ? html`<span class="cout a-toi">À toi</span>` : html`<span class="cout">${x.prix} €</span>`}</button>`; })}</div><p class="note">Clique sur la carte, ou sur l’objet posé sur le lit.</p>`
      : onglet === 2 ? html`<div class="bibs un"><div class="bib couche fixe">${icone('eau')}<b>Eau</b>${compte('eau', s.eau <= 250, !libre || s.eau >= 1000, d => boire(250 * d), `${s.eau} mL`)}</div>${ALIMENTS.map(x => html`<div class="bib couche fixe" data-aliment=${x.id}>${icone(x.id)}<b>${x.nom}<small>${c.testes.includes(x.id) ? x.note : 'Jamais testé : ton ventre va être surpris.'}</small></b><span class="cout">${x.prix} €</span>${compte(x.nom, !s.aliments[x.id], !libre || c.argent < x.prix, d => nourriture(x.id, x.prix, d), s.aliments[x.id])}</div>`)}</div>`
      : html`<h3>Ton petit-déjeuner</h3><div class="bibs trois-col" data-n=${DEJEUNERS.length} style="--n:${rangee(DEJEUNERS.length)}">${DEJEUNERS.map(d => html`<button class="bib ${k.dejeuner === d.id ? 'pris' : ''}" data-dejeuner=${d.id} aria-pressed=${k.dejeuner === d.id} @click=${() => { k.dejeuner = d.id; vue = 'entier'; maj(); }}>${icone(d.icone)}<b>${d.court}</b><small>${d.quand}</small></button>`)}</div><h3>Ce que tu viens chercher</h3><div class="bascule">${course.objectifs.map(o => html`<button class=${k.objectif === o.id ? 'pris' : ''} aria-pressed=${k.objectif === o.id} @click=${() => { k.objectif = o.id; maj(); }}>${o.nom}</button>`)}</div>${c.blessure ? html`<p class="mal alerte">${c.blessure.nom} : tu peux courir, mais ça se paiera.</p>` : nothing}`}
    <div class="pied-sac"><div class="bourse"><span class=${c.argent < 10 ? 'mal' : ''}>${icone('argent')}<b>${c.argent} €</b></span><span>${icone('sac')}<span class="places" aria-label="${pris} places prises sur ${total}">${Array.from({ length: total }, (_, i) => html`<i class=${i < pris ? 'plein' : ''}></i>`)}</span></span></div>
      ${onglet < 3 ? html`<button class="btn or" data-suite @click=${() => aussi(onglet + 1)}>Suite</button>` : html`<button class="btn or" data-partir ?disabled=${!k.dejeuner} @click=${() => { onglet = 0; vue = 'pieds'; gestuelle('joie'); partir(); }}>Aller au départ</button>`}</div>${onglet === 3 && !k.dejeuner ? html`<p class="petit doux droite">Choisis d’abord ton petit-déjeuner.</p>` : nothing}</section></div>`;
};
/** Combien de cartes par rangée, pour que toutes les rangées soient pleines. */
export const rangee = (n: number): number => (n <= 5 ? n : n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : n % 5 === 0 ? 5 : 4);
export const boutons = (l: readonly { id: string; nom: string; detail?: string }[], v: string | undefined, f: (id: string) => void, etiquette: string) => html`<div class="bascule" role="group" aria-label=${etiquette}>${l.map(x => html`<button class=${v === x.id ? 'pris' : ''} aria-pressed=${v === x.id} title=${x.detail ?? ''} @click=${() => f(x.id)}>${x.nom}</button>`)}</div>`;
export const saison = () => html`<div class="bibs un">${CALENDRIER.map(x => html`<div class="bib couche fixe ${x.ouvert ? '' : 'ferme'}">${icone(x.ouvert ? 'valide' : 'verrou')}<b>${x.nom}<small>${x.detail}</small></b></div>`)}</div>`;
