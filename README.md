# Mon anglais du jour

5 à 10 minutes d'anglais par jour, tout à l'oral. Une petite application web, installable sur le téléphone comme une vraie app, fabriquée avec Claude pour apprendre l'anglais de voyage sans prise de tête.

**L'app en ligne :** https://iabenjamz-creator.github.io/mon-anglais-du-jour/

## Ce qu'elle fait

Chaque jour, une leçon de 10 minutes en quatre étapes, sans rien à écrire :

1. **Écouter et répéter** : 5 nouvelles phrases, lues par la voix du téléphone, avec la traduction et une prononciation « à la française » (`coud you ri-PÎT, plîz`). Le bouton « Tout écouter » lit chaque phrase deux fois avec une pause pour la répéter.
2. **Réviser** : les phrases des jours précédents reviennent au bon moment (révision espacée : une phrase que tu connais s'éloigne, une phrase qui hésite revient dès le lendemain).
3. **Jouer** : six questions en trois jeux : « comment dit-on… ? », écouter une phrase et choisir ce qu'elle veut dire, et remettre les mots d'une phrase dans l'ordre.
4. **La leçon** : un point de grammaire en trois lignes, trois exemples à répéter, deux phrases à dire avant de vérifier, puis **l'astuce du jour** (prononciation, faux amis, culture, techniques pour retenir, formules passe-partout), avec un exemple à écouter.

Le 7e jour de chaque semaine est un **jour de révision** : les phrases de la semaine reviennent (les plus fragiles d'abord), le quiz porte sur toute la semaine, et l'étape Leçon rappelle les règles de grammaire des 6 jours précédents.

Ensuite : le bilan de la journée, une mission à placer dans ta journée, un minuteur de 10 minutes pour un podcast, et la leçon suivante le lendemain.

## Le côté jeu

- **Une escale par semaine** : Londres, Édimbourg, Dublin, New York, l'île Maurice… Chaque escale a sa couleur, et la terminer ajoute un tampon dans ton passeport.
- **XP et niveaux** : chaque phrase répétée, chaque révision et chaque bonne réponse rapporte de l'XP. On passe de « Touriste débutant » à « Légende du voyage ».
- **Trois jeux** à l'étape 3 : dire (choisir la bonne phrase), comprendre (écouter et choisir le sens), construire (remettre les mots dans l'ordre). Les bonnes réponses d'affilée font monter un combo.
- **23 badges** à débloquer : séries de jours, quiz parfaits, combos, podcasts, lève-tôt…
- Confettis et petits sons (désactivables dans l'onglet Bilan).

Les autres onglets :
- **Mes phrases** : tout ce que tu as appris, par thème ou par jour, avec recherche et audio. Utile en voyage.
- **Bilan** : la série de jours, la carte des 16 dernières semaines, les phrases fragiles, le choix de la voix, et un code de sauvegarde pour transférer la progression sur un autre appareil.

## L'installer sur le téléphone

**iPhone** : ouvre le lien dans Safari, touche le bouton Partager, puis « Sur l'écran d'accueil ». L'icône apparaît comme une app, et elle marche hors ligne.

**Android** : ouvre le lien dans Chrome, menu ⋮, « Ajouter à l'écran d'accueil » (ou « Installer l'application »).

La voix est celle du téléphone. Sur iPhone, si aucune voix anglaise n'apparaît : Réglages → Accessibilité → Contenu énoncé → Voix → Anglais, puis télécharge « Daniel » ou « Kate » (anglais britannique).

## Le programme

Les leçons sont dans `data/lessons.json`, une par jour, numérotées. Les 16 premières semaines :

| Semaine | Thème |
|---|---|
| 1 | Les bases : phrases joker, politesse, se présenter, chiffres, questions |
| 2 | Hôtel, restaurant, café, dire ce qu'on aime |
| 3 | Se déplacer : directions, taxi, voiture, aéroport, bus |
| 4 | Achats, payer, marché, problèmes, santé, téléphone |
| 5 | Small talk : ça va, la météo, ce qu'on aime |
| 6 | Parler de soi : métier, famille, ville, habitudes |
| 7 | Raconter au passé |
| 8 | Projets et futur |
| 9 | Décrire |
| 10 | Donner son avis |
| 11 | Expliquer un problème et demander de l'aide |
| 12 | Au téléphone et par message |
| 13 | Activités et excursions |
| 14 | Rencontres |
| 15 | Imprévus |
| 16 | Révisions croisées |

Au-delà, de nouvelles leçons sont ajoutées automatiquement par une tâche programmée de Claude qui écrit dans ce dépôt quand le stock baisse.

## Le format d'une leçon

```json
{
  "day": 36,
  "w": 6,
  "t": "Mon métier",
  "role": "un voisin de table au petit-déjeuner",
  "sc": "Au petit-déjeuner de l'hôtel, ton voisin te demande ce que tu fais dans la vie.",
  "p": [
    ["I work for a paint company.", "Je travaille pour une entreprise de peinture.", "aï OUEURK for eu PÉÏNT KEUM-peu-ni", "What do you do?", "Qu'est-ce que vous faites dans la vie ?"],
    ["I like my job.", "J'aime mon travail.", "aï laïk maï DJOB"]
  ],
  "g": {
    "t": "Le présent simple : I work, I live, I have",
    "x": "Après <b>I</b>, <b>you</b>, <b>we</b>, <b>they</b>, le verbe reste tel quel.",
    "ex": [["I live in the south of France.", "J'habite dans le sud de la France.", "aï LIV in zeu SAOUTH ov FRÈNSS"]],
    "say": [["I have a car.", "J'ai une voiture.", "aï hèv eu CAR"]]
  }
}
```

- `p` : 5 phrases `[anglais, français, prononciation]`, ou avec en plus `[…, réplique de l'interlocuteur, sa traduction]` : ce que quelqu'un te dit juste avant, et auquel tu réponds par la phrase. Ces répliques servent aux questions d'écoute du quiz.
- `g` : la règle du jour, avec 3 exemples (`ex`) et 2 phrases à dire (`say`).
- `python3 tools/validate.py data/lessons.json` vérifie le fichier (jours consécutifs, 5 phrases, pas de doublon, prononciation). Le déploiement s'arrête si le fichier est cassé.

## Sous le capot

- Une page HTML, un fichier CSS, un fichier JavaScript. Pas de framework, pas de compilation, pas de serveur.
- La progression est enregistrée dans le navigateur du téléphone (`localStorage`). Le code de sauvegarde de l'onglet Bilan permet de la copier ailleurs.
- La voix : chaque phrase anglaise a son fichier audio dans `audio/` (voix britannique Piper, générée hors ligne par `tools/make_audio.py`, qui écrit aussi `audio/index.json`). Ça marche même iPhone en mode silencieux. La voix du navigateur sert seulement de secours.
- `sw.js` est un service worker : l'app et les leçons sont gardées en cache pour marcher sans réseau.
- GitHub Pages publie le dépôt tel quel à chaque modification (`.github/workflows/pages.yml`).

Pour l'essayer sur un ordinateur : `python3 -m http.server 8000` dans le dossier, puis http://localhost:8000.

## Licence

MIT. Fais-en ce que tu veux : copie, adapte, change les phrases pour une autre langue.
