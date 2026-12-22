import type { Comp } from '../simulation/types';
import type { Carriere } from '../simulation/carriere';

export interface EffetVie {
  texte: string; moral?: number; proches?: number; travail?: number; argent?: number; sommeil?: number; conges?: number;
  fatigue?: number; casse?: number; comp?: Partial<Record<Comp, number>>;
  /** Multiplie la charge et les progrès de la semaine qui suit (1 = normal). */
  charge?: number; progres?: number;
  reperage?: boolean; teste?: string; chaussure?: string;
  /** Une conséquence qui reviendra plus tard : carte déclenchée dans N semaines. */
  suite?: { id: string; dans: number };
}
export interface ChoixVie { nom: string; cout?: { argent?: number; conges?: number }; effet: EffetVie; rate?: { chance: number; effet: EffetVie } }
export interface CarteVie { id: string; qui: string; texte: string; condition?: (k: Carriere) => boolean; seulementSuite?: boolean; urgence?: boolean; choix: ChoixVie[] }

// Personnages récurrents : Inès (elle partage ta vie), Bruno (collègue sceptique), Odile (mentor), Karim (partenaire d'entraînement).
// Règle d'écriture : aucun choix gratuit. Ce qu'on gagne quelque part se paie ailleurs, tout de suite ou plus tard.
export const CARTES: CarteVie[] = [
  { id: 'chaussures', qui: 'Au magasin de sport', texte: 'Tes vieilles baskets n’ont plus de crampons depuis longtemps. Le vendeur pose trois boîtes devant toi. Des chaussures neuves, il faut quelques semaines pour les faire à ton pied.', choix: [
    { nom: 'Marmotte 3, bonnes partout', cout: { argent: 95 }, effet: { chaussure: 'marmotte', moral: 4, texte: 'Elles sentent le neuf. Tu fais le tour du salon avec, deux fois.' } },
    { nom: 'Sanglier Boue, faites pour la pluie', cout: { argent: 100 }, effet: { chaussure: 'sanglier', moral: 4, texte: 'Le carrelage de l’entrée s’en souviendra.' } },
    { nom: 'Garder les vieilles, garder l’argent', effet: { moral: -1, texte: 'Le vendeur les regarde une dernière fois, avec respect. Ou pitié.' } } ] },
  { id: 'anniversaire', qui: 'Inès', texte: '« Samedi c’est mon anniversaire. Et non, une sortie de deux heures avant le gâteau, ça ne compte pas comme être là. »', choix: [
    { nom: 'Être là, vraiment', cout: { argent: 20 }, effet: { proches: 14, moral: 5, sommeil: -4, charge: 0.75, texte: 'Pas de sortie longue cette semaine. Beaucoup de gâteau. Aucun regret.' } },
    { nom: 'Courir le matin, arriver au dessert', effet: { proches: -13, moral: -3, suite: { id: 'discussion', dans: 2 }, texte: 'Tu manges ta part debout, montre au poignet. Elle a vu.' } } ] },
  { id: 'discussion', seulementSuite: true, qui: 'Inès, un soir', texte: '« Je suis contente que tu aies trouvé ce truc. J’aimerais juste ne pas avoir à prendre un dossard pour te voir. »', choix: [
    { nom: 'Poser une journée, rien que vous deux', cout: { conges: 1 }, effet: { proches: 20, moral: 7, charge: 0.85, texte: 'Un lac, un pique-nique, zéro montre. Elle demande la date de la course.' } },
    { nom: 'Lui proposer de venir courir', effet: { proches: 7, moral: 3, charge: 0.8, progres: 0.95, texte: 'Quatre kilomètres, deux fous rires, une ampoule pour elle. C’est un début.' } },
    { nom: 'Promettre que ce sera fini après la course', effet: { proches: -9, sommeil: -4, texte: 'Elle hoche la tête. Tu l’as déjà dit en parlant du marathon.' } } ] },
  { id: 'lambert', qui: 'Ta cheffe', texte: '« Il me faudrait quelqu’un sur le dossier Lambert. Trois soirées. C’est payé en plus, évidemment. »', choix: [
    { nom: 'Accepter, l’argent servira', effet: { argent: 60, travail: 11, sommeil: -13, moral: -3, charge: 0.8, suite: { id: 'lambert2', dans: 2 }, texte: 'Le dossier Lambert avait des annexes. Les annexes avaient des annexes.' } },
    { nom: 'Refuser poliment', effet: { travail: -12, moral: 2, texte: 'Un « je comprends » qui ne comprend pas. Mais tu dors.' } } ] },
  { id: 'lambert2', seulementSuite: true, qui: 'Ta cheffe, encore', texte: '« Vu ton travail sur Lambert, j’ai pensé à toi pour Lambert, tome 2. »', choix: [
    { nom: 'Y retourner', effet: { argent: 65, travail: 9, sommeil: -16, moral: -6, charge: 0.65, texte: 'Tu cours surtout entre l’imprimante et la machine à café.' } },
    { nom: 'Demander une journée de repos en échange', effet: { conges: 1, travail: 1, sommeil: -7, argent: 25, charge: 0.85, texte: 'Accordé. Tu gardes ce jour de congé comme un gel de secours.' } },
    { nom: 'Dire non, cette fois', effet: { travail: -9, moral: 5, texte: 'Le monde ne s’est pas écroulé. Lambert non plus.' } } ] },
  { id: 'genou', qui: 'Ton genou', texte: 'Une petite alerte sur le côté, au réveil. Rien de grave. Sans doute. Il fait toujours beau quand ça arrive.', choix: [
    { nom: 'Prendre rendez-vous chez le kiné', cout: { argent: 40 }, effet: { casse: -22, comp: { renfo: 1.2 }, texte: 'Il te fait faire un exercice humiliant avec un élastique. Ça marche.' } },
    { nom: 'Couper la semaine', effet: { casse: -14, charge: 0.35, moral: -4, fatigue: -6, texte: 'Tu t’étires devant une série. Le genou approuve, le moral boude.' } },
    { nom: 'Courir dessus, ça va passer', effet: { texte: 'Au troisième kilomètre, plus rien. Tu décides que c’était dans la tête.', moral: 2 }, rate: { chance: 0.55, effet: { casse: 26, moral: -6, suite: { id: 'genou2', dans: 1 }, texte: 'Au troisième kilomètre, le genou reprend la parole. Plus fort.' } } } ] },
  { id: 'genou2', seulementSuite: true, urgence: true, qui: 'Ton genou, le retour', texte: 'Cette fois tu descends les escaliers de côté, comme un crabe. Bruno propose de t’appeler l’ascenseur.', choix: [
    { nom: 'Kiné, tout de suite', cout: { argent: 50 }, effet: { casse: -30, charge: 0.5, texte: '« Vous auriez dû venir la semaine dernière. » Tu paies pour cette phrase, et elle les vaut.' } },
    { nom: 'Dix jours sans courir', effet: { casse: -26, charge: 0.1, fatigue: -8, moral: -8, texte: 'Tu regardes les autres coureurs par la fenêtre du bus. Ils ont tous l’air en pleine forme.' } },
    { nom: 'Serrer les dents', effet: { casse: 22, moral: -4, texte: 'Le crabe continue sa préparation.' } } ] },
  { id: 'karim', qui: 'Karim', texte: '« Sortie ce soir, tranquille, promis. » Karim a déjà promis ça en février. Tu avais mis trois jours à redescendre un escalier.', choix: [
    { nom: 'Y aller', effet: { moral: 7, fatigue: 8, casse: 7, sommeil: -4, comp: { mental: 1.4, montee: 1 }, texte: 'Ce n’était pas tranquille. C’était très bien.' } },
    { nom: 'Lui proposer plutôt une bière', cout: { argent: 12 }, effet: { moral: 6, sommeil: -5, texte: 'Il refait le monde, puis ses lacets, puis le monde.' } },
    { nom: 'Rester sur ton programme', effet: { moral: -3, sommeil: 3, progres: 1.05, texte: 'Karim envoie une photo du coucher de soleil. Plusieurs, en fait.' } } ] },
  { id: 'odile', qui: 'Odile, 67 ans, croisée sur un sentier', texte: 'Elle te double en marchant, mains sur les cuisses. « Tu cours là où il faut marcher. Je monte ici tous les mercredis matin, si tu veux apprendre. »', choix: [
    { nom: 'Poser ton mercredi', cout: { conges: 1 }, effet: { comp: { montee: 3, allure: 4, mental: 1 }, moral: 5, texte: 'Marcher vite, c’est un métier. Elle l’exerce depuis quarante ans.' } },
    { nom: 'La suivre dix minutes, là, maintenant', effet: { comp: { montee: 0.8, allure: 1.6 }, fatigue: 4, texte: 'Tu retiens deux choses : les petits pas, et te taire.' } },
    { nom: 'Lui montrer que tu sais courir', effet: { fatigue: 9, moral: -4, comp: { mental: 0.8 }, texte: 'Trois cents mètres. Puis elle t’a redoublé en te souhaitant une bonne journée.' } } ] },
  { id: 'reperage', qui: 'Le parcours', texte: 'Dimanche s’annonce grand beau. La Ronde des Mélèzes est à une heure et demie de route. Tu pourrais aller voir ce fameux mur.', choix: [
    { nom: 'Y aller à la journée', cout: { argent: 25 }, effet: { reperage: true, proches: -6, comp: { orientation: 3, technique: 1.5, allure: 1.5 }, moral: 4, texte: 'Tu as vu le mur du Bélier. Le mur du Bélier t’a vu.' } },
    { nom: 'Emmener Inès, version randonnée', cout: { argent: 40 }, effet: { reperage: true, proches: 9, charge: 0.8, comp: { orientation: 3 }, moral: 6, texte: 'Trois heures au lieu d’une. Elle a repéré l’endroit exact où elle criera ton prénom.' } },
    { nom: 'Regarder le tracé sur ton téléphone', effet: { comp: { orientation: 0.6 }, texte: 'Sur l’écran, ça a l’air plat.' } } ] },
  { id: 'insomnie', qui: '3 h 12 du matin', texte: 'Tu refais la course dans ta tête. Tu la gagnes, puis tu la perds, puis tu cherches tes chaussures. Le réveil est à 6 h pour ta séance.', choix: [
    { nom: 'Couper le réveil et dormir', effet: { sommeil: 9, charge: 0.8, moral: 1, texte: 'Une séance en moins. Huit heures de sommeil d’un coup, comme un adulte.' } },
    { nom: 'Te lever quand même', effet: { sommeil: -10, moral: 2, comp: { mental: 1.8 }, texte: 'Il fait nuit, il pleut, tu souris bêtement. Tu t’endors en réunion.' } } ] },
  { id: 'rameur', qui: 'Inès', texte: '« Il y a un vide-grenier dimanche. On pourrait enfin se débarrasser de ton rameur. »', choix: [
    { nom: 'Tenir le stand toute la journée', effet: { argent: 45, proches: 7, charge: 0.75, texte: 'Il part à 45 €. L’acheteur avait l’air plein d’espoir.' } },
    { nom: 'Aller courir, on verra une autre fois', effet: { proches: -7, texte: 'Le rameur reste. Il sèche très bien le linge.' } } ] },
  { id: 'grippe', qui: 'Ton front', texte: '38,4. Les yeux qui piquent, les jambes en coton. Et demain, la séance la plus importante du mois. Elles le sont toutes.', condition: k => k.coureur.sommeil < 62, urgence: true, choix: [
    { nom: 'Lit, soupe, silence', effet: { charge: 0.3, sommeil: 10, moral: -3, fatigue: -6, texte: 'Tu ne cours pas. Tu transpires quand même beaucoup.' } },
    { nom: 'Poser un jour pour récupérer au plus vite', cout: { conges: 1 }, effet: { charge: 0.7, sommeil: 14, texte: 'Une journée de sommeil complet. Tu te réveilles sans savoir quelle année c’est.' } },
    { nom: 'Faire la séance', effet: { sommeil: -16, moral: -7, progres: 0.4, fatigue: 9, texte: 'Mauvaise idée, en trois actes. Tu traînes ça toute la semaine.' } } ] },
  { id: 'bruno', qui: 'Bruno, au bureau', texte: '« Dix kilomètres en montagne ? Le jour où l’ascenseur était en panne, tu as pris un congé. Je te parie 30 € que tu ne passes pas sous le temps. »', choix: [
    { nom: 'Tenir le pari', effet: { moral: 5, comp: { mental: 1.5 }, suite: { id: 'bruno2', dans: 3 }, texte: 'Poignée de main. Toute la machine à café est témoin.' } },
    { nom: 'Sourire et retourner bosser', effet: { travail: 5, moral: -2, texte: 'Bruno te tient la porte de l’ascenseur. Avec insistance.' } } ] },
  { id: 'bruno2', seulementSuite: true, qui: 'Bruno, moins sûr de lui', texte: '« Bon. Je t’ai vu passer hier soir sur la côte de la gare. On annule le pari, je te donne 15 € et on n’en parle plus ? »', choix: [
    { nom: 'Prendre les 15 €', effet: { argent: 15, moral: -2, texte: 'Il paie en pièces de dix centimes.' } },
    { nom: 'Lui proposer de venir courir', effet: { moral: 7, travail: 5, charge: 0.9, comp: { mental: 1 }, texte: 'Il a tenu deux kilomètres. Le lendemain, il a demandé où acheter des chaussures.' } } ] },
  { id: 'resto', qui: 'Les copains', texte: 'Raclette vendredi. Tout le monde sera là. Ta sortie longue est samedi matin, sept heures.', choix: [
    { nom: 'Y aller et rester jusqu’au bout', cout: { argent: 18 }, effet: { moral: 9, proches: 7, sommeil: -11, progres: 0.8, texte: 'Samedi, 7 h, tu cours avec 400 g de fromage en toi. C’est une forme de lest.' } },
    { nom: 'Passer une heure, à l’eau', effet: { moral: 2, proches: 3, sommeil: -2, texte: 'On t’a appelé « le moine ». Tu as quand même pris une pomme de terre.' } },
    { nom: 'Décliner', effet: { moral: -6, proches: -5, progres: 1.06, texte: 'Superbe sortie. Tu l’as racontée à personne.' } } ] },
  { id: 'demenagement', qui: 'Ta sœur', texte: '« Dis, tu fais du sport, toi, non ? » Elle déménage samedi. Quatrième étage. Le piano est « petit ».', choix: [
    { nom: 'Porter le piano', effet: { proches: 13, casse: 12, fatigue: 9, comp: { renfo: 1.8 }, texte: 'Le piano n’était pas petit. Tes cuisses ont fait leur séance.' } },
    { nom: 'Participer au camion de déménagement', cout: { argent: 35 }, effet: { proches: 7, texte: 'Trois messieurs montent le piano en sifflant. Le meilleur argent de l’année.' } },
    { nom: 'Prétexter une compétition', effet: { proches: -12, moral: -4, texte: 'Elle a regardé le calendrier des courses. Il n’y en avait pas.' } } ] },
  { id: 'pluie', qui: 'La fenêtre', texte: 'Pluie battante, 6 °C, vent de travers. Ta séance est dans vingt minutes. Le canapé n’a jamais été aussi bien rangé.', choix: [
    { nom: 'Sortir quand même', effet: { comp: { mental: 1.6, climat: 3.5 }, sommeil: -4, moral: 3, fatigue: 3, texte: 'Un chien et toi. Même le chien avait l’air de te juger.' } },
    { nom: 'Faire du renfo dans le salon', effet: { comp: { renfo: 1.6 }, progres: 0.85, texte: 'La table basse ne sert plus de table basse.' } },
    { nom: 'Le canapé', effet: { charge: 0.7, sommeil: 6, moral: 2, proches: 3, texte: 'On ne regrette jamais une séance. On ne regrette jamais un plaid non plus.' } } ] },
  { id: 'stage', qui: 'Karim', texte: '« Un club organise deux jours de descente technique en montagne. Il reste une place dans ma voiture. »', choix: [
    { nom: 'Partir', cout: { argent: 60 }, effet: { comp: { descente: 5, technique: 4 }, casse: 13, fatigue: 6, proches: -7, moral: 6, texte: 'Tu descends comme quelqu’un qui a compris. Tu montes l’escalier comme quelqu’un qui a payé.' } },
    { nom: 'Demander à Karim de tout te raconter', effet: { comp: { descente: 0.5 }, moral: -2, texte: 'Sa démonstration dans le couloir manque de pente.' } } ] },
  { id: 'recadrage', qui: 'Ta cheffe, porte fermée', texte: '« Tu as l’esprit ailleurs en ce moment. Je dois m’inquiéter ? »', condition: k => k.coureur.travail < 32, urgence: true, choix: [
    { nom: 'Rattraper le retard, tard le soir', effet: { travail: 22, sommeil: -13, charge: 0.6, moral: -3, texte: 'À 22 h, le ménage te connaît par ton prénom.' } },
    { nom: 'Tout lui expliquer, la course, le rêve, le reste', effet: { travail: 9, moral: 3, texte: 'Un silence. « Mon frère fait ça aussi. On ne le voit plus. »' }, rate: { chance: 0.4, effet: { travail: -4, argent: -20, moral: -5, texte: 'La prime du mois ne passera pas par toi.' } } } ] },
  { id: 'solitude', qui: 'L’appartement', texte: 'Tu rentres d’une belle sortie. Personne à qui la raconter. Un mot d’Inès sur le frigo : « Je dors chez ma sœur. »', condition: k => k.coureur.proches < 30, urgence: true, choix: [
    { nom: 'Prendre un train et la rejoindre', cout: { argent: 30 }, effet: { proches: 24, moral: 6, charge: 0.7, texte: 'Le piano est très joli au quatrième. Vous parlez longtemps.' } },
    { nom: 'Écrire un long message', effet: { proches: 9, sommeil: -6, moral: -2, texte: 'Tu l’effaces trois fois. Tu l’envoies à 1 h 40.' } },
    { nom: 'Aller te coucher', effet: { proches: -9, moral: -11, sommeil: 3, texte: 'Le frigo ronronne. C’est le seul.' } } ] },
  { id: 'fatigue', qui: 'Ton corps', texte: 'Tu es sur une chaise, pour lacer tes chaussures. C’était il y a un quart d’heure.', condition: k => k.coureur.fatigue > Math.max(k.coureur.forme, 22) * 1.85, urgence: true, choix: [
    { nom: 'Lever le pied une semaine', effet: { charge: 0.45, sommeil: 5, moral: -1, texte: 'Le plus dur dans le repos, c’est de ne pas en parler comme d’une séance.' } },
    { nom: 'Lacer. Sortir.', effet: { casse: 8, comp: { mental: 1.2 }, progres: 0.8, sommeil: -4, texte: 'Séance faite. Personne ne sait dans quel but, toi compris.' } } ] },
  { id: 'gel', qui: 'Le tiroir de la cuisine', texte: 'Tu retrouves un gel « saveur pastèque ». La vidéo d’hier disait de toujours tester avant la course. La vidéo était sponsorisée par des gels.', choix: [
    { nom: 'Le tester en sortie longue', effet: { teste: 'gel', comp: { digestion: 3 }, moral: -1, texte: 'Pastèque, vraiment ? Au moins, ton ventre est prévenu.' } },
    { nom: 'Préparer tes propres barres un dimanche', cout: { argent: 8 }, effet: { teste: 'barre', comp: { digestion: 3 }, proches: 3, charge: 0.92, texte: 'Noix, miel, optimisme. Inès en a mangé la moitié.' } },
    { nom: 'Refermer le tiroir', effet: { texte: 'Il attendra la prochaine Coupe du monde.' } } ] },
  { id: 'petitboulot', qui: 'Ton voisin', texte: 'Il cherche quelqu’un pour vider sa cave. 50 €, une journée, beaucoup d’escaliers.', condition: k => k.coureur.argent < 60, choix: [
    { nom: 'Vider la cave', effet: { argent: 50, fatigue: 7, casse: 7, charge: 0.8, comp: { renfo: 0.8 }, texte: 'Il gardait tout. Tout.' } },
    { nom: 'Te reposer', effet: { sommeil: 4, moral: 1, texte: 'Tu entends quelqu’un d’autre monter les cartons. Bruit délicieux.' } } ] },
];
export const CARTE = Object.fromEntries(CARTES.map(c => [c.id, c])) as Record<string, CarteVie>;
