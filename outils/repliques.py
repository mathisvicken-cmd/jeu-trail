"""Toutes les répliques du jeu : qui parle, ce qui se dit, et comment ça se joue.
Usage : python outils/repliques.py [jeu.json]  ->  écrit src/donnees/repliques.json, et pour la synthèse la liste des textes avec leur voix.
Les consignes de jeu qui servent vraiment à fabriquer les voix sont en anglais, dans outils/voix-consignes.txt et outils/voix-personnages.json : le moteur ne comprend pas celles d'ici, en français.
Une rencontre : ev.<id>.0 au moment de la question, puis ev.<id>.<choix> après la réponse, et .b .c .d pour la suite de l'échange.
« moi » : le coureur ; la réplique existe en deux voix, homme (H) et femme (F)."""
import json, pathlib
V = { # voix : nom affiché par défaut, portrait
 'speaker': ('Le speaker', "Homme français de cinquante ans, speaker de course à pied au micro, voix chaude, puissante et un peu éraillée, léger accent du sud-ouest, gouailleur, il improvise devant la foule"),
 'moiH': ('Toi', "Homme français de vingt-huit ans, voix médium naturelle et jeune, un peu voilée, il parle comme dans la vraie vie, sans articuler exagérément"),
 'moiF': ('Toi', "Femme française de vingt-huit ans, voix médium claire et naturelle, un peu voilée, elle parle comme dans la vraie vie, sans articuler exagérément"),
 'ines': ('Inès', "Jeune femme française de vingt-neuf ans, voix vive, chaleureuse, un grain légèrement rauque, taquine et affectueuse, débit rapide et spontané"),
 'karim': ('Karim', "Homme français de trente-deux ans, voix grave et souriante, copain d'entraînement, détendu, légèrement moqueur, parler de tous les jours"),
 'bruno': ('Bruno', "Homme français de quarante-cinq ans, collègue de bureau grande gueule, voix forte et nasillarde, il ricane"),
 'odile': ('Odile', "Femme française de soixante-cinq ans, ancienne montagnarde, voix grave, sèche et posée, un peu rocailleuse, bienveillante sans le montrer"),
 'cheffe': ('Ta cheffe', "Femme française de quarante-huit ans, cadre, voix posée et ferme, ton professionnel poli mais pressé"),
 'noé': ('Noé, au téléphone', "Homme français de trente et un ans, l'ami de course, voix médium, chaude et un peu cassée, ému mais pudique, il parle au téléphone"),
 'soeur': ('Ta sœur', "Jeune femme française de vingt-cinq ans, voix claire et enjôleuse, elle a quelque chose à demander"),
 'posé': ('Un coureur', "Homme français de trente-huit ans, voix grave et calme, coureur de trail expérimenté, un peu essoufflé car il court en parlant"),
 'jeune': ('Un coureur', "Homme français de vingt-trois ans, voix claire et énergique, essoufflé, il parle en courant"),
 'ananas': ('Dossard 118', "Homme français de trente ans, voix ronde et joviale, frimeur sympathique, il sourit en parlant, il parle en courant"),
 'foot': ('Dossard 239', "Homme français de trente-cinq ans, bon vivant, voix épaisse, complètement essoufflé, il parle entre deux grandes respirations"),
 'blague': ('Une coureuse', "Femme française de trente-trois ans, voix pétillante et complice, elle parle en courant tranquillement, on entend son sourire"),
 'usée': ('Une coureuse', "Femme française de quarante-deux ans, voix médium un peu cassée par la fatigue, sincère, elle parle en courant"),
 'fraîche': ('Une coureuse', "Femme française de vingt-quatre ans, voix légère et vive, elle parle en courant, un peu essoufflée"),
 'béné': ('Une bénévole', "Femme française de cinquante-huit ans, bénévole de ravitaillement, voix ronde, maternelle, rieuse, un peu forte"),
 'bénéH': ('Un bénévole', "Homme français de soixante-quatre ans, bénévole de village, voix grave et rocailleuse, accent montagnard léger, bonhomme"),
 'commissaire': ('Un commissaire', "Homme français de cinquante-cinq ans, commissaire de course, voix sèche et autoritaire, pince-sans-rire"),
 'papi': ('Le vieux monsieur', "Vieil homme français de quatre-vingts ans, voix tremblante, éraillée et joyeuse, de la campagne"),
 'mamie': ('La mamie', "Vieille dame française de soixante-dix-huit ans, voix douce, chevrotante et malicieuse"),
 'photographe': ('Le photographe', "Homme français de quarante ans, photographe, voix enjouée et théâtrale, débit rapide"),
 'maître': ('Le maître de Bernard', "Homme français de soixante ans, promeneur, voix de baryton un peu débordée, gentil"),
 'pêcheur': ('Le pêcheur', "Homme de soixante-cinq ans, pêcheur, fort accent marseillais du midi de la France, voix grave, lente et râpeuse, pince-sans-rire"),
 'berger': ('Le berger', "Homme français de soixante-dix ans, berger, voix grave et traînante, accent provençal, placide"),
 'musher': ('Le meneur de chiens', "Homme français de quarante ans, meneur de chiens de traîneau, voix forte et rauque, il crie par-dessus le bruit"),
 'vigneron': ('Le vigneron', "Homme français de cinquante-cinq ans, vigneron du midi, accent chantant du sud, voix généreuse et ronde"),
 'danseuse': ('Une danseuse', "Femme de trente ans, voix solaire et énergique, elle rit en parlant et doit couvrir le bruit des tambours"),
 'sismo': ('La sismologue', "Femme française de cinquante-deux ans, scientifique passionnée, voix précise, rapide, un peu haut perchée"),
 'thé': ('La dame de l’igloo', "Femme française de quarante-cinq ans, voix basse, feutrée et tranquille"),
 'ski1': ('Un skieur', "Homme français de quarante-cinq ans, voix grave et gourmande, il discute sérieusement en marchant"),
 'ski2': ('L’autre skieur', "Homme français de cinquante ans, voix aiguë et pinailleuse, il discute en marchant"),
 'gamin': ('Un enfant', "Petit garçon français de huit ans, voix aiguë d'enfant, excité et spontané"),
 'gamine': ('Une enfant', "Petite fille française de sept ans, voix aiguë d'enfant, expressive et spontanée"),
 'publicH': ('Dans le public', "Homme français de quarante ans, spectateur enthousiaste au bord du chemin, voix forte"),
 'publicF': ('Dans le public', "Femme française de trente-cinq ans, spectatrice enthousiaste au bord du chemin, voix claire et forte"),
}
L = []
def r(i, v, t, jeu, qui=None): L.append((i, v, t, jeu, qui))
# --- Le speaker
r('depart.1','speaker',"Allez, on se rapproche de l’arche, on se serre un peu ! Y a de la place devant, hein, ils mordent pas !","Ambiance de départ, amusé, il chauffe la foule")
r('depart.2','speaker',"Alors ? Les cuissots, ça va ? … J’ai rien entendu ! Les cuissots, ça va ?","Il interpelle les coureurs, puis hausse la voix, faussement vexé")
r('depart.3','speaker',"On vérifie les lacets, les flasques, le petit pipi de la peur… Voilà, on est bien, là !","Complice et rigolard, débit rapide")
r('parti.1','speaker',"Trois ! Deux ! Un ! Allez, c’est parti !","Compte à rebours crié au micro, l'intensité monte à chaque chiffre, explosion finale")
r('parti.2','speaker',"Trois ! Deux ! Un ! Et bon trail à tous !","Compte à rebours crié au micro, l'intensité monte à chaque chiffre, explosion finale")
r('arrivee.1','speaker',"Oh la belle arrivée, ça ! Allez, on l’applaudit, faites du bruit, faites du bruit !","Très enthousiaste, il crie dans le micro")
r('arrivee.2','speaker',"Et voilà, c’est fini, c’est fait, c’est dans les jambes ! Bravo, champion, tu peux t’asseoir !".replace('champion','toi'),"Très enthousiaste, chaleureux, essoufflé d'avoir crié")
r('arrivee.record','speaker',"Oh là là là là, mais regardez-moi ce chrono ! Mais c’est énorme ! Énorme !","Il n'en revient pas, il hurle de joie")
r('arrivee.rate','speaker',"Alors, la barrière horaire est tombée… mais franchement, chapeau. On l’applaudit quand même, et fort !","Un peu déçu puis sincèrement admiratif")
r('dernier','speaker',"Attendez, attendez… ça bouge au bout de la ligne droite ! Allez, on l’accompagne jusqu’ici !","Il découvre quelqu'un au loin, le suspense monte, puis il lance la foule")
r('annonce.1','speaker',"Oui, le voilà, dossard cent trente-sept ! Allez, tout le monde, jusqu’à la ligne, plus fort !","Il reconnaît le dossard et fait monter la foule, il crie dans le micro")
r('annonce.2','speaker',"Cent trente-sept ! Cent trente-sept ! Mais écoutez-moi ce bruit ! Allez, viens, viens, viens !","Il scande le numéro, porté par la foule")
# --- Après la ligne : la médaille, le verre, Inès, puis Noé au téléphone. « rate » : hors délai, sans médaille.
r('fin.medaille','béné',"Baisse un peu la tête… Voilà. Celle-là, elle est à toi, et personne te la reprend.","Elle passe la médaille autour du cou, émue, tout doucement")
r('fin.boire','bénéH',"Tiens, bois un coup. Doucement, hein… t’as le temps, maintenant.","Bonhomme, il tend un gobelet")
r('fin.ines','ines',"T’es là… Oh, t’es là. Viens là. Je t’ai vu depuis le virage, j’ai crié comme une folle.","Elle le serre dans ses bras, elle rit et elle pleure un peu")
r('fin.ines.rate','ines',"Viens là. Hé… c’est rien. T’as été jusqu’au bout, et moi, j’ai tout vu.","Elle le console, tout bas, très tendre")
r('fin.tel','ines',"Tiens, c’est Noé. Il est au bout du fil depuis dix minutes.","Elle tend le téléphone, elle sourit")
r('fin.noe','noé',"Dis rien, j’ai tout entendu. Le speaker, les gens, tout… T’as fini. Bon sang, t’as fini.","Au téléphone, il se retient de pleurer, fier")
r('fin.noe.rate','noé',"J’ai entendu, pour la barrière… C’est pas grave. Tu y retournes, et on la reprépare ensemble.","Au téléphone, calme, il rassure, sincère")
r('fin.moi.H','moiH',"On l’a fait… Tu m’entends ? On l’a fait.","À Noé, au téléphone, à bout de souffle, il rit et sa voix se casse")
r('fin.moi.F','moiF',"On l’a fait… Tu m’entends ? On l’a fait.","À Noé, au téléphone, à bout de souffle, elle rit et sa voix se casse")
# --- Au bord du chemin
r('public.1','publicH',"Allez, allez, allez ! T’es bien, là, t’es bien !","Encouragements criés, sincères")
r('public.2','publicF',"Ouais ! Lâche rien ! Relance, relance !","Encouragements criés, très énergique")
r('public.3','publicH',"Allez courage, le plus dur est fait ! … Enfin, presque !","Crié gaiement, puis petit aparté embarrassé")
r('public.4','publicF',"Allez ! Y a du saucisson, en haut !","Crié en riant")
r('public.5','publicH',"Bravo ! Chapeau, vraiment !","Admiratif, sincère, à voix forte")
r('public.6','gamin',"Allez ! Cours ! Cours, cours, cours !","Il crie, surexcité")
r('public.7','papi',"Oh, de mon temps, on montait ça en sabots… et on redescendait avec les vaches.","Il bougonne avec malice")
r('public.8','mamie',"Vous voulez pas vous asseoir cinq minutes ? Vous êtes tout rouge, mon petit.".replace('tout rouge, mon petit','dans un état'),"Inquiète et gentille")
# --- Dans le peloton
r('peloton.1','jeune',"Je passe à gauche ! … Merci !","Il prévient en doublant, essoufflé et poli")
r('peloton.2','fraîche',"À droite ! Merci, bonne course !","Elle prévient en doublant, souriante, essoufflée")
r('peloton.3','posé',"Pfff… Elle est raide, celle-là, hein.","Il souffle fort, complice")
r('peloton.4','usée',"Allez… On reste ensemble, ça passera mieux.","Fatiguée mais solidaire, essoufflée")
r('peloton.5','jeune',"Il reste combien de déniv’, tu sais ?","Essoufflé, inquiet")
r('peloton.6','fraîche',"Joli rythme ! T’es super régulier, là. Je m’accroche.".replace('T’es super régulier, là. ','Ça déroule, là. '),"Admirative, essoufflée, naturelle")
# --- Ravitos
r('ravito.1','bénéH',"Allez, venez, venez ! Y a de l’eau, du Coca, de la soupe… et du Beaufort !".replace('du Coca','du cola'),"Il interpelle les coureurs, jovial, et garde le meilleur pour la fin")
r('ravito.2','béné',"Allez, viens là, toi, t’es tout pâle ! Qu’est-ce que je te sers ?".replace('t’es tout pâle','t’as une petite mine'),"Maternelle, énergique")
r('ravito.3','béné',"Tu veux du salé, du sucré ? Prends les deux, va, personne regarde.","Complice, elle baisse un peu la voix à la fin")
r('ravito.boire','bénéH',"Tiens. Doucement, hein, par petites gorgées.","Bienveillant, tranquille")
r('ravito.banc','béné',"Houlà, non, non… Tu t’assois, tu te relèves plus, hein ! Bon. Deux minutes.","Elle proteste, puis cède en souriant")
# --- Toi. Trois états : f frais, p à la peine, b à bout. Le jeu choisit d'après l'effort du moment ; le chiffre distingue deux phrases du même état.
def moi(i,**etats):
    for e,(t,jeu) in etats.items(): r(f'moi.{i}.{e}','moi',t,jeu)
