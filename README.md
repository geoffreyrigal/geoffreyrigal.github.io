# Portfolio - Geoffrey Rigal

Bienvenue sur le dépôt de mon portfolio personnel, accessible en ligne à l'adresse **[geoffreyrigal.github.io](https://geoffreyrigal.github.io)**.

J’ai créé ce site pour présenter mes projets personnels et ceux que je réalise en BUT Informatique à l’IUT du Limousin. J’y partage aussi mon CV, mes coordonnées et ma recherche de stage.

Le site reprend l’apparence d’un bureau macOS : une barre de menus en haut, des widgets au centre et un dock avec mes projets en bas.

---

## Fonctionnalités

### Sur ordinateur

- **Barre de menus** — Les boutons Stage, Contact et CV ouvrent les informations de stage, les coordonnées ou le CV au format PDF. À droite se trouvent le changement de thème, de fond d’écran et de langue, ainsi que la date et l’heure.
- **Dock des projets** — Les icônes sont générées à partir de `content.json`. Chaque icône ouvre la fiche du projet dans un dialogue. Un point sous l’icône indique le projet ouvert.
- **Widgets** — Notes, date et heure, compétences, météo et photos. Le bouton Widgets de la barre de menus permet de choisir ceux qui sont affichés.
- **Widgets à taille fixe** — Les widgets gardent la même mise en page quelle que soit la taille de l’écran : ils sont dessinés à taille fixe puis agrandis ou réduits d’un seul bloc. Ils restent centrés et la page ne défile pas.

### Sur tablette et téléphone

- **Grille d’applications** — Les projets et les widgets (notes, compétences, météo) s’affichent sous forme d’icônes. Une icône de widget ouvre son contenu en plein écran dans un dialogue.
- **Réglages** — Le thème, le fond d’écran et la langue se changent depuis le bouton Réglages de l’en-tête.

### Partout

- **Fiches projet** — Contexte, description, langages, technologies, lien vers le dépôt GitHub et carrousel d’images. Les captures se parcourent avec les boutons, les points, les flèches du clavier (`←` / `→`) ou un glissement tactile.
- **Widget Compétences** — Un tableau liste les langages et technologies, avec un niveau de 1 à 3 étoiles et des liens vers les projets où ils sont utilisés.
- **Widget Météo** — Météo actuelle, prévisions heure par heure et sur 7 jours, à la position du visiteur s’il l’accepte, sinon à Limoges.
- **Français et anglais** — Tout le site se traduit, y compris les fiches projet et le CV. La langue choisie est mémorisée.
- **Thèmes clair et sombre** — Le thème choisi est mémorisé. En mode sombre, les photos des widgets passent à leur version sombre. Le bouton Images fait défiler des paires de fonds d’écran, avec une image pour chaque thème.
- **Lien direct vers l’annonce de stage** — L’adresse [geoffreyrigal.github.io/?stage](https://geoffreyrigal.github.io/?stage) ouvre directement les informations de stage.
- **Application installable** — Le site peut être installé comme une application (manifeste web et service worker).

---

## Technologies utilisées

- **HTML et CSS** — Dialogues natifs, mise en page adaptée à chaque écran et variables CSS pour les thèmes.
- **JavaScript natif et SVG** — Chargement des projets avec `fetch()`, gestion de l’interface, traduction et filtres de déformation de l’effet de verre translucide (Liquid Glass).
- **JSON** — Données des fiches projet, en français et en anglais.
- **API** — [Open-Meteo](https://open-meteo.com) pour la météo et [Nominatim](https://nominatim.openstreetmap.org) (OpenStreetMap) pour le nom de la ville.
- **GitHub Pages** — Hébergement du site statique.

---

## Structure du projet

```text
├── index.html          # Page principale, widgets et dialogues
├── style.css           # Styles communs, thèmes et version ordinateur
├── tablette.css        # Styles de la version tablette (500 à 1050 px)
├── telephone.css       # Styles de la version téléphone (moins de 500 px)
├── liquidglass.css     # Styles de l'effet Liquid Glass
├── glass.js            # Filtres SVG du Liquid Glass
├── script.js           # Projets, widgets, météo, dialogues, carrousel, thèmes et langue
├── i18n.js             # Textes de l'interface en français et en anglais
├── content.json        # Données des projets (en français)
├── content.en.json     # Traduction anglaise des projets
├── manifest.json       # Manifeste de l'application installable
├── sw.js               # Service worker
├── content/            # CV en français et en anglais (PDF)
└── img/                # Captures, logos, icônes et fonds d'écran
```

---

## Ajouter un nouveau projet

### 1. Ajouter le projet en français

Ajoute une entrée dans le tableau de `content.json`. Le champ `id` relie le projet à sa traduction anglaise. Le champ `logo` fournit l’icône du dock, `title_menu` donne son nom et `url` correspond au texte affiché dans la barre d’adresse du dialogue.

```json
{
    "category": "Personnel",
    "logo": "/img/icon/nom-du-projet.jpeg",
    "id": "nom-du-projet",
    "title_menu": "Nom court du projet",
    "title": "Titre complet du projet",
    "date": "Période de réalisation",
    "languages": ["Langage 1", "Langage 2"],
    "techno": ["Technologie 1", "Outil 2"],
    "usage": "Contexte et objectif du projet.",
    "description": "Description détaillée de la conception et de la réalisation.",
    "link_img": ["img/image1.png", "img/image2.png"],
    "alt_img": "Texte alternatif des images",
    "repo": "https://github.com/geoffreyrigal/nom-du-repo",
    "url": "www.nom-du-projet.fr"
}
```

Ajoute les fichiers du logo et des captures dans `img/`. Si le projet n’a pas de dépôt public, utilise `"repo": ""`. S’il n’a pas de captures, utilise `"link_img": []`.

### 2. Ajouter la traduction anglaise

Dans `content.en.json`, ajoute une entrée avec le même `id`. Elle ne contient que les champs à traduire. Les champs absents reprennent la valeur française.

```json
"nom-du-projet": {
    "title": "Full project title",
    "date": "Project period",
    "usage": "Context and goal of the project.",
    "description": "Detailed description.",
    "alt_img": "Alternative text for the images"
}
```

### 3. Les compétences

Les langages du projet apparaissent automatiquement dans le widget Compétences. Le niveau en étoiles se règle dans `SKILL_LEVELS`, dans `script.js`. Seules les technologies listées dans `SHOWN_TECHNOS` y sont affichées.

---

## Traduire un nouveau texte

- **Texte court** (titre, bouton) : ajoute une clé dans `i18n.js`, par exemple `maCle: ["Texte français", "English text"]`, puis l’attribut `data-i18n="maCle"` sur la balise. Pour un libellé d’accessibilité, utilise `data-i18n-label`.
- **Paragraphe** : écris deux versions, `<p data-language="fr">…</p>` et `<p data-language="en" hidden>…</p>`. Seule celle de la langue choisie s’affiche.

---

## Exécution en local

Depuis la racine du dépôt, lance un serveur HTTP local pour que `fetch()` puisse charger les fichiers JSON.

```bash
# Avec Python 3
python3 -m http.server 8000
```

Ouvre ensuite `http://localhost:8000` dans ton navigateur. Tu peux aussi utiliser l’extension **Live Server** dans VS Code.

---

## Contact

- **Email** : [rigalgeoffrey19@gmail.com](mailto:rigalgeoffrey19@gmail.com)
- **Téléphone** : 07-66-28-11-83
- **LinkedIn** : [Geoffrey Rigal](https://www.linkedin.com/in/rigal-geoffrey-820a33341)
