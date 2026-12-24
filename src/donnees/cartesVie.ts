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
export interface CarteVie { id: string; qui: string; texte: string; condition?: (k: Carriere) => boolean; /** Réservée à certaines orientations ou à certains passés, et tirée plus volontiers pour eux. */ pour?: string[]; seulementSuite?: boolean; urgence?: boolean; choix: ChoixVie[] }

// Personnages récurrents : Inès (elle partage ta vie), Bruno (collègue sceptique), Odile (mentor), Karim (partenaire d'entraînement).
// Règle d'écriture : aucun choix gratuit. Ce qu'on gagne quelque part se paie ailleurs, tout de suite ou plus tard.
export const CARTES: CarteVie[] = [
  { id: 'chaussures', qui: 'Au magasin de sport', texte: 'Tes vieilles baskets n’ont plus de crampons depuis longtemps. Le vendeur pose trois boîtes devant toi. Des chaussures neuves, il faut quelques semaines pour les faire à ton pied.', choix: [
    { nom: 'Marmotte 3, bonnes partout', cout: { argent: 95 }, effet: { chaussure: 'marmotte', moral: 4, texte: 'Elles sentent le neuf. Tu fais le tour du salon avec, deux fois.' } },
    { nom: 'Sanglier Boue, faites pour la pluie', cout: { argent: 100 }, effet: { chaussure: 'sanglier', moral: 4, texte: 'Le carrelage de l’entrée s’en souviendra.' } },
    { nom: 'Garder les vieilles, garder l’argent', effet: { moral: -1, texte: 'Le vendeur les regarde une dernière fois, avec respect. Ou pitié.' } } ] },
  // La visite chez l'ami de la promesse : une fois, au milieu de la première préparation.
  { id: 'noe', qui: 'Noé', texte: '« Entre, pose-toi. Pas là, c’est la place de la jambe. Alors… montre-moi comment tu descends. »', choix: [
    { nom: 'Refaire le parcours sur sa vieille carte', effet: { proches: 5, moral: 4, charge: 0.9, comp: { allure: 2.2, descente: 1.2 }, texte: 'Il connaît chaque virage. Son doigt suit le trait, puis s’arrête, toujours au même endroit.' } },
    { nom: 'Descendre son escalier, vingt fois', effet: { moral: 3, casse: 7, fatigue: 4, comp: { descente: 2.8 }, texte: '« Regarde loin. Tes pieds savent. » À la vingtième, il applaudit avec sa canne.' } },
    { nom: 'Lui demander ce qui s’est passé là-haut', effet: { moral: -4, proches: 6, sommeil: -3, comp: { mental: 2.4 }, texte: '« Je sais plus. » Il regarde la fenêtre. « Y avait quelqu’un qui sifflait. »' } } ] },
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
  // Propres à une façon de se préparer : on ne vit pas les mêmes semaines au club, à vélo ou en cabane.
  { id: 'club1', pour: ['club'], qui: 'Le coach au sifflet', texte: '« Ce soir, dix fois quatre cents mètres. Le groupe des lents est par là. Celui des fiers, par ici. »', choix: [
    { nom: 'Le groupe des fiers', effet: { comp: { vitesse: 2.4, mental: 1 }, fatigue: 10, casse: 8, moral: 4, texte: 'Tu as tenu sept tours. Les trois derniers t’ont tenu, toi.' } },
    { nom: 'Le groupe des lents', effet: { comp: { allure: 2, vitesse: 0.8 }, moral: 1, fatigue: 2, texte: 'Une retraitée t’a appris à ne pas partir trop vite. En te doublant.' } } ] },
  { id: 'velo1', pour: ['roues', 'velo'], qui: 'Le bord de la route', texte: 'Crevaison à trente kilomètres de la maison. Tu as une rustine, un paquet de gâteaux et tes baskets de course dans le sac.', choix: [
    { nom: 'Réparer, patiemment', effet: { proches: -3, comp: { mental: 1.2, orientation: 1 }, fatigue: 3, texte: 'La rustine a tenu. Le paquet de gâteaux, non.' } },
    { nom: 'Rentrer en courant, le vélo à la main', effet: { comp: { endurance: 2, renfo: 1.2 }, fatigue: 11, casse: 9, moral: 5, texte: 'Trois automobilistes t’ont demandé si tu savais à quoi servait le vélo.' } },
    { nom: 'Appeler un taxi', cout: { argent: 38 }, effet: { sommeil: 4, moral: -1, texte: 'Le chauffeur t’a parlé de sa sciatique. Tu connais son kiné.' } } ] },
  { id: 'cabane1', pour: ['cabane', 'rando'], qui: 'Le gardien du refuge', texte: '« Il reste une place dans le dortoir. À côté du monsieur qui ronfle. Lever à cinq heures pour voir le soleil sur la crête. »', choix: [
    { nom: 'Rester dormir', cout: { argent: 32 }, effet: { comp: { technique: 2, mental: 2, montee: 1.4 }, sommeil: -9, moral: 8, proches: -4, texte: 'Le monsieur ronflait en deux langues. Le soleil, lui, était à l’heure.' } },
    { nom: 'Redescendre avant la nuit', effet: { comp: { descente: 1.6 }, casse: 5, proches: 3, texte: 'Deux heures de descente et une frontale à court de piles. Tu connais bien les cailloux, maintenant.' } } ] },
  { id: 'nuit1', pour: ['nocturne', 'parent'], qui: '22 h 40, dans l’entrée', texte: 'Toute la maison dort. Tes chaussures sont prêtes. La troisième marche de l’escalier, elle, va grincer.', choix: [
    { nom: 'Sortir à pas de loup', effet: { comp: { endurance: 1.4, mental: 1.6, orientation: 1.4 }, sommeil: -9, moral: 4, texte: 'Une heure en tête à tête avec ta frontale. Un renard a traversé devant toi sans te juger.' } },
    { nom: 'Aller te coucher, pour une fois', effet: { sommeil: 11, charge: 0.85, proches: 3, texte: 'La troisième marche n’a pas grincé. Toi si, en t’allongeant.' } } ] },
  { id: 'salle1', pour: ['atelier', 'foot'], qui: 'La salle de sport', texte: 'La presse est occupée par un homme qui se filme. L’escalier mécanique est libre. Il a l’air de t’attendre depuis longtemps.', choix: [
    { nom: 'Quarante minutes d’escalier', effet: { comp: { montee: 2.6, mental: 1.2 }, fatigue: 8, moral: -3, texte: 'Tu as monté cent deux étages. Tu es toujours au rez-de-chaussée.' } },
    { nom: 'Des charges lourdes', effet: { comp: { renfo: 2.6 }, casse: 8, moral: 2, texte: 'Le lendemain, tu t’assieds en deux étapes.' } } ] },
  { id: 'trajet1', pour: ['trajet', 'bureau'], qui: 'Le vestiaire du bureau', texte: 'Tu arrives en courant depuis un mois. Tes affaires de rechange sont restées dans l’entrée. Chez toi. Réunion dans douze minutes.', choix: [
    { nom: 'Y aller en short', effet: { travail: -8, moral: 6, texte: '« Ce projet a de bonnes jambes », a dit la cheffe. Personne n’a ri. Toi, un peu.' } },
    { nom: 'Acheter une chemise en bas', cout: { argent: 25 }, effet: { travail: 3, texte: 'Elle gratte. Tu as gardé l’étiquette, au cas où.' } },
    { nom: 'Emprunter le pull de Bruno', effet: { travail: 1, moral: -3, proches: 1, texte: 'Un pull de Noël. Ce n’est pas Noël.' } } ] },
  // Pour tout le monde.
  { id: 'escaliers', qui: 'L’immeuble', texte: 'Panne d’ascenseur jusqu’à vendredi. Sept étages. Les voisins soupirent. Toi, tu as une idée.', choix: [
    { nom: 'Dix montées chaque soir', effet: { comp: { montee: 2.4, renfo: 1.2 }, fatigue: 7, casse: 6, moral: 2, texte: 'Le voisin du quatrième t’a offert un verre d’eau. Puis une chaise.' } },
    { nom: 'Monter les courses de tout le monde', effet: { proches: 6, moral: 6, fatigue: 5, comp: { renfo: 0.8 }, texte: 'Tu connais maintenant le régime alimentaire de tout l’immeuble.' } },
    { nom: 'Monter normalement', effet: { sommeil: 3, moral: -1, texte: 'L’ascenseur remarche. Ton idée, on ne saura jamais.' } } ] },
  { id: 'cinqkm', qui: 'L’affiche de la boulangerie', texte: '« Les Foulées du Jambon. Cinq kilomètres. Premier prix : le jambon. » C’est dimanche.', choix: [
    { nom: 'Prendre un dossard et tout donner', cout: { argent: 10 }, effet: { comp: { vitesse: 2.4, allure: 2, mental: 1 }, fatigue: 10, casse: 7, moral: 7, texte: 'Quatorzième. Le jambon est parti avec un garçon de quinze ans.' } },
    { nom: 'Tenir le stand de crêpes', effet: { proches: 8, moral: 5, argent: 10, charge: 0.85, texte: 'Tu as vu des gens souffrir en mangeant une crêpe. Très instructif.' } },
    { nom: 'Garder tes jambes pour la suite', effet: { moral: -3, progres: 1.05, texte: 'Tu as acheté du jambon. Au détail.' } } ] },
  { id: 'chien', qui: 'Mme Perrin, du deuxième', texte: '« Vous qui courez, vous ne voudriez pas sortir Mirza ? » Mirza est un chien de quarante kilos qui n’a jamais marché au pas.', choix: [
    { nom: 'Courir avec Mirza', effet: { comp: { vitesse: 1.6, descente: 1.6 }, moral: 6, casse: 6, argent: 10, texte: 'Mirza choisit l’allure, le parcours et les pauses. C’est un très bon coach.' } },
    { nom: 'Expliquer que tu as un plan', effet: { proches: -3, progres: 1.04, texte: 'Mirza te regarde partir par la fenêtre, tous les soirs.' } } ] },
  { id: 'appli', qui: 'Ton téléphone', texte: 'Un ami vient de battre ton temps sur la côte de la gare. De deux secondes. Un mercredi à 6 h 10.', choix: [
    { nom: 'Reprendre ta place, ce soir', effet: { comp: { vitesse: 1.6, montee: 1.2 }, moral: 5, fatigue: 8, casse: 8, texte: 'Une seconde de mieux. Tu as posté ça à 23 h avec un seul point final.' } },
    { nom: 'Supprimer l’application', effet: { moral: 2, sommeil: 5, comp: { allure: 1.4 }, proches: 2, progres: 0.97, texte: 'Pour la première fois depuis un an, tu as couru sans savoir à combien.' } },
    { nom: 'Lui mettre un pouce', effet: { moral: -4, comp: { mental: 1 }, texte: 'Un grand moment de maîtrise de soi.' } } ] },
  { id: 'natation', qui: 'La piscine municipale', texte: '« Le bassin repose les jambes », disait la vidéo. La ligne des lents est tenue par trois dames qui discutent.', choix: [
    { nom: 'Nager une heure', cout: { argent: 5 }, effet: { casse: -9, comp: { endurance: 1, recuperation: 1.6 }, moral: 1, charge: 0.9, texte: 'Tu sais tout de l’opération de Monique.' } },
    { nom: 'Rester au bain à bulles', cout: { argent: 5 }, effet: { casse: -5, moral: 5, sommeil: 4, charge: 0.8, texte: 'Ça repose aussi les jambes. Techniquement.' } },
    { nom: 'Aller courir comme prévu', effet: { fatigue: 3, comp: { endurance: 0.8 }, casse: 3, texte: 'Tes cheveux sont secs. C’est déjà ça.' } } ] },
  { id: 'yoga', qui: 'Inès', texte: '« Viens au yoga avec moi jeudi. Tu ne touches plus tes pieds depuis 2019. »', choix: [
    { nom: 'Y aller', cout: { argent: 12 }, effet: { proches: 8, casse: -8, comp: { renfo: 1, mental: 1 }, charge: 0.9, texte: 'Le professeur a dit « on écoute son corps ». Le tien criait.' } },
    { nom: 'T’étirer dans le salon', effet: { casse: -3, proches: -3, comp: { renfo: 0.4 }, texte: 'Tu as touché tes genoux. On progresse.' } },
    { nom: 'Dire que tu as séance', effet: { proches: -7, progres: 1.05, texte: 'C’était vrai. C’est ce qui l’agace.' } } ] },
  { id: 'froid', qui: 'Karim, au bord du lac', texte: '« Trois minutes dans l’eau à huit degrés et tu es neuf. » Karim est déjà dedans. Karim est bleu.', choix: [
    { nom: 'Entrer jusqu’au cou', effet: { comp: { climat: 4, mental: 1.8 }, casse: -4, sommeil: -3, fatigue: 3, texte: 'Tu as découvert une note que tu ne savais pas chanter.' } },
    { nom: 'Tremper un orteil', effet: { comp: { climat: 0.8 }, moral: -2, texte: 'L’orteil est contre.' } },
    { nom: 'Filmer Karim', effet: { moral: 5, proches: 2, progres: 0.96, texte: 'Quarante-deux secondes de vidéo. Trente et une de cris.' } } ] },
  { id: 'test', qui: 'Le stade, un mardi', texte: 'Un médecin du sport propose un test d’effort. Un masque, un tapis roulant, et une vitesse qui monte jusqu’à ce que tu demandes grâce.', choix: [
    { nom: 'Mettre le masque', cout: { argent: 45 }, effet: { comp: { allure: 5, vitesse: 1 }, fatigue: 7, moral: 3, texte: 'Tu connais enfin tes vraies allures. La première est « lentement ».' } },
    { nom: 'Faire un test maison autour du pâté de maisons', effet: { comp: { allure: 1.8 }, fatigue: 6, casse: 4, texte: 'Le facteur t’a chronométré. Il est formel, mais sa montre avance.' } },
    { nom: 'Courir aux sensations', effet: { moral: 1, comp: { mental: 0.6 }, progres: 0.97, texte: 'Tes sensations t’ont dit d’accélérer. Elles disent toujours ça.' } } ] },
  { id: 'horde', qui: 'Ta nièce, 9 ans', texte: '« Karim dit que tu cours vite. Tu cours plus vite que moi ? » Elle a ses baskets qui clignotent.', choix: [
    { nom: 'Accepter le défi', effet: { proches: 9, moral: 6, comp: { vitesse: 0.8 }, casse: 5, charge: 0.9, texte: 'Elle a gagné. Tu n’as pas fait exprès, et c’est bien le problème.' } },
    { nom: 'Lui apprendre à gérer son effort', effet: { proches: 5, comp: { allure: 2 }, charge: 0.92, texte: 'En lui expliquant, tu as enfin compris.' } },
    { nom: 'Dire que tu as mal aux jambes', effet: { proches: -6, sommeil: 4, texte: 'Elle a dit « d’accord ». C’était pire que tout.' } } ] },
  { id: 'canicule', condition: k => !k.vus.includes('retraite'), qui: 'La météo', texte: '34 °C toute la semaine. Le bitume colle. Le seul endroit frais est le rayon surgelés.', choix: [
    { nom: 'Courir à midi, pour t’habituer', effet: { comp: { climat: 5, digestion: 1 }, fatigue: 9, sommeil: -5, moral: -2, texte: 'Ton ombre a abandonné avant toi.' } },
    { nom: 'Te lever à cinq heures', effet: { sommeil: -8, comp: { climat: 1, endurance: 1 }, moral: 3, texte: 'Il faisait 24. Tu as partagé la rue avec le camion-poubelle.' } },
    { nom: 'Attendre que ça passe', effet: { charge: 0.65, sommeil: 3, texte: 'Le rayon surgelés te connaît, maintenant.' } } ] },
  { id: 'benevole', qui: 'Un trail voisin', texte: '« On cherche des bénévoles pour le ravito du kilomètre trente. Sandwich offert. » Ils cherchent depuis trois semaines.', choix: [
    { nom: 'Tenir le ravito', effet: { comp: { digestion: 2, mental: 1.8 }, moral: 6, proches: 2, charge: 0.75, texte: 'Tu as vu ce que mangent ceux qui finissent. Et ce que rendent les autres.' } },
    { nom: 'Courir ta sortie longue', effet: { moral: -1, progres: 1.05, fatigue: 2, texte: 'Quelqu’un d’autre a eu le sandwich.' } } ] },
  { id: 'vieuxplan', qui: 'Un livre, trouvé à la brocante', texte: '« La Course Totale, 1983. » L’auteur conseille le sprint au réveil, la viande crue et la moustache.', choix: [
    { nom: 'Essayer le sprint au réveil', effet: { comp: { vitesse: 2.6 }, casse: 11, sommeil: -5, moral: 3, texte: 'Efficace. Le mollet gauche, lui, est resté en 1983.' } },
    { nom: 'Le lire dans le canapé', cout: { argent: 2 }, effet: { moral: 6, comp: { mental: 1 }, charge: 0.88, texte: 'Chapitre sept : « La douleur est un avis. » Tu l’as encadré.' } },
    { nom: 'Suivre ton plan à toi', effet: { progres: 1.04, moral: -1, texte: 'Sans moustache.' } } ] },
  { id: 'montagne', qui: 'Odile', texte: '« Dimanche je descends le pierrier du Chat. On pose le pied, on ne réfléchit pas. Tu viens ? »', choix: [
    { nom: 'La suivre dans les pierres', cout: { argent: 15 }, effet: { comp: { technique: 3.4, descente: 2.4 }, casse: 9, moral: 5, proches: -4, texte: 'Tu as réfléchi une seule fois. On voit encore la marque.' } },
    { nom: 'La regarder faire', effet: { comp: { technique: 1.2 }, charge: 0.9, moral: 1, texte: 'Soixante-sept ans et aucun bruit. Les pierres ont l’air de lui faire de la place.' } },
    { nom: 'Rester sur du plat', effet: { comp: { endurance: 0.8 }, moral: -2, texte: 'Le canal est très droit. On voit venir l’ennui de loin.' } } ] },
  { id: 'colis', qui: 'Une marque de compléments', texte: '« Bonjour l’athlète ! » Ils t’offrent une poudre verte contre une photo enthousiaste. La poudre sent la mare.', choix: [
    { nom: 'Faire la photo', effet: { argent: 25, moral: -3, proches: -2, texte: 'Trois cents personnes ont vu ton pouce levé. Dont Bruno.' } },
    { nom: 'Goûter la poudre avant une séance', effet: { comp: { digestion: 2.4 }, moral: 1, texte: 'Ton ventre a appris quelque chose sur lui-même.' }, rate: { chance: 0.45, effet: { charge: 0.7, moral: -4, sommeil: -5, comp: { digestion: 2.4 }, texte: 'La mare est revenue. Plusieurs fois dans la nuit.' } } },
    { nom: 'Offrir la boîte à Bruno', effet: { travail: 4, moral: 3, texte: 'Il en met dans son yaourt. Il va très bien. C’est vexant.' } } ] },
  { id: 'photo', qui: 'Ta mère, au téléphone', texte: '« Tu manges, au moins ? On ne te voit plus. Dimanche je fais un gratin. »', choix: [
    { nom: 'Aller manger le gratin', effet: { proches: 11, moral: 6, sommeil: 3, charge: 0.8, texte: 'Tu en as repris trois fois. Elle a gagné, elle le sait.' } },
    { nom: 'Y aller en courant, vingt kilomètres', effet: { proches: 5, comp: { endurance: 2.2, digestion: 1.4 }, fatigue: 9, casse: 6, texte: 'Elle t’a ouvert avec une serviette et un regard. Le gratin a fait le reste.' } },
    { nom: 'Promettre pour le mois prochain', effet: { proches: -8, progres: 1.04, texte: '« Bon. » Un mot, quatre secondes de silence.' } } ] },
  { id: 'vis', qui: 'Karim, avec un air de complot', texte: 'Il a déniché une descente de forêt « que personne ne connaît ». Il y a un panneau. Il est écrit : « Déconseillé ».', choix: [
    { nom: 'Descendre quand même', effet: { comp: { descente: 3.4, technique: 1.6 }, casse: 6, moral: 7, texte: 'On comprend que personne ne la connaisse. On comprend aussi le panneau.' }, rate: { chance: 0.35, effet: { comp: { descente: 2 }, casse: 20, moral: -4, texte: 'La racine était cachée sous les feuilles. Karim aussi, un peu plus loin.' } } },
    { nom: 'Proposer le chemin d’à côté', effet: { comp: { descente: 1.2 }, moral: 1, casse: 2, texte: 'Le chemin d’à côté était très bien. Karim a boudé sur deux kilomètres.' } } ] },
  { id: 'serie', qui: 'Inès, télécommande à la main', texte: '« Dernier épisode. Ce soir. Avec ou sans toi. » Tu as du fractionné. Le suspense est insoutenable.', choix: [
    { nom: 'Regarder la fin', effet: { proches: 8, moral: 4, sommeil: -4, charge: 0.82, texte: 'C’était le jardinier. Depuis le début.' } },
    { nom: 'Faire ta séance, vite', effet: { proches: -6, comp: { vitesse: 1.4 }, fatigue: 3, texte: 'Record personnel. Tu rentres au générique.' } } ] },
  { id: 'coupure', qui: 'Un dimanche, pour rien', texte: 'Pas de message, pas de réunion, pas de séance obligatoire. Cette sensation bizarre s’appelle du temps.', choix: [
    { nom: 'Une longue balade sans montre', effet: { comp: { endurance: 1.8, mental: 1 }, moral: 7, fatigue: 5, proches: -3, texte: 'Tu as pris à gauche là où tu prends toujours à droite.' } },
    { nom: 'Une sieste de compétition', effet: { sommeil: 13, casse: -4, charge: 0.85, texte: 'Trois heures. Le coussin a gardé ton visage.' } },
    { nom: 'Ranger le garage', effet: { proches: 6, argent: 20, moral: -2, texte: 'Tu as retrouvé et revendu un appareil à raclette. Le deuxième.' } } ] },
  { id: 'retraite', condition: k => !k.vus.includes('canicule'), qui: 'Le retour du froid', texte: 'Un sentier gelé, un matin blanc. Chaque pas est une négociation.', choix: [
    { nom: 'Y aller à petits pas', effet: { comp: { technique: 2.4, climat: 2 }, casse: 4, sommeil: -3, moral: 3, texte: 'Tu as négocié pendant huit kilomètres. Une seule rupture des discussions.' } },
    { nom: 'Le tapis de la salle', cout: { argent: 8 }, effet: { comp: { vitesse: 1, allure: 1.2 }, moral: -4, texte: 'Une heure face à une chaîne de cuisine. Tu sais faire le lapin aux pruneaux.' } },
    { nom: 'La couette', effet: { sommeil: 7, charge: 0.75, texte: 'Le sentier, lui, y est encore. Il attend.' } } ] },
];
export const CARTE = Object.fromEntries(CARTES.map(c => [c.id, c])) as Record<string, CarteVie>;