moi('doux', f=("Tranquille… On déroule, on se crame pas.","Il se parle à mi-voix en courant, calme"), f2=("Là, je pourrais tenir des heures, moi.","Détendu, il sourit"), p=("Doucement… doucement. Souffle un peu.","Il se calme, il reprend son souffle"), b=("Un pas… encore un pas…","À bout, presque un murmure"))
moi('moyen', f=("Voilà. Ça, c’est mon rythme.","À mi-voix, satisfait"), f2=("Allez, ça roule, là. Ça roule bien.","Content, léger"), p=("Ça tient… Allez… ça tient.","Essoufflé, il se rassure"), b=("Avance. Avance… c’est tout.","Vidé, têtu"))
moi('fort', f=("Allez, là, on envoie !","Il se motive, joyeux"), p=("Allez… Allez ! Lâche rien !","Il serre les dents"), b=("Encore un peu… Allez… encore un peu…","À la limite, la voix qui casse"))
moi('montee', f=("Petits pas… et on regarde pas en haut.","Concentré"), p=("Pff… Petits pas… petits pas…","Très essoufflé"), p2=("Oh, elle est raide… elle est raide, celle-là.","Très essoufflé, un petit rire"), b=("Mais ça finit jamais… Ça finit jamais, cette montée…","Au bord des larmes"))
moi('descente', f=("Ouh, ça descend ! Souple, souple…","Il s'amuse"), p=("Les pieds… Regarde tes pieds…","Concentré, essoufflé"), b=("Oh, mes cuisses… Doucement… doucement…","Chaque pas fait mal"))
moi('creux', b=("Non… Non, là… j’ai plus rien. Plus rien du tout.","Vidé, la voix qui tombe"))
moi('creux2', b=("Mais qu’est-ce que je fous là, moi…","Découragé, il rit jaune"))
moi('remonte', p=("Attends… Ça revient, ça. Mais ouais… ça revient !","Incrédule, puis heureux"))
moi('fin', f=("L’arche… C’est l’arche ! Allez !","Il exulte"), p=("C’est l’arche… Oh, c’est l’arche ! Allez, allez, allez !","L'émotion monte, il crie"), b=("Elle est là… Elle est là, l’arche… Oh là là…","Il pleure presque"))
moi('bien', f=("Oh, j’ai des bonnes jambes, aujourd’hui.","Agréablement surpris"), f2=("Franchement… qu’est-ce qu’on est bien, là.","Il savoure, il sourit"))
moi('mal', p=("Aïe… Oh, les cuisses… Aïe, aïe, aïe…","Il grimace"), b=("J’ai mal partout… Partout, partout…","Il gémit, dents serrées"))
moi('manger', f=("Allez, un petit truc, avant d’avoir faim.","À mi-voix, raisonnable"), p=("Faut manger… Même si ça passe pas… faut manger.","Écœuré, essoufflé"))
moi('merci', f=("Merci ! Merci beaucoup !","Reconnaissant, souriant"), p=("Merci… Oh, merci… vous êtes gentils.","Essoufflé, touché"))
moi('chute', p=("Ah ! … Oh, la vache… Ça va… Ça va, rien de cassé.","Il vient de tomber, secoué, puis il se rassure"))
moi('soif', f=("Faut que je boive, là. J’ai la bouche en carton.","À mi-voix, bouche sèche"), b=("De l’eau… Il me faut de l’eau…","Gorge sèche, faible"))
moi('ouf', p=("Ouf… Bon. C’est derrière.","Un grand soupir"))
# --- Rencontres. Mélèzes et partout.
r('ev.bouchon.0','posé',"Bon ben voilà… C’est les soldes.","Résigné et drôle, il piétine dans une file")
r('ev.bouchon.talus','fraîche',"Eh ! Ça double pas dans les orties, normalement !","Elle proteste en riant")
r('ev.bouchon.attendre','posé',"T’en fais pas, va. On les reprendra tous dans la bosse.","Calme, complice")
r('ev.enfants.0','gamin',"Tape là ! Tape là ! Tape dans ma main !","Il crie, surexcité, impatient")
r('ev.enfants.taper','gamine',"Il m’a tapé la main ! T’as vu ? T’as vu ?".replace('Il m’a tapé la main','Je l’ai eue, la main'),"Folle de joie")
r('ev.enfants.passer','gamine',"Oh… Même pas la mienne ?","Déçue, petite voix triste")
r('ev.rival.0','ananas',"Salut ! Elle est chouette, cette montée, non ? Moi, les côtes, ça me repose.","Frimeur, tout sourire, presque pas essoufflé")
r('ev.rival.suivre','ananas',"Oh oh ! Ça veut jouer ! Allez, viens, viens !","Ravi du défi, il accélère")
r('ev.rival.laisser','moi',"Vas-y, vas-y. On se revoit plus haut.","Tranquille, sûr de lui, essoufflé")
r('ev.rival.laisser.b','ananas',"Je te garde une bière !","Il crie en s'éloignant, joyeux")
r('ev.compagnon.0','blague',"Ah, ben voilà quelqu’un ! Je parlais toute seule, là. On finit la bosse ensemble ? J’ai une blague… mais faut pas être pressé.","Contente d'être rattrapée, complice, un peu essoufflée")
r('ev.compagnon.ensemble','moi',"Vas-y, raconte. De toute façon, j’ai pas mieux à faire.","Amusé, essoufflé")
r('ev.compagnon.ensemble.b','blague',"Alors. C’est un traileur qui arrive au paradis. Saint Pierre lui dit : c’est tout droit, plus qu’une petite bosse. Eh ben… il est toujours en train de monter !","Elle raconte une blague en courant, elle ménage le suspense, puis éclate de rire à la fin")
r('ev.compagnon.ensemble.c','moi',"Ah ouais. Ah ouais, d’accord… Elle est nulle.","Il rit malgré lui, essoufflé")
r('ev.compagnon.seul','moi',"Je vais filer, moi. Tu me la gardes pour l’arrivée ?","Gentil, un peu désolé, essoufflé")
r('ev.compagnon.seul.b','blague',"Ça marche ! T’as intérêt à rire, hein !","Elle crie derrière, enjouée")
r('ev.raccourci.couper.rate','commissaire',"Hep, hep, hep ! Le sentier, il est là-bas. Deux minutes de pénalité.","Sec, blasé, il a l'habitude")
r('ev.raccourci.couper.rate.b','moi',"Oh non… Pardon. J’avais pas vu.","Penaud, de mauvaise foi")
r('ev.balise.verifier','moi',"Oh ! Oh, les gars ! C’est par là, la rubalise !","Il crie de loin, les mains en porte-voix")
r('ev.balise.verifier.b','posé',"Ah, bien vu ! Merci ! On partait pour l’Italie, nous.","Soulagé, il rigole, essoufflé")
r('ev.balise.suivre.rate','usée',"Euh… Ça fait un moment qu’on a pas vu de balise, non ?","Doute, un peu inquiète")
r('ev.cloche.0','papi',"Allez, mon gars ! Allez ! Encore un petit coup de cul !".replace('mon gars','Camembert'),"Il crie de sa voix cassée, très joyeux")
r('ev.cloche.relancer','papi',"Ah, ça, c’est de la guibole ! Ça, c’est de la guibole !","Il exulte, voix cassée")
r('ev.cloche.tete','papi',"C’est bien, ça ! Garde du jus !","Il approuve, voix cassée, chaleureux")
r('ev.blesse.0','jeune',"Ah… ah, ça va, ça va… J’ai entendu crac, mais ça va.","Il souffre beaucoup et fait semblant que non, dents serrées")
r('ev.blesse.rester','moi',"Bouge pas. J’ai appelé les secours, ils montent. Tu t’appelles comment ?","Calme, rassurant, essoufflé")
r('ev.blesse.rester.b','jeune',"Théo. T’es un amour, franchement. Tu flingues ta course, là.","Touché, il souffre, un petit rire")
r('ev.blesse.rester.c','moi',"T’inquiète. Elle sera encore là demain, la montagne.","Doux, sincère")
r('ev.blesse.signaler','moi',"Je préviens les bénévoles, ils sont juste après. Tu bouges pas, hein !","Pressé mais attentionné")
r('ev.blesse.signaler.b','jeune',"Non non, là… j’ai pas prévu d’aller loin.","Il plaisante malgré la douleur")
r('ev.blesse.passer','jeune',"Non mais allez-y, allez-y… Ça va.","Voix serrée, il ment mal")
r('ev.soif.0','usée',"Dis… T’aurais pas un fond d’eau ? J’ai mal géré, là… je suis à sec.","Gênée, bouche sèche, fatiguée")
r('ev.soif.donner','moi',"Tiens, vas-y. Mais si, bois, je te dis.","Généreux, simple")
r('ev.soif.donner.b','usée',"Oh, tu me sauves la vie. Vraiment. Merci.","Immense soulagement, sincère")
r('ev.soif.refuser','moi',"Je suis désolé… j’en ai à peine pour moi.".replace('Je suis désolé','Franchement'),"Mal à l'aise, désolé")
r('ev.soif.refuser.b','usée',"Non, non, je comprends. T’inquiète. Bonne course.","Déçue, elle le cache")
r('ev.ananas.0','ananas',"Ah, te revoilà… J’ai fait le malin, hein ?","Vidé, il sourit piteusement, très essoufflé")
r('ev.ananas.encourager','moi',"Allez, viens. Tu te mets derrière et tu réfléchis plus.","Encourageant, essoufflé")
r('ev.ananas.encourager.b','ananas',"D’accord. D’accord, d’accord… J’arrive.","Il se remet en marche, il souffle, reconnaissant")
r('ev.ananas.doubler','ananas',"Vas-y, vas-y… Garde-moi une bière !","Bon perdant, exténué, il crie à la fin")
r('ev.ines.0','ines',"Ouais ! Allez ! Allez, mon cœur ! Je suis là ! Je suis là !","Elle hurle de joie, elle saute sur place")
r('ev.ines.bras','ines',"Oh là là, mais t’es trempé… Mais tu pues ! Allez, file, file !".replace('t’es trempé','t’es en nage'),"Tendre, émue, puis elle éclate de rire")
r('ev.ines.bras.b','moi',"Je t’aime. Je reviens.","Ému, à bout de souffle, il sourit")
r('ev.ines.signe','ines',"Cours ! Cours, t’arrête pas ! J’ai mis trois heures à la faire, la pancarte !","Elle crie en riant")
r('ev.debutant.0','foot',"Eh… c’est encore loin… l’arrivée ?","À l'agonie, comique, il cherche son air")
r('ev.debutant.conseil','moi',"Marche dans les côtes. Tout le monde marche dans les côtes. Tu cours quand ça descend.","Gentil, il donne un tuyau")
r('ev.debutant.conseil.b','foot',"Ah bon ? On a le droit ? … Oh, putain, merci.".replace('Oh, putain, merci','Oh, la vache, merci'),"Il n'en revient pas, immense soulagement")
r('ev.debutant.sourire','moi',"On y est presque !","Faussement enthousiaste, il ment avec un grand sourire")
r('ev.debutant.sourire.b','foot',"C’est vrai ? Alors j’envoie !","Naïf, ravi, il repart à fond")
r('ev.chien.rendre','maître',"Bernard ! Bernard, au pied ! … Ah, merci, hein. Il fait ça à chaque course.","Il crie après son chien, puis remercie, gêné")
r('ev.chien.suivre','maître',"Bernard ! Bernard, reviens ! Oh, mais c’est pas vrai…","Il crie au loin, puis il se décourage")
r('ev.batonscoup.dire','moi',"Eh, attention à tes bâtons, derrière !","Ferme mais poli, essoufflé")
r('ev.batonscoup.dire.b','posé',"Oh, pardon ! Je t’avais pas entendu. Je t’ai pas piqué, au moins ?".replace('entendu','vu'),"Confus, sincèrement désolé")
r('ev.photographe.0','photographe',"Allez, on relève la tête ! On sourit ! Ça descend, ça descend !","Il dirige les coureurs en criant, joueur")
r('ev.photographe.courir','photographe',"Oh, magnifique ! Ça, c’est la couverture !","Enthousiaste, théâtral")
r('ev.photographe.marcher','photographe',"Ah, on assume ? J’adore. C’est très… authentique.","Taquin, une petite hésitation avant le dernier mot")
r('ev.genoupierre.0','jeune',"Pierre ! Pierre ! Attention, dessous !","Il hurle un avertissement, urgence réelle")
r('ev.genoupierre.abri','jeune',"C’est bon, en bas ? Personne a rien ?","Il crie de loin, inquiet")
r('ev.brume.attendre','moi',"Y a quelqu’un ?","Il appelle dans le brouillard, pas rassuré")
r('ev.brume.attendre.b','fraîche',"Oui, ici ! Oh, t’es là, super. On reste collés, d’accord ?","Soulagée, elle s'approche")
r('ev.veste2.0','usée',"Non mais ça va… j’ai juste… un petit coup de froid.","Elle grelotte, claque des dents, voix faible")
r('ev.veste2.preter','moi',"Tiens, enfile ça. Si, si. Moi, je cours, j’ai chaud.","Ferme et gentil")
r('ev.veste2.preter.b','usée',"Merci… Je te la rends à l’arrivée. Promis.","Elle grelotte, très touchée")
r('ev.veste2.lever','moi',"Allez, debout. On repart doucement, mais on repart. Tu restes à côté de moi.","Rassurant, énergique")
r('ev.veste2.lever.b','usée',"D’accord… D’accord. Parle-moi, ça m’aide.","Elle claque des dents, elle s'accroche")
r('ev.veste2.prevenir','moi',"Bouge pas de là, j’envoie quelqu’un. Cinq minutes !","Pressé, attentionné")
r('ev.vaches.attendre','moi',"Prenez votre temps, madame.","Pince-sans-rire, amusé")
r('ev.vaches.parler','moi',"Bonjour. Excusez-moi… vous pourriez vous pousser un peu ?","Très poli, il s'adresse sérieusement à une vache")
r('ev.train.0','posé',"Cale-toi derrière, si tu veux. On relance pas, on déroule.","Calme, accueillant, en courant")
r('ev.train.monter','moi',"Impec. Je prends la roue.","Content, essoufflé")
r('ev.train.seul','moi',"Merci, je vais y aller à ma main.","Poli, essoufflé")
r('ev.verre.0','mamie',"Allez, une petite part de tarte ! C’est les myrtilles du jardin !","Elle appelle gentiment les coureurs")
r('ev.verre.tarte','mamie',"Alors ? Ça vaut bien vos petits tubes, là, non ?","Fière d'elle, malicieuse")
r('ev.verre.tarte.b','moi',"Mmh… Ah ouais. Ah ouais, rien à voir.","La bouche pleine, il se régale")
r('ev.verre.merci','moi',"Merci, madame ! L’année prochaine, promis !","Souriant, il crie en passant")
r('ev.micro.0','speaker',"Et qui c’est qui nous arrive, là ? Ah, là, y a du monde qui l’attend ! Allez, plus fort que ça !","Il chauffe la foule au micro, voix lointaine et puissante")
r('ev.duel.0','usée',"Alors ? On se tire la bourre… ou on finit ensemble ?","Taquine, essoufflée, elle sourit")
r('ev.duel.main','moi',"Ensemble. Allez, donne-moi la main.","Ému, essoufflé")
r('ev.duel.main.b','usée',"Oh… Je vais pleurer, moi.","La voix qui tremble, elle rit et elle pleure")
r('ev.duel.coller.rate','usée',"Ha ! Je l’ai eue, celle-là ! … Bien joué, hein.","Triomphante, puis fair-play, à bout de souffle")
# --- Le Sentier des Douaniers
r('ev.filets.0','pêcheur',"Oh, doucement, les fusées… Mes filets, c’est pas une corde à sauter.","Lent, pince-sans-rire")
r('ev.filets.sauter','pêcheur',"Mouais… C’est pas mal. C’est pas mal.","Il apprécie en connaisseur, sans le montrer")
r('ev.filets.sauter.rate','pêcheur',"Té ! Belle prise, ce matin !","Il éclate de rire")
r('ev.filets.aider','pêcheur',"Tu passes dessous… tu reviens… et tu serres. Voilà. Tu cherches du travail ?","Pédagogue, lent, puis taquin")
r('ev.chatport.caresser','moi',"Salut, toi. Ben dis donc, t’as la belle vie…","Tendre, à voix basse, il parle à un chat")
r('ev.chevres.0','berger',"Elles vont bouger, elles vont bouger… Faut pas les brusquer, c’est tout.","Placide, absolument pas pressé")
r('ev.chevres.belier','berger',"Attends, attends ! Refais-le, je filme !","Il se tord de rire")
r('ev.chevres.attendre','berger',"Ah, vous voyez ? Qu’est-ce que je disais.","Placide, satisfait")
r('ev.crique.tremper','moi',"Oh la vache… Oh, que ça fait du bien.","Saisi par le froid, puis soupir de plaisir")
r('ev.mariage.0','photographe',"On bouge plus ! … Là, derrière, le short, on bouge plus !","Autoritaire et pressé, puis surpris")
r('ev.mariage.photo','mamie',"C’est qui, celui-là, en short ? C’est de ton côté ?".replace('celui-là, en short','en short, là'),"Elle chuchote fort, perplexe")
r('ev.vigneron.0','vigneron',"Oh ! Viens goûter ça ! C’est du soleil, ça, c’est pas du gel !","Généreux, accent chantant")
r('ev.vigneron.gouter','moi',"Mmh ! Ah ouais, c’est autre chose !","La bouche pleine, il se régale")
r('ev.vigneron.gouter.b','vigneron',"Eh ! Et les pépins, tu les craches loin, hein ! C’est la tradition !","Il rit, fier")
r('ev.vigneron.merci','vigneron',"Reviens en octobre, alors ! Ça se boira !","Il crie, bon vivant")
# --- La Coulée Noire
r('ev.tambours.danser','danseuse',"Les épaules ! Lâche les épaules ! Voilà ! Ah, tu vois, quand tu veux !","Elle crie par-dessus les tambours, en riant")
r('ev.cochon.raccrocher','moi',"Rends-moi ça… Allez… Non, c’est pas à manger, ça.","Il négocie avec un cochon, patient, amusé")
r('ev.grondement.arreter','moi',"Oh… Oh oh oh. C’était quoi, ça ?","Inquiet, à mi-voix, il se fige")
r('ev.fumerolle.traverser.rate','moi',"Oh, la vache… Ça pue l’œuf pourri !","Il tousse, dégoûté")
r('ev.sismo.0','sismo',"Doucement, doucement, s’il vous plaît ! Chaque fois que vous passez, j’ai un séisme, moi !","Affolée, passionnée, rapide")
r('ev.sismo.sauter','sismo',"Un virgule deux ! Vous avez fait un virgule deux ! Attendez, je le note !","Surexcitée, ravie")
r('ev.sismo.doucement','sismo',"Voilà… Parfait… Une plume. Merci.","Elle chuchote, soulagée")
r('ev.tunnel.crier','moi',"Y a quelqu’un ?","Il crie fort et long pour entendre l'écho, amusé")
r('ev.sable.bottes','moi',"Wouhou !","Il hurle de joie en dévalant une pente")
r('ev.mangue.0','gamin',"Mangues ! Mangues, prix d’ami ! Faut juste dire que c’est la meilleure !","Vendeur de marché, sûr de lui",'Le gamin')
r('ev.mangue.prendre','moi',"Oh là là… C’est la meilleure de ma vie.","La bouche pleine, il se régale, complice")
r('ev.mangue.prendre.b','gamin',"Je sais.","Très fier, tout tranquille",'Le gamin')
r('ev.mangue.merci','gamin',"Pff… C’est ce qu’ils disent tous.","Blasé, déçu",'Le gamin')
# --- La Trace Blanche
r('ev.boules.0','gamin',"Chut, chut ! Attends… attends… Maintenant ! Feu !","Il chuchote, conspirateur, puis il hurle")
r('ev.boules.repondre','gamine',"Eh ! Mais c’est de la triche ! T’es un grand !".replace('T’es un grand','Les grands, ça compte pas'),"Outrée, morte de rire")
r('ev.boules.encaisser','gamin',"En plein dans la tête ! Ouais !","Il exulte")
r('ev.traineau.0','musher',"Attention devant ! Attention ! J’ai pas de freins !","Il hurle, urgence, par-dessus le bruit")
r('ev.traineau.ecarter','musher',"Merci ! Bonne course !","Il crie en passant, joyeux")
r('ev.skieurs.0','ski1',"Non mais le reblochon, tu le sors une heure avant. Une heure. Minimum.","Très sérieux, catégorique")
r('ev.skieurs.trace','ski2',"Et la croûte ? Tu la manges, toi, la croûte ?","Il pinaille, soupçonneux")
r('ev.skieurs.trace.b','ski1',"Ben évidemment que je mange la croûte ! Mais t’es qui, toi ?","Scandalisé, comique")
r('ev.skieurs.poudreuse','moi',"Pardon, messieurs ! … Et moi, je la mange, la croûte !","Il double en riant, essoufflé")
r('ev.igloo.0','thé',"Un petit thé ? Il est chaud.","Tranquille, comme si c'était normal")
r('ev.igloo.the','thé',"Souffle dessus. Y a de la cannelle… et un peu de génépi.","Douce, puis complice")
r('ev.igloo.the.b','moi',"Ah oui. Ah oui, je le sens, le génépi.","Surpris par l'alcool, la voix un peu étranglée, amusé")
r('ev.igloo.merci','thé',"Au retour, alors. Elle est toujours chaude.","Tranquille")
r('ev.glisse.0','gamin',"Tiens, je te la prête ! Mais faut crier ! Sinon ça marche pas !","Très sérieux, excité")
r('ev.glisse.luge','moi',"Aaaah ! Ouais !","Il hurle de joie et de peur dans la pente")
r('ev.glisse.luge.b','gamin',"Plus fort ! On t’entend pas !","Il crie de loin, mort de rire")
r('ev.glisse.fesses','moi',"Oh non, oh non, oh non… Wouhou !","Il panique, puis il hurle de joie")
r('ev.renard.regarder','moi',"Oh… Regarde-moi ça. Bouge pas, bouge pas…","Il chuchote, émerveillé")
r('ev.arbre.sauter.rate','moi',"Aïe ! Le tibia, le tibia, le tibia…","Il s'est cogné, il sautille de douleur")
r('ev.vue.regarder','moi',"Oh là là… Bon. Ça, au moins, personne pourra me l’enlever.","Il souffle, émerveillé, ému, à mi-voix")
r('ev.caillou.enlever','moi',"C’est ça ? C’est ce truc minuscule qui…","Incrédule, il regarde un tout petit caillou")
r('ev.crampe.etirer','moi',"Aïe, aïe, aïe… Doucement… Voilà… Voilà.","Il s'étire, il grimace, puis ça se détend")
r('ev.isard.monter','moi',"Toi, t’as pas de barrière horaire, hein…","Essoufflé, il parle à un chamois, envieux")
# --- La vie, avant la course
r('vie.anniversaire','ines',"Samedi, c’est mon anniversaire. Et non, une sortie de deux heures avant le gâteau, ça ne compte pas comme être là.","Taquine mais ferme")
r('vie.discussion','ines',"J’aimerais juste ne pas avoir à prendre un dossard pour te voir.","Triste, douce, sans colère")
r('vie.lambert','cheffe',"Il me faudrait quelqu’un sur le dossier Lambert. Trois soirées. C’est payé en plus, évidemment.","Polie, pressée")
r('vie.lambert2','cheffe',"Vu ton travail sur Lambert, j’ai pensé à toi pour Lambert, tome deux.","Faussement flatteuse")
r('vie.karim','karim',"Sortie ce soir. Tranquille, promis.","Il ment, il a le sourire")
r('vie.odile','odile',"Tu cours là où il faut marcher. Je monte ici tous les mercredis matin, si tu veux apprendre.","Sèche, puis presque gentille")
r('vie.rameur','ines',"Il y a un vide-grenier dimanche. On pourrait enfin se débarrasser de ton rameur.","Pleine d'espoir, malicieuse")
r('vie.bruno','bruno',"Dix kilomètres en montagne ? Le jour où l’ascenseur était en panne, tu as pris un congé !","Il se moque, il ricane")
r('vie.bruno2','bruno',"Bon. On annule le pari, je te donne quinze euros, et on n’en parle plus ?","Inquiet, il négocie")
r('vie.demenagement','soeur',"Dis… Tu fais du sport, toi, non ?","Enjôleuse, elle prépare un mauvais coup")
r('vie.stage','karim',"Un club organise deux jours de descente en montagne. Il reste une place dans ma voiture.","Enthousiaste, tentateur")
r('vie.recadrage','cheffe',"Tu as l’esprit ailleurs, en ce moment. Je dois m’inquiéter ?","Froide, un peu inquiète")
A = pathlib.Path(__file__).resolve().parent.parent
textes, jeu = {}, {}
ENFANT = {'gamin', 'gamine'}
for i, v, t, j, qui in L:
    t = t.replace("'", "’")
    for vv, k in ([('moiH', i + '.H'), ('moiF', i + '.F')] if v == 'moi' else [(v, i)]):
        assert k not in textes, k
        jj = j if vv != 'moiF' else j.replace("Il s'", "Elle s'").replace('Il ', 'Elle ').replace(' il ', ' elle ').replace('il se', 'elle se').replace('lui-même', 'elle-même')
        textes[k] = {'qui': qui or V[vv][0], 'voix': vv, 'texte': t}; jeu[k] = {'voix': vv, 'portrait': V[vv][1], 'jeu': jj, 'texte': t}
if __name__ == '__main__':
    (A / 'src/donnees/repliques.json').write_text(json.dumps(textes, ensure_ascii=False, indent=1))
    import sys
    if len(sys.argv) > 1: pathlib.Path(sys.argv[1]).write_text(json.dumps(jeu, ensure_ascii=False, indent=1))
    print(len(textes), 'répliques', sum(len(x['texte']) for x in textes.values()), 'signes')
