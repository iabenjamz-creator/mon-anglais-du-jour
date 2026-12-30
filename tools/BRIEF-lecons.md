# Brief : écrire des leçons d'anglais pour « Mon anglais du jour »

## Pour qui
Ben, Français de Nîmes, grand débutant (A1) qui veut parler anglais tranquillement en voyage. Il apprend 10 minutes par jour, tout à l'oral (il écoute, répète à voix haute, rien à écrire). Il est commercial chez un fabricant de peinture (il vend de la peinture aux professionnels), marié, deux filles. Il a visité l'île Maurice. Les scènes se passent en voyage (hôtel, plage, ville, excursions, marché, resto, taxi) ou dans des rencontres avec des anglophones.

## Format d'UNE leçon (objet JSON)
```json
{
 "day": 36,
 "w": 6,
 "t": "Mon métier",
 "role": "un voisin de table au petit-déjeuner",
 "sc": "Au petit-déjeuner de l'hôtel, ton voisin te demande ce que tu fais dans la vie.",
 "p": [
  ["I work for a paint company.", "Je travaille pour une entreprise de peinture.", "aï OUEURK for eu PÉÏNT KEUM-peu-ni", "What do you do?", "Qu'est-ce que vous faites dans la vie ?"],
  ["I'm a sales rep.", "Je suis commercial.", "aïm eu SÉÏLZ rèp", "Do you work in a shop?", "Vous travaillez dans un magasin ?"],
  ["I sell paint to professionals.", "Je vends de la peinture aux professionnels.", "aï SÈL PÉÏNT tou pro-FÈ-cheu-neulz"],
  ["I like my job.", "J'aime mon travail.", "aï laïk maï DJOB", "Do you like it?", "Vous aimez ça ?"],
  ["And you, what do you do?", "Et vous, que faites-vous ?", "ènd YOU, ouot dou you DOU"]
 ],
 "g": {
  "t": "Le présent simple : I work, I live, I have",
  "x": "Pour parler de sa vie de tous les jours, le verbe reste tel quel après <b>I</b>, <b>you</b>, <b>we</b>, <b>they</b> : I work, I live, I have. Pas de terminaison à apprendre.",
  "ex": [
   ["I live in the south of France.", "J'habite dans le sud de la France.", "aï LIV in zeu SAOUTH ov FRÈNSS"],
   ["I work every day.", "Je travaille tous les jours.", "aï OUEURK È-vri DÉÏ"],
   ["We have two daughters.", "Nous avons deux filles.", "oui hèv tou DÔ-teurz"]
  ],
  "say": [
   ["I live in Nîmes.", "J'habite à Nîmes.", "aï LIV in NÎM"],
   ["I have a car.", "J'ai une voiture.", "aï hèv eu CAR"]
  ]
 }
}
```

