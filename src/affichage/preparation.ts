import { html, nothing } from 'lit-html';
import { ALIMENTS, CHAUSSURES, DEJEUNERS, OBJETS } from '../donnees/materiel';
import { CALENDRIER } from '../donnees/courses';
import { CARTE } from '../donnees/cartesVie';
import { COMP_IDS, COMPETENCES } from '../donnees/competences';
import { ORIENTATIONS } from '../donnees/orientations';
import { choisirOrientation, courseDe, graineCourse, meteoDe, payable, placesDuSac, SALAIRE, sante, suite, vivre, type Carriere, type Jauge } from '../simulation/carriere';
import { chrono } from '../simulation/physio';
import type { EntreeCourse } from '../simulation/types';
import { profil } from './dessins';
import { aller, maj, signe } from './jeu';

const NOM_JAUGE: Record<Jauge, string> = { sante: 'Santé', moral: 'Moral', sommeil: 'Sommeil', proches: 'Proches', travail: 'Travail', argent: 'Argent', conges: 'Congés' };
const haut = () => { maj(); window.scrollTo(0, 0); };

const jaugesVie = (k: Carriere) => {
  const c = k.coureur, v: [string, number][] = [['Santé', sante(c)], ['Moral', c.moral], ['Sommeil', c.sommeil], ['Proches', c.proches], ['Travail', c.travail]];
  return html`<section class="panneau pile vie"><h3>Ta vie</h3>${v.map(([n, x]) => html`<div class="comp"><span>${n}</span><span></span><span class="n ${x < 32 ? 'mal' : ''}">${Math.round(x)}</span><div class="jauge ${x < 32 ? 'basse' : ''}"><i style="width:${x}%"></i></div></div>`)}
    <div class="bourse"><div><b class="chiffre">${c.argent} €</b><span class="petit doux">${k.phase === 'materiel' ? 'à dépenser' : `+ ${SALAIRE} € par semaine`}</span></div><div><b class="chiffre">${k.conges}</b><span class="petit doux">jour${k.conges > 1 ? 's' : ''} de congé</span></div></div>
    ${c.blessure ? html`<p class="mal">${c.blessure.nom} : encore ${c.blessure.jours} jours sans courir.</p>` : nothing}</section>`;
};
const competences = (k: Carriere) => {
  const c = k.coureur, ex = courseDe(k).exigences, d0 = k.depart.coureur.comp, ids = COMP_IDS.filter(id => ex[id]);
  return html`<section class="panneau pile"><div><h3>Tes jambes et ta tête</h3><p class="petit doux">Le trait clair : ce que demande la course.</p></div>
    ${ids.map(id => html`<div class="comp" title=${COMPETENCES[id].aide}><span>${COMPETENCES[id].nom}</span><span class="n">${Math.round(c.comp[id])}</span><span class="d ${c.comp[id] >= d0[id] ? 'bien' : 'mal'}">${signe(c.comp[id] - d0[id], 0)}</span><div class="jauge"><i style="width:${c.comp[id]}%"></i><em style="left:${ex[id]}%"></em></div></div>`)}
    <details class="petit doux"><summary>Les autres</summary>${COMP_IDS.filter(id => !ex[id]).map(id => html`<div class="comp"><span>${COMPETENCES[id].nom}</span><span></span><span class="n">${Math.round(c.comp[id])}</span></div>`)}</details></section>`;
};
const frise = (k: Carriere) => html`<header class="panneau rang entre"><div><h3>${courseDe(k).nom}</h3><p class="doux petit">${k.tentative === 1 ? 'Première tentative' : `Tentative n° ${k.tentative}`}. À battre : ${chrono(courseDe(k).qualification)}</p></div>
  <div class="frise" aria-label="Semaine ${Math.min(k.semaine + 1, k.semaines)} sur ${k.semaines}">${Array.from({ length: k.semaines }, (_, i) => { const fait = i < k.semaine - (k.phase === 'compte-rendu' ? 1 : 0), la = i === k.semaine - (k.phase === 'compte-rendu' ? 1 : 0); return html`<i class=${fait ? 'fait' : la ? 'ici' : ''}>${i + 1}</i>`; })}<i class="arrivee ${k.phase === 'materiel' ? 'ici' : ''}">Course</i></div>
  <button class="lien" @click=${() => aller('menu')}>Menu</button></header>`;

