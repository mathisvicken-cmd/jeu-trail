import type { Comp } from '../simulation/types';
export interface EffetVie { moral?: number; proches?: number; travail?: number; argent?: number; sommeil?: number; fatigue?: number; casse?: number; comp?: Partial<Record<Comp, number>>; texte: string }
export interface EvenementVie { id: string; qui: string; texte: string; choix: { nom: string; effet: EffetVie }[] }
// Personnages récurrents : Inès (proche, future assistance), Bruno (collègue sceptique), Odile (mentor), Karim (partenaire d'entraînement).
export const EVENEMENTS_VIE: EvenementVie[] = [
  { id: 'bruno-ascenseur', qui: 'Bruno, au bureau', texte: '« Dix kilomètres en montagne ? Le jour où l’ascenseur était en panne, tu as pris un jour de congé. »', choix: [
    { nom: 'Parier un café que tu valideras la course', effet: { moral: 5, comp: { mental: 1 }, texte: 'Pari tenu. Bruno a choisi un café à 5 €, ce qui en dit long.' } },
    { nom: 'Rire et retourner bosser', effet: { travail: 4, texte: 'Bruno te tient la porte de l’ascenseur. Avec insistance.' } } ] },
  { id: 'karim-soir', qui: 'Karim', texte: '« Sortie ce soir, tranquille, promis. » Karim a déjà promis ça en février. Tu as mis trois jours à redescendre un escalier.', choix: [
    { nom: 'Y aller', effet: { moral: 6, fatigue: 5, comp: { mental: 0.8, montee: 0.7 }, texte: 'Ce n’était pas tranquille. C’était très bien.' } },
    { nom: 'Garder ton programme', effet: { moral: -2, sommeil: 4, texte: 'Karim envoie une photo du coucher de soleil. Plusieurs, en fait.' } } ] },
  { id: 'ines-anniv', qui: 'Inès', texte: '« Samedi c’est mon anniversaire. Et non, une sortie de deux heures avant le gâteau, ça ne compte pas comme être là. »', choix: [
    { nom: 'Être là, vraiment', effet: { proches: 12, moral: 5, argent: -20, sommeil: -5, texte: 'Tu rentres tard, sourire aux lèvres. Inès demande la date de la course.' } },
    { nom: 'Passer en coup de vent', effet: { proches: -10, moral: -3, sommeil: 3, texte: 'Tu manges ta part debout, montre au poignet. Elle a vu.' } } ] },
  { id: 'odile-montee', qui: 'Odile, 67 ans, croisée sur un sentier', texte: 'Elle te double en marchant, mains sur les cuisses. « Tu cours là où il faut marcher, mon grand mystère. Tu veux que je te montre ? »', choix: [
    { nom: 'La suivre et se taire', effet: { fatigue: 3, comp: { montee: 1.4, allure: 1.6 }, texte: 'Marcher vite, c’est un métier. Elle l’exerce depuis quarante ans.' } },
    { nom: 'Lui prouver que tu peux courir', effet: { fatigue: 8, moral: -3, comp: { mental: 0.8 }, texte: 'Trois cents mètres. Puis elle t’a redoublé, en te souhaitant une bonne journée.' } } ] },
  { id: 'patron', qui: 'Ta cheffe', texte: '« Il me faudrait quelqu’un sur le dossier Lambert. Deux ou trois soirées. C’est payé. »', choix: [
    { nom: 'Accepter', effet: { argent: 90, travail: 10, sommeil: -14, moral: -3, texte: 'Le dossier Lambert avait des annexes. Les annexes avaient des annexes.' } },
    { nom: 'Refuser poliment', effet: { travail: -8, moral: 2, texte: 'Un « je comprends » qui ne comprend pas. Mais tu dors.' } } ] },
  { id: 'genou', qui: 'Ton genou', texte: 'Une petite alerte sur le côté, au réveil. Rien de grave. Sans doute.', choix: [
    { nom: 'Voir le kiné', effet: { argent: -35, casse: -16, comp: { renfo: 0.8 }, texte: 'Le kiné te fait faire un exercice humiliant avec un élastique. Ça marche.' } },
    { nom: 'Attendre que ça passe', effet: { casse: 9, texte: 'Le genou prend note.' } } ] },
  { id: 'insomnie', qui: '3 h 12 du matin', texte: 'Tu refais la course dans ta tête. Tu la gagnes, puis tu la perds, puis tu cherches tes chaussures.', choix: [
    { nom: 'Poser le téléphone, respirer', effet: { sommeil: 2, comp: { mental: 0.8 }, texte: 'Tu comptes les virages de la descente. Tu dors au quatrième.' } },
    { nom: 'Regarder « juste une » vidéo de trail', effet: { sommeil: -10, moral: 3, comp: { technique: 0.5 }, texte: 'Il est 4 h 40. Tu sais désormais tout sur les lacets.' } } ] },
  { id: 'vide-grenier', qui: 'Inès', texte: '« Il y a un vide-grenier dimanche. On pourrait enfin se débarrasser de ton rameur. »', choix: [
    { nom: 'Vendre le rameur', effet: { argent: 50, proches: 5, texte: 'Il part à 50 €. L’acheteur avait l’air plein d’espoir.' } },
    { nom: 'Le garder, on ne sait jamais', effet: { proches: -3, moral: 1, texte: 'Le rameur reste. Il sèche très bien le linge.' } } ] },
];