Règles :
- `day` : le numéro du jour ; `w` : la semaine = partie entière de (day-1)/7 + 1.
- `t` : titre court en français (2 à 5 mots). `role` : qui parle à Ben (en français, minuscule initiale, ex. « le serveur », « une voisine de table »). `sc` : la scène en une phrase, en français, tutoiement.
- `p` : exactement 5 phrases. Chaque phrase = [anglais, français, prononciation] ou [anglais, français, prononciation, réplique de l'interlocuteur en anglais, sa traduction]. Au moins 3 des 5 phrases ont la réplique (ce que l'interlocuteur dit juste AVANT, et à quoi Ben répond par la phrase).
- Les phrases anglaises : courtes (3 à 9 mots), naturelles, orales, niveau A1 (A2 léger pour les semaines 13 à 16). Vocabulaire concret. Anglais britannique.
- Chaque phrase anglaise doit être NOUVELLE : jamais déjà présente dans `data/lessons.json` (toutes leçons confondues, y compris les exemples de grammaire), jamais dans une autre leçon que tu écris. `python3 tools/validate.py data/lessons.json` refuse les doublons. Les répliques de l'interlocuteur (4e élément) peuvent réutiliser du vocabulaire connu.
- `g` : la mini-leçon de grammaire du jour, imposée par le plan ci-dessous. `t` = titre, `x` = la règle en français en 1 à 3 phrases simples (balises `<b>` autorisées pour les mots anglais, rien d'autre), `ex` = 3 exemples [anglais, français, prononciation] qui illustrent la règle, `say` = 2 phrases [anglais, français, prononciation] que Ben doit dire à voix haute avant de voir la réponse (simples, sur le même moule). Les exemples de `ex` et `say` sont aussi nouveaux (pas dans les 5 phrases, pas déjà dans lessons.json).

## Le 7e jour de chaque semaine = jour de révision
L'app transforme automatiquement le 7e jour (jours 7, 14, 21…) en révision : grande révision des phrases de la semaine, quiz sur toute la semaine et rappel des règles des 6 jours précédents. Les 5 phrases de ce jour-là doivent donc rester simples et reprendre les structures de la semaine dans une scène nouvelle, et sa grammaire doit être un récapitulatif court.

## L'astuce du jour (champ `tip`, obligatoire)
Chaque leçon a aussi une astuce qui complète la leçon sans répéter la grammaire :
```json
"tip": {"cat": "Prononciation", "x": "Texte en français, 1 à 3 phrases, tutoiement, mots anglais en <b>gras</b>.", "ex": ["phrase anglaise courte", "traduction", "prononciation à la française"]}
```
Catégories en rotation : Prononciation (sons difficiles, accent tonique, formes faibles, intonation), Faux ami, Culture (usages des pays anglophones, britannique vs américain), Mémoire (techniques pour retenir et progresser vite), Raccourci (formule passe-partout). `ex` est lu à voix haute.

## La prononciation « à la française » (champ 3)
C'est une transcription pour un Français qui lit à voix haute, pas de l'API. La syllabe accentuée en MAJUSCULES, les autres en minuscules, syllabes séparées par des tirets dans un mot, mots séparés par des espaces, virgules conservées. Conventions :
- « th » sourd (thank, three) → **th** écrit tel quel : `thènk`, `thrî`. « th » sonore (the, this, that, there) → **z** : `zeu`, `ziss`, `zèt`, `zèr`.
- « h » aspiré → **h** : `HÈLP`, `hô-TÈL`, `hir`.
- « r » anglais → **r** simple : `ri-PÎT`, `RAÏT`.
- « w » → **ou** : `ouère` (where), `OUÔK` (walk), `ouiz` (with), `OUEURK` (work), `ouot` (what), `ouèn` (when).
- « ee / ea » long → **î** : `plîz`, `SÎT`, `ît`. « i » court → **i** : `it`, `iz`, `ziss`.
- « ay / a » long → **éï** : `DÉÏ`, `NÉÏM`, `TÉÏ-beul`. « i » long (I, like, time) → **aï** : `aï`, `laïk`, `TAÏM`.
- « o » long (go, no, hotel) → **ô** : `gô`, `nô`, `hô-TÈL`. « ou » (out, how) → **aou** : `aout`, `haou`.
- « u » court (bus, much, sun) → **eu** : `BEUSS`, `meutch`, `SEUN`. Le « a » neutre (about, a) → **eu** : `eu-BAOUT`, `eu`.
- « a » de « can, have, that » → **è** : `kèn`, `hèv`, `zèt`. « a » de « car, far » → **a** : `CAR`, `FAR`.
- « oo » (good, book) → **ou** : `goud`, `BOUK`. « oo » long (food, too) → **ou** : `FOUD`, `tou`.
- « ur / er / ir » (turn, her, first) → **eur** : `teurn`, `heur`, `FEURST`.
- « ch » (cheese, chicken) → **tch** : `TCHÎZ`, `TCHI-keun`. « j / g doux » (juice, orange) → **dj** : `DJOUSS`, `O-rindj`. « sh » → **ch** : `CHÔ`, `FICH`.
- « s » final sonore → **z** : `iz`, `BÈGZ`, `TÎZ`. « -tion » → **cheun** : `rè-zeur-VÉÏ-cheun`.
Exemples à imiter : `coud you ri-PÎT, plîz` · `aïm hir on HO-li-dèï` · `ouère iz zeu STÉÏ-cheun` · `aï hèv eu rè-zeur-VÉÏ-cheun` · `its eu BIOU-ti-foul DÉÏ` · `dou you hèv ziss in eu BI-gueur SAÏZ` · `kèn aï PÉÏ baï CARD` · `zeu CAR ouônt START` · `haou LONG deuz it TÉÏK` · `aïd laïk tou RÈNT eu CAR` · `ouots zeu OUÈ-zeur laïk tou-MO-rô` · `coud you côl eu TAX-i, plîz`.

## Plan par semaine
(Note : dans data/lessons.json, les semaines 12 « Téléphone » et 15 « Imprévus » ont été inversées pour préparer le week-end à Londres du 2 avril 2027 : les jours 78-84 sont les imprévus, les jours 99-105 le téléphone.)
 (thème) et grammaire imposée par jour
Semaine 5 (jours 29-35) · Small talk — 29, 30, 31 existent déjà (ça va / météo / ce qu'on aime).
- 32 : « What about you? / Me too / Me neither » (relancer et rebondir)
- 33 : « very / a bit / really » (nuancer : très, un peu, vraiment)
- 34 : « Do you like…? Yes, I do / No, I don't » (répondre court)
- 35 : « Let's + verbe » (proposer : let's go, let's eat)

Semaine 6 (36-42) · Parler de soi (métier, famille, ville, habitudes)
- 36 : présent simple : I work, I live, I have
- 37 : he / she + -s : my wife works, she likes
- 38 : possessifs : my, your, his, her, our, their
- 39 : There is / There are (il y a)
- 40 : fréquence : every day, usually, sometimes, never
- 41 : questions au présent : What do you do? Where do you live?
- 42 : les grands nombres, les années, l'âge : I'm forty-two

Semaine 7 (43-49) · Raconter au passé
- 43 : was / were (c'était, nous étions)
- 44 : verbes réguliers en -ed : visited, stayed, walked
- 45 : irréguliers 1 : went, had, saw, ate
- 46 : Did you…? / I didn't (questions et négations au passé)
- 47 : repères de temps : yesterday, last night, two days ago
- 48 : irréguliers 2 : came, took, bought, got
- 49 : How was it? It was… (demander et raconter)

Semaine 8 (50-56) · Projets et futur
- 50 : I'm going to + verbe
- 51 : will / I'll (décision sur le moment)
- 52 : tomorrow, next week, on Monday, in two days
- 53 : Would you like to…? / I'd like to…
- 54 : Shall we…? / Can we…? (proposer à plusieurs)
- 55 : I want to / I need to
- 56 : What time…? At… (l'heure d'un rendez-vous)

Semaine 9 (57-63) · Décrire
- 57 : too + adjectif / not … enough
- 58 : comparatifs : bigger, smaller, cheaper, better
- 59 : superlatifs : the best, the cheapest, the nearest
- 60 : couleurs et tailles (small, medium, large, blue, red…)
- 61 : this / that / these / those
- 62 : very / quite / a little (doser un adjectif)
- 63 : What's it like? It's… (décrire un lieu, un plat)

Semaine 10 (64-70) · Donner son avis
- 64 : I think / I don't think
- 65 : I prefer / I'd rather
- 66 : I agree / I'm not sure
- 67 : maybe / probably
- 68 : That's a good idea / Good point / Why not?
- 69 : Why…? Because… (demander et expliquer)
- 70 : I hope / I'm afraid (espérer, regretter poliment)

Semaine 11 (71-77) · Expliquer un problème et demander de l'aide
- 71 : It doesn't work / It's broken / It's not working
- 72 : There's no… / There isn't any… / There aren't any…
- 73 : I can't + verbe (je n'arrive pas à)
- 74 : Could you fix / change / check…? (demander une action)
- 75 : since / for (depuis : since Monday, for two days)
- 76 : still / yet / already (encore, pas encore, déjà)
- 77 : Can you help me with…? / I have a problem with…

Semaine 12 (78-84) · Au téléphone et par message
- 78 : This is Ben / Can I speak to…? / Hold on
- 79 : épeler : l'alphabet anglais (A-B-C… , double L)
- 80 : les numéros de téléphone : zero / oh, double, chiffre par chiffre
- 81 : I'd like to book… for… (réserver au téléphone)
- 82 : Could you confirm…? / Is that right? (vérifier)
- 83 : I'll call back / Can you call me back?
- 84 : messages courts : I'll be late / On my way / See you at 8

Semaine 13 (85-91) · Activités et excursions
- 85 : What time does it start / leave / finish?
- 86 : How long / How far / How often
- 87 : Is it included? / Do I need…? (matériel, billets)
- 88 : I've never… / Have you ever…? (expériences)
- 89 : must / have to (obligations : you have to book)
- 90 : should / shouldn't (conseils)
- 91 : Let's meet at… / See you at… (se donner rendez-vous)

Semaine 14 (92-98) · Rencontres
- 92 : Would you like to…? / Do you want to…? (inviter)
- 93 : I'd love to / Sorry, I can't / Maybe another time (accepter, refuser)
- 94 : Thank you for… / Thanks for + -ing (remercier précisément)
- 95 : Nice to see you / See you soon / Take care (prendre congé)
- 96 : How long are you staying? / For a week (durée du séjour)
- 97 : Where are you from? / Whereabouts? (origine, région)
- 98 : Have you been to…? / I've been to… (lieux visités)

Semaine 15 (99-105) · Imprévus
- 99 : I'm sorry, I… (s'excuser) / I apologise
- 100 : I've lost / I've missed / I forgot (ce qui a mal tourné)
- 101 : What happened? / What's wrong? (demander ce qui se passe)
- 102 : I'm late because… / The traffic was… (expliquer un retard)
- 103 : Can I change / cancel / move…? (modifier une réservation)
- 104 : Is there another…? / the next one / the last one
- 105 : Don't worry / No problem / It's okay / Never mind (rassurer)

Semaine 16 (106-112) · Révisions croisées (reprendre les structures les plus utiles dans de nouvelles scènes)
- 106 : bilan politesse : Could you / Can I / Would you mind
- 107 : présent vs passé : I go / I went, I have / I had
- 108 : questions : do / did / is / are / can
- 109 : négations : don't / didn't / isn't / can't
- 110 : prépositions de lieu et de temps : in, on, at, to, from
- 111 : quantités : some / any / a lot of / a few / a little
- 112 : connecteurs : and / but / so / because / then

## Au-delà du jour 112 : montée douce vers A2
Une semaine = un thème, 7 leçons. Phrases de 5 à 10 mots, toujours orales et concrètes. On reprend les situations de voyage un cran plus haut, et on ajoute la vie quotidienne.

Thèmes, dans l'ordre (puis on recommence la liste avec des scènes nouvelles) :
- Semaine 17 : au restaurant, niveau 2 (cuisson, allergies, réclamer, partager l'addition)
- Semaine 18 : à l'hôtel, niveau 2 (demander un service, un conseil, prolonger, se plaindre poliment)
- Semaine 19 : se déplacer, niveau 2 (louer un vélo ou un scooter, correspondances, retards, navigation)
- Semaine 20 : achats, niveau 2 (tailles, échanger, se faire rembourser, négocier au marché)
- Semaine 21 : santé, niveau 2 (symptômes précis, pharmacie, rendez-vous, assurance)
- Semaine 22 : parler de son travail (la peinture, les clients, les chantiers, une journée type)
- Semaine 23 : parler de sa région (Nîmes, les arènes, la Camargue, la Provence, le climat)
- Semaine 24 : loisirs (musique, sport, cuisine, séries)
- Semaine 25 : raconter un voyage passé (étapes, anecdotes, ce qu'on a préféré)
- Semaine 26 : faire des projets à plusieurs (proposer, organiser, se mettre d'accord)
- Semaine 27 : comprendre les annonces et les consignes (aéroport, bateau, excursion, sécurité)
- Semaine 28 : argent et banque (retirer, change, frais, reçu, problème de carte)
- Semaine 29 : la maison et la location de vacances (équipements, clés, voisins, problèmes)
- Semaine 30 : rencontres, niveau 2 (parler de sa famille, poser des questions, garder contact)

Grammaire : un point par jour, pris dans cet ordre (quand la liste est finie, on reprend au début avec de nouvelles scènes) :
1. present perfect : I've already / I haven't yet · 2. just : I've just arrived · 3. could / would (politesse et hypothèse) · 4. I'd like vs I'd rather vs I'd prefer · 5. too much / too many / not enough · 6. more / less / fewer · 7. as … as (aussi … que) · 8. relatives : the man who / the place where / the thing that · 9. used to (avant, je…) · 10. going to vs will (révision) · 11. have to / don't have to · 12. might / may (peut-être) · 13. adverbes : slowly, carefully, quickly · 14. still / anymore · 15. questions indirectes : Could you tell me if… · 16. both / either / neither · 17. something / anything / nothing · 18. somewhere / anywhere / nowhere · 19. enough + nom / adjectif + enough · 20. so / such · 21. because of / thanks to · 22. before / after + -ing · 23. while / during · 24. first / then / after that / finally · 25. if + présent, will (conditionnel 1) · 26. if + passé, would (conditionnel 2, hypothèses) · 27. make / do · 28. get (get up, get to, get a taxi) · 29. take / bring · 30. say / tell / speak / talk · 31. look / see / watch · 32. phrasal verbs 1 : pick up, drop off, check in, check out · 33. phrasal verbs 2 : turn on / off, put on, take off · 34. phrasal verbs 3 : look for, look after, find out · 35. there was / there were · 36. passé continu : I was walking when… · 37. present perfect vs passé : I've been / I went · 38. for / since / ago (révision) · 39. the (ou pas) : the sea, breakfast, Nîmes · 40. ordinaux et dates : the first, on the 3rd of July.

Quand `weak` ou les scores du quiz ne sont pas disponibles (c'est le cas sur la version GitHub), on avance au rythme prévu, sans accélérer.

## Qualité attendue
- Des phrases qu'un voyageur dit vraiment, pas des phrases de manuel. Les répliques de l'interlocuteur doivent appeler NATURELLEMENT la phrase de Ben.
- Varier les scènes et les interlocuteurs d'un jour à l'autre (serveur, réceptionniste, guide, chauffeur, voisin de table, vendeuse, moniteur de plongée, autre touriste…).
- La grammaire du jour doit se retrouver dans au moins 2 des 5 phrases de la leçon.
- Relis la prononciation de chaque phrase : une syllabe accentuée en majuscules par mot important, et les conventions ci-dessus.