export const ecranOrientation = (k: Carriere) => {
  const c = courseDe(k), faible = (Object.entries(c.exigences) as [keyof typeof COMPETENCES, number][]).map(([id, v]) => ({ id, e: v - k.coureur.comp[id] })).sort((a, b) => b.e - a.e).slice(0, 3).filter(x => x.e > 2);
  return html`<div class="page">${frise(k)}
    <section class="panneau pile"><div class="rang entre"><div><h2>${k.tentative === 1 ? `${k.semaines} semaines avant ${c.nom}` : `Encore ${k.semaines} semaines. On fait comment, cette fois ?`}</h2><p class="doux">${c.resume}</p></div></div>${profil(c, { hauteur: 150 })}
      ${faible.length ? html`<p>Ce qui manque le plus à ${k.coureur.prenom} aujourd’hui : <b>${faible.map(x => COMPETENCES[x.id].nom.toLowerCase()).join(', ')}</b>.</p>` : html`<p>${k.coureur.prenom} a le niveau que demande la course. Reste à arriver en forme.</p>`}</section>
    <h2 class="sur-decor">Choisis ta façon de te préparer</h2>
    <div class="orientations">${ORIENTATIONS.map(o => html`<button class="panneau orientation" data-orientation=${o.id} @click=${() => { choisirOrientation(k, o.id); haut(); }}><h3>${o.nom}</h3><p>${o.accroche}</p><p class="petit"><span class="bien">${o.plus}</span></p><p class="petit"><span class="mal">${o.moins}</span></p><p class="petit doux">${o.seances} séances par semaine</p></button>`)}</div></div>`;
};

const prix = (x?: { argent?: number; conges?: number }) => x ? html`<span class="cout">${[x.argent ? `${x.argent} €` : '', x.conges ? `${x.conges} jour de congé` : ''].filter(Boolean).join(' et ')}</span>` : nothing;
const deuxCotes = (k: Carriere, centre: unknown) => html`<div class="page">${frise(k)}<div class="semaine">${jaugesVie(k)}<div class="pile">${centre}</div>${competences(k)}</div></div>`;
export const ecranSemaine = (k: Carriere) => {
  const c = CARTE[k.carte!], o = ORIENTATIONS.find(x => x.id === k.orientation)!;
  return deuxCotes(k, html`<section class="panneau carte-vie"><p class="doux">Semaine ${k.semaine + 1} · ${o.nom}</p><h2>${c.qui}</h2><p class="dit">${c.texte}</p>
    <div class="pile">${c.choix.map((x, i) => html`<button class="carte choix-vie" data-choix ?disabled=${!payable(k, i)} @click=${() => { vivre(k, i); haut(); }}><b>${x.nom}</b>${prix(x.cout)}</button>`)}</div></section>`);
};
export const ecranCompteRendu = (k: Carriere) => {
  const r = k.rendu!, change = (Object.keys(r.apres) as Jauge[]).map(j => ({ j, d: r.apres[j] - r.avant[j] })).filter(x => Math.abs(x.d) >= (x.j === 'conges' ? 1 : 2));
  const g = (Object.entries(r.gains) as [keyof typeof COMPETENCES, number][]).filter(([, v]) => v > 0.35).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return deuxCotes(k, html`<section class="panneau carte-vie"><p class="doux">Semaine ${k.semaine} · ${r.choix}</p><p class="dit">${r.texte}</p>
    <div class="deltas">${change.map(x => html`<span class="delta ${x.d > 0 ? 'plus' : 'moins'}">${NOM_JAUGE[x.j]} <b>${x.d > 0 ? '+' : '−'}${Math.abs(x.d)}${x.j === 'argent' ? ' €' : ''}</b></span>`)}</div>
    <div class="pile" style="gap:6px"><p><b>${r.intensite < 0.5 ? 'Presque pas d’entraînement cette semaine.' : r.intensite < 0.9 ? 'Entraînement allégé cette semaine.' : 'Toutes les séances sont faites.'}</b> ${g.length ? html`<span class="doux">Tu progresses surtout en ${g.map(([id]) => COMPETENCES[id].nom.toLowerCase()).join(', ')}.</span>` : nothing}</p>${r.notes.map(n => html`<p>${n}</p>`)}</div>
    <button class="btn or" data-suite style="justify-self:start" @click=${() => { suite(k); haut(); }}>${k.semaine >= k.semaines ? 'Préparer le sac' : 'Semaine suivante'}</button></section>`);
};

