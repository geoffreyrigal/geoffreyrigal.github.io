# Portfolio - Geoffrey Rigal

Bienvenue sur le dépôt de mon portfolio personnel, accessible en ligne à l'adresse **[geoffreyrigal.github.io](https://geoffreyrigal.github.io)**.

J’ai créé ce site pour présenter mes projets personnels et ceux que je réalise en BUT Informatique à l’IUT du Limousin. J’y partage aussi mon CV, mes coordonnées et ma recherche de stage.

---

## Fonctionnalités

- **Barre de projets** — Les icônes sont générées à partir de `content.json`. Chaque icône ouvre la fiche correspondante dans un dialogue. Un point sous l’icône indique le projet ouvert.
- **Carrousel d’images** — Les captures d’écran se parcourent avec les boutons, les points, les flèches du clavier (`←` / `→`) ou un glissement tactile sur mobile.
- **Stage, contacts et CV** — Les trois boutons de l’en-tête ouvrent les informations de stage, les coordonnées ou le CV au format PDF. L’annonce de stage s’ouvre automatiquement au premier chargement dans l’onglet.
- **Thèmes clair et sombre** — Le site utilise la préférence du système au premier chargement et mémorise le thème choisi dans `localStorage`. Le bouton Images fait défiler des paires de fonds d’écran, avec une image pour chaque thème.
- **Interface adaptée à la taille de l’écran** — La mise en page s’ajuste sur ordinateur, tablette et mobile. L’en-tête et la barre de projets utilisent un effet de verre translucide (Liquid Glass).

---

## Technologies utilisées

- **HTML et CSS** — Dialogues natifs, mise en page responsive et variables de thème.
- **JavaScript natif et SVG** — Chargement des projets avec `fetch()`, gestion de l’interface et filtres de déformation du Liquid Glass.
- **JSON** — Données des fiches projet.
- **GitHub Pages** — Hébergement du site statique.

---

## Structure du projet

```text
├── index.html          # Page principale et dialogues
├── style.css           # Feuille de style principale et thèmes
├── liquidglass.css     # Styles de l'effet Liquid Glass
├── glass.js            # Filtres SVG du Liquid Glass
├── script.js           # Barre de projets, dialogues, carrousel et thèmes
├── content.json        # Données de tous les projets affichés sur le site
├── content/            # CV au format PDF
└── img/                # Captures, logos, icônes et fonds d'écran
```

---

## Ajouter un nouveau projet

Pour ajouter un projet au portfolio, ajoute une entrée dans le tableau de `content.json`. Le champ `logo` fournit l’icône de la barre, `title_menu` donne son nom et `url` correspond au texte affiché dans la barre d’adresse du dialogue.

```json
{
    "category": "Personnel",
    "logo": "/img/icon/nom-du-projet.jpeg",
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

---

## Exécution en local

Depuis la racine du dépôt, lance un serveur HTTP local pour que `fetch()` puisse charger `content.json`.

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
