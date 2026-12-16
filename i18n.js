// Each entry pairs the original French label with its English translation.
const messages = {
    internship: ["Stage", "Internship"],
    internshipTitle: ["Je recherche un stage en développement informatique", "I’m looking for a software development internship"],
    contacts: ["Contacts", "Contact details"],
    settings: ["Réglages", "Settings"],
    theme: ["Changer de thème", "Change theme"],
    background: ["Changer de fond d’écran", "Change wallpaper"],
    switchLanguage: ["Switch to English", "Passer en français"],
    close: ["Fermer", "Close"],
    cv: ["CV de Geoffrey Rigal", "Geoffrey Rigal’s CV"],
    chooseProject: ["Veuillez choisir un projet", "Choose a project"],
    openProject: ["Ouvrir le projet", "Open project"],
    languages: ["Langages utilisés", "Languages used"],
    technologies: ["Technologies utilisées", "Technologies used"],
    purpose: ["Rôle du projet", "Project purpose"],
    description: ["Description du projet", "Project description"],
    repository: ["Dépôt GitHub", "GitHub repository"],
    previous: ["Image précédente", "Previous image"],
    next: ["Image suivante", "Next image"],
    slide: ["Afficher l’image", "Show image"],
    projectImage: ["Image du projet", "Project image"],
    swipe: ["Glissez pour changer d’image", "Swipe to change image"],
    weatherLoading: ["Chargement des données météo", "Loading weather data"],
    noteWelcome: ["Bienvenue sur mon portfolio !", "Welcome to my portfolio!"],
    noteFeatures: ["Fonctionnalités", "Features"],
    widget: ["Gestion des widgets", "Widget settings"],
    appNotes: ["Notes", "Notes"],
    appSkills: ["Compétences", "Skills"],
    appWeather: ["Météo", "Weather"],
    skillsTitle: ["Menu des compétences", "Skills"],
    widgetDatetime: ["Date et heure", "Date and time"],
    widgetPictures: ["Photos", "Pictures"],
    skillNetwork: ["Réseau", "Networking"],
    skillNetworkProject: ["SAÉ Réseau", "Networking project"],
    skillLevel: ["Niveau", "Level"],
    skillLevelOf: ["sur", "out of"]
};

// Renvoie le texte de la clé dans la langue de la page.
// Si la clé n'existe pas, renvoie la clé elle-même et prévient dans la console,
// au lieu de provoquer une erreur qui bloquerait tout le reste du site.
function translate(key) {
    if (!messages[key]) {
        console.warn(`Traduction manquante dans i18n.js : "${key}"`);
        return key;
    }
    return messages[key][document.documentElement.lang === "en" ? 1 : 0];
}