/* ---------- La veille : un budget, et peu de place ---------- */
export const entreeDe = (k: Carriere): EntreeCourse => ({ coureur: structuredClone(k.coureur), course: courseDe(k), meteo: meteoDe(k), sac: structuredClone(k.sac), dejeuner: k.dejeuner, graine: graineCourse(k), dejaVus: [...(k.rencontresVues ?? [])] });
const occupees = (k: Carriere) => k.sac.objets.reduce((a, o) => a + (OBJETS.find(x => x.id === o)?.places ?? 0), 0) + ALIMENTS.reduce((a, x) => a + k.sac.aliments[x.id], 0) + (k.sac.eau - 250) / 250;
const jaugeNote = (n: string, v: number) => html`<div class="comp"><span class="petit">${n}</span><span></span><span class="n petit">${v}</span><div class="jauge"><i style="width:${v}%"></i></div></div>`;

export const ecranMateriel = (k: Carriere, partir: () => void) => {
  const c = k.coureur, s = k.sac, m = meteoDe(k), course = courseDe(k), total = placesDuSac(c), pris = occupees(k), libre = total - pris;
  const acheterChaussures = (id: string, p: number) => { c.argent -= p; c.chaussures[id] = 0; s.chaussures = id; maj(); };
  const objet = (id: string, p: number, places: number) => {
    if (!c.objets.includes(id)) { c.argent -= p; c.objets.push(id); if (places <= libre) s.objets.push(id); }
    else if (id !== 'gilet') s.objets = s.objets.includes(id) ? s.objets.filter(x => x !== id) : [...s.objets, id];
    maj();
  };
  const nourriture = (id: string, p: number, d: number) => { s.aliments[id] += d; c.argent -= p * d; maj(); };
  return html`<div class="page">${frise(k)}
    <section class="panneau rang entre"><div><h2>La veille de la course</h2><p>Prévisions : <b>${m.temperature} °C, ${m.pluie ? 'pluie' : 'temps sec'}, vent ${m.vent} km/h.</b> <span class="doux">Gobelet et couverture de survie sont fournis avec le dossard.</span></p></div>
      <div class="rang" style="gap:30px"><div><b class="chiffre grosse ${c.argent < 10 ? 'mal' : ''}">${c.argent} €</b><p class="petit doux">en poche</p></div><div><div class="places" aria-label="${pris} places prises sur ${total}">${Array.from({ length: total }, (_, i) => html`<i class=${i < pris ? 'plein' : ''}></i>`)}</div><p class="petit doux">${libre ? `${libre} place${libre > 1 ? 's' : ''} libre${libre > 1 ? 's' : ''} dans le sac` : 'Sac plein'}</p></div></div></section>
    <section class="panneau pile"><h3>Aux pieds</h3><div class="cartes">${CHAUSSURES.map(x => { const a = x.id in c.chaussures; return html`<button class="carte ${s.chaussures === x.id ? 'pris' : ''}" aria-pressed=${s.chaussures === x.id} ?disabled=${!a && c.argent < x.prix} @click=${() => { if (a) { s.chaussures = x.id; maj(); } else acheterChaussures(x.id, x.prix); }}><b>${x.nom}</b><span class="petit doux">${x.note}</span>${jaugeNote('Accroche', x.accroche)}${jaugeNote('Amorti', x.amorti)}${jaugeNote('Confort', x.confort)}<span class="petit">${a ? (c.chaussures[x.id] < 35 ? 'À toi, pas encore rodées' : `À toi, ${Math.round(c.chaussures[x.id])} km`) : html`<b>${x.prix} €</b>, neuves : ampoules probables`}</span></button>`; })}</div></section>
    <div class="deux"><section class="panneau pile"><h3>Dans le sac et sur toi</h3><div class="cartes">${OBJETS.map(x => { const a = c.objets.includes(x.id), d = s.objets.includes(x.id) || (x.id === 'gilet' && a), plein = !d && x.places > libre; return html`<button class="carte ${d ? 'pris' : ''}" aria-pressed=${d} ?disabled=${(!a && c.argent < x.prix) || plein} @click=${() => objet(x.id, x.prix, x.places)}><b>${x.nom}</b><span class="petit doux">${x.note}</span><span class="petit">${a ? 'À toi' : html`<b>${x.prix} €</b>`}${x.places ? ', 1 place' : ', ne prend pas de place'}</span></button>`; })}</div></section>
      <section class="panneau pile"><h3>Manger et boire</h3>
        <div class="ligne-stock"><div><b>Eau</b><p class="petit doux">250 mL offerts, puis une place par 250 mL</p></div><div class="compteur"><button aria-label="Moins d’eau" ?disabled=${s.eau <= 250} @click=${() => { s.eau -= 250; maj(); }}>−</button><b>${s.eau} mL</b><button aria-label="Plus d’eau" ?disabled=${!libre || s.eau >= 1000} @click=${() => { s.eau += 250; maj(); }}>+</button></div></div>
        ${ALIMENTS.map(x => html`<div class="ligne-stock"><div><b>${x.nom}</b>, ${x.prix} €<p class="petit doux">${x.note} ${c.testes.includes(x.id) ? '' : 'Jamais testé en courant.'}</p></div><div class="compteur"><button aria-label="Retirer : ${x.nom}" ?disabled=${!s.aliments[x.id]} @click=${() => nourriture(x.id, x.prix, -1)}>−</button><b>${s.aliments[x.id]}</b><button aria-label="Ajouter : ${x.nom}" ?disabled=${!libre || c.argent < x.prix} @click=${() => nourriture(x.id, x.prix, 1)}>+</button></div></div>`)}</section></div>
    <div class="deux"><section class="panneau pile"><h3>Ton petit-déjeuner</h3><div class="cartes">${DEJEUNERS.map(d => html`<button class="carte ${k.dejeuner === d.id ? 'pris' : ''}" data-dejeuner=${d.id} aria-pressed=${k.dejeuner === d.id} @click=${() => { k.dejeuner = d.id; maj(); }}><b>${d.nom}</b><span class="petit doux">${d.detail}</span></button>`)}</div></section>
      <section class="panneau pile"><h3>Ce que tu viens chercher</h3><div class="choix">${course.objectifs.map(o => html`<button class=${k.objectif === o.id ? 'pris' : ''} aria-pressed=${k.objectif === o.id} @click=${() => { k.objectif = o.id; maj(); }}>${o.nom}</button>`)}</div><p class="petit doux">Valider suffit pour continuer la saison. Le reste, c’est pour toi. Tes allures se décideront sur le terrain, étape par étape.</p>
        ${c.blessure ? html`<p class="mal">${c.blessure.nom} : tu peux courir, mais ça se paiera.</p>` : nothing}
        <div class="rang"><button class="btn or" ?disabled=${!k.dejeuner} @click=${partir}>Aller au départ</button>${k.dejeuner ? nothing : html`<span class="doux">Choisis d’abord ton petit-déjeuner.</span>`}</div></section></div></div>`;
};
export const boutons = (l: readonly { id: string; nom: string; detail?: string }[], v: string | undefined, f: (id: string) => void, etiquette: string) => html`<div class="choix" role="group" aria-label=${etiquette}>${l.map(x => html`<button class=${v === x.id ? 'pris' : ''} aria-pressed=${v === x.id} title=${x.detail ?? ''} @click=${() => f(x.id)}>${x.nom}</button>`)}</div>`;
export const saison = () => html`<div class="cartes">${CALENDRIER.map(x => html`<div class="carte" style=${x.ouvert ? '' : 'opacity:.6'}><b>${x.nom}</b><span class="petit doux">${x.ouvert ? x.detail : `Verrouillée · ${x.detail}`}</span></div>`)}</div>`;
