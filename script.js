// ============================================================
// 1. Éléments de la page
// ============================================================

const root = document.documentElement;
const rootStyle = root.style;
const headerDateTime = document.querySelector(".header-datetime");
const widgetDate = document.querySelector(".widget-date");
const widgetTime = document.querySelector(".widget-time");
const themeIcons = document.querySelectorAll(".theme-toggle img");
const settingsPanel = document.getElementById("mobile-settings");
const settingsButton = document.querySelector('[aria-controls="mobile-settings"]');
const infoDialog = document.getElementById("info-dialog");
const cvDialog = document.getElementById("cv-dialog");
const projectDialog = document.getElementById("project-dialog");


// ============================================================
// 2. État de l'application
// ============================================================

let selectedProject = null;   // Projet actuellement affiché dans le dialogue
let englishProjects = {};     // Traductions anglaises des projets, indexées par id
let infoView = "stage";       // Vue du dialogue d'infos : "stage" ou "contact"
let currentImages = [];       // Images du projet affiché
let currentImageIndex = 0;    // Index de l'image visible dans le carrousel
let currentAlt = "";          // Texte alternatif des images du carrousel
let clockTimer;               // Minuteur de l'horloge de l'en-tête
let bgIndex = 0;              // Prochaine paire de fonds d'écran à appliquer
let lastWeather = null;       // Dernière météo affichée, pour la retraduire


// ============================================================
// 3. Utilitaires
// ============================================================

// Télécharge un fichier JSON et lève une erreur si la réponse HTTP n'est pas OK.
async function loadJSON(path) {
    const answer = await fetch(path);
    if (!answer.ok) throw new Error(`Could not load ${path}: ${answer.status}`);
    return answer.json();
}


// ============================================================
// 4. Météo
// ============================================================

async function getCity(latitude, longitude) {
    try {
        const resultReq = await loadJSON(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=jsonv2&zoom=10&accept-language=fr`);
        return resultReq.address.city;
    } catch(error) {
        console.warn("Optention de la ville par coordonnées impossible", error)
    }
    return "Paris"
}

// Remplit le widget météo.
function injectWeather(city, wd) {
    const box = document.querySelector(".weather-box");
    if (!box) return;
    lastWeather = { city, wd };
    const english = root.lang === "en";

    // Fond du widget : celui du temps actuel ([4]) le jour, BG_NIGHT la nuit
    box.style.background = wd.cIsDay ? wd.cWeatherCode[4] : BG_NIGHT;

    // --- Résumé : ville, temps actuel, min et max du jour ---
    const cityName = box.querySelector(".weather-city");
    const currentTemperature = box.querySelector(".weather-current-temperature");
    const currentLabel = box.querySelector(".weather-current-label");
    const todayMax = box.querySelector(".weather-max");
    const todayMin = box.querySelector(".weather-min");

    cityName.removeAttribute("data-i18n"); // la ville remplace le texte de chargement
    cityName.textContent = city;
    currentTemperature.textContent = wd.cTemperature + "°C\u00A0\u00A0|";
    currentLabel.textContent = weatherLabel(wd.cWeatherCode);
    todayMax.textContent = "Max: " + wd.tdTemperatureMax + "°C";
    todayMin.textContent = "Min: " + wd.tdTemperatureMin + "°C";

    // --- Prévisions heure par heure ---
    // Une colonne est créée pour chaque heure renvoyée par l'API (forecast_hours).
    const hourlyBox = box.querySelector(".weather-box-hourly");
    hourlyBox.replaceChildren(); // vide le conteneur avant de le remplir

    wd.hTime.forEach((time, i) => {
        // Création des éléments d'une colonne
        const boxElem = document.createElement("div");
        const hourElem = document.createElement("p");
        const iconElem = document.createElement("img");
        const tempElem = document.createElement("p");

        // Classes utilisées par le CSS
        boxElem.className = "weather-box-hourly-element";
        hourElem.className = "weather-hourly-hour";
        iconElem.className = "weather-hourly-icon";
        tempElem.className = "weather-hourly-temperature";

        // Contenu
        hourElem.textContent = english ? time + ":00" : time + "h";
        iconElem.src = "img/meteocons/" + wd.hWeatherCode[i][2]; // [2] = icône de jour
        iconElem.alt = weatherLabel(wd.hWeatherCode[i]);          // libellé dans la langue courante
        tempElem.textContent = Math.round(wd.hTemperature[i]) + "°";

        // Assemblage : les trois éléments dans la colonne, la colonne dans le conteneur
        boxElem.append(hourElem, iconElem, tempElem);
        hourlyBox.appendChild(boxElem);
    });

    const dailyBox = box.querySelector(".weather-box-daily");
    dailyBox.replaceChildren();

    wd.dDays.forEach((day, i) => {
        const boxElemD = document.createElement("div");
        const dayElemD = document.createElement("p");
        const iconElemD = document.createElement("img");
        const tempMinElemD = document.createElement("p");
        const tempMaxElemD = document.createElement("p");

        boxElemD.className = "weather-box-daily-element";
        dayElemD.className = "weather-daily-day";
        iconElemD.className = "weather-daily-icon";
        tempMinElemD.className = "weather-daily-tmin";
        tempMaxElemD.className = "weather-daily-tmax";

        dayElemD.textContent = (english ? DAYS_EN : DAYS_FR)[day];
        iconElemD.src = "img/meteocons/" + wd.dWeatherCode[i][2];
        iconElemD.alt = weatherLabel(wd.dWeatherCode[i]);
        tempMinElemD.textContent = Math.round(wd.dTemperatureMin[i]) + "°";
        tempMaxElemD.textContent = Math.round(wd.dTemperatureMax[i]) + "°";

        boxElemD.append(dayElemD, iconElemD, tempMinElemD, tempMaxElemD);
        dailyBox.appendChild(boxElemD);
    });
}

// Interroge Open-Meteo pour la température et le code météo actuels.
// Le résultat n'est pour l'instant affiché que dans la console.
async function loadWeather({ latitude, longitude }) {
    const openMeteoLink = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}`

    try {
        const cLink = `&current=temperature_2m,weather_code,is_day`
        const hLink = `&hourly=temperature_2m,weather_code&forecast_hours=6`
        const dLink = `&daily=weather_code,temperature_2m_min,temperature_2m_max&timezone=auto`
        const weatherDataRaw = await loadJSON(openMeteoLink + cLink + hLink + dLink);

        console.log(weatherDataRaw);
        const weatherData = getWeatherData(weatherDataRaw);
        console.log(weatherData);
        const city = await getCity(latitude, longitude);
        
        injectWeather(city, weatherData);
    } catch (error) {
        console.warn("Météo indisponible", error);
    }
}

// Solution de repli : la météo de Limoges.
function loadLimogesWeather() {
    return loadWeather({ latitude: 45.8336, longitude: 1.2611 });
}

// Transforme les dates d'Open-Meteo ("2026-12-12T19:00") en heures (19).
// Le suffixe ("19h" ou "19:00") est ajouté à l'affichage selon la langue.
function extractHours(tab) {
    const newtab = [];
    for (let i = 0; i < tab.length; i++) {
        newtab.push(new Date(tab[i]).getHours());
    }
    return newtab;
}

// Noms courts des jours, getDay() : 0 = dimanche.
const DAYS_FR = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Transforme les dates d'Open-Meteo ("2026-12-12") en numéros de jour (0 à 6).
function extractDays(tab) {
    const newtab = [];
    for (let i = 0; i < tab.length; i++) {
        newtab.push(new Date(tab[i] + "T12:00").getDay());
    }
    return newtab;
}

// Fonds du widget météo (dégradés CSS)
const BG_BLUE       = "linear-gradient(#354a79, #868fb4)"; 
const BG_BLUE_DARK  = "linear-gradient(#354a79, #868fb4)"; 
const BG_BLUE_GREY  = "linear-gradient(#354a79, #868fb4)"; 
const BG_GREY_LIGHT = "linear-gradient(#566586, #828692)"; 
const BG_GREY_DARK  = "linear-gradient(#353f55, #5a5d66)"; 
const BG_NIGHT      = "linear-gradient(#0a0c0f, #1c1c1d)"; 

// Correspondance des weather_code d'Open-Meteo :
// [weather_code, libellé, icône de jour, icône de nuit, fond du widget (de jour)]
const weatherCodes = [
    [0,  "Ensoleillé",               "clear-day.svg",              "clear-night.svg",              BG_BLUE],
    [1,  "Peu nuageux",              "mostly-clear-day.svg",       "mostly-clear-night.svg",       BG_BLUE],
    [2,  "Partiellement nuageux",    "partly-cloudy-day.svg",      "partly-cloudy-night.svg",      BG_BLUE_GREY],
    [3,  "Couvert",                  "overcast-day.svg",           "overcast-night.svg",           BG_GREY_LIGHT],
    [45, "Brouillard",               "fog-day.svg",                "fog-night.svg",                BG_GREY_LIGHT],
    [48, "Brouillard givrant",       "fog-day.svg",                "fog-night.svg",                BG_GREY_LIGHT],
    [51, "Bruine légère",            "drizzle.svg",                "drizzle.svg",                  BG_GREY_LIGHT],
    [53, "Bruine",                   "drizzle.svg",                "drizzle.svg",                  BG_GREY_LIGHT],
    [55, "Bruine dense",             "drizzle.svg",                "drizzle.svg",                  BG_GREY_LIGHT],
    [56, "Bruine verglaçante",       "sleet.svg",                  "sleet.svg",                    BG_GREY_LIGHT],
    [57, "Bruine verglaçante dense", "sleet.svg",                  "sleet.svg",                    BG_GREY_LIGHT],
    [61, "Pluie légère",             "rain.svg",                   "rain.svg",                     BG_GREY_LIGHT],
    [63, "Pluie",                    "rain.svg",                   "rain.svg",                     BG_GREY_LIGHT],
    [65, "Forte pluie",              "extreme-rain.svg",           "extreme-rain.svg",             BG_GREY_DARK],
    [66, "Pluie verglaçante",        "sleet.svg",                  "sleet.svg",                    BG_GREY_DARK],
    [67, "Forte pluie verglaçante",  "sleet.svg",                  "sleet.svg",                    BG_GREY_DARK],
    [71, "Neige légère",             "snow.svg",                   "snow.svg",                     BG_BLUE_DARK],
    [73, "Neige",                    "snow.svg",                   "snow.svg",                     BG_BLUE_DARK],
    [75, "Forte neige",              "extreme-snow.svg",           "extreme-snow.svg",             BG_GREY_DARK],
    [77, "Grains de neige",          "snow.svg",                   "snow.svg",                     BG_BLUE_DARK],
    [80, "Averses légères",          "partly-cloudy-day-rain.svg", "partly-cloudy-night-rain.svg", BG_BLUE_GREY],
    [81, "Averses",                  "partly-cloudy-day-rain.svg", "partly-cloudy-night-rain.svg", BG_BLUE_GREY],
    [82, "Averses violentes",        "extreme-rain.svg",           "extreme-rain.svg",             BG_GREY_DARK],
    [85, "Averses de neige",         "partly-cloudy-day-snow.svg", "partly-cloudy-night-snow.svg", BG_BLUE_DARK],
    [86, "Fortes averses de neige",  "partly-cloudy-day-snow.svg", "partly-cloudy-night-snow.svg", BG_BLUE_DARK],
    [95, "Orage",                    "thunderstorms-day.svg",      "thunderstorms-night.svg",      BG_GREY_DARK],
    [96, "Orage avec grêle",         "thunderstorms-day-hail.svg", "thunderstorms-night-hail.svg", BG_GREY_DARK],
    [99, "Orage avec forte grêle",   "thunderstorms-day-hail.svg", "thunderstorms-night-hail.svg", BG_GREY_DARK]
];

// Renvoie la ligne de weatherCodes qui correspond au code.
// Si le code est inconnu, renvoie une ligne par défaut.
function findWeatherCode(code) {
    const line = weatherCodes.find(entry => entry[0] === code);
    return line ?? [code, "Inconnu", "not-available.svg", "not-available.svg", BG_BLUE];
}

// Libellés anglais des weather_code (les libellés français sont dans weatherCodes).
const weatherLabelsEn = {
    0: "Sunny", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Freezing fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Freezing drizzle", 57: "Heavy freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Freezing rain", 67: "Heavy freezing rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Light showers", 81: "Showers", 82: "Violent showers",
    85: "Snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail"
};

// Renvoie le libellé d'une ligne de weatherCodes dans la langue courante.
function weatherLabel(entry) {
    if (root.lang !== "en") return entry[1];
    return weatherLabelsEn[entry[0]] ?? "Unknown";
}

function getWeatherData(w) {
    const c = w.current
    const d = w.daily
    const h = w.hourly
    return {
        cTemperature: c.temperature_2m,
        cWeatherCode: findWeatherCode(c.weather_code),
        cIsDay: c.is_day, // 1 le jour, 0 la nuit
        tdTemperatureMax: w.daily.temperature_2m_max[0],
        tdTemperatureMin: w.daily.temperature_2m_min[0],
        hTemperature: h.temperature_2m,
        hWeatherCode: h.weather_code.map(findWeatherCode),
        hTime: extractHours(h.time),
        dTemperatureMax: w.daily.temperature_2m_max,
        dTemperatureMin: w.daily.temperature_2m_min,
        dWeatherCode: d.weather_code.map(findWeatherCode),
        dDays: extractDays(d.time) 
    }
}

// Utilise la position du visiteur s'il l'accepte, sinon celle de Limoges.
function initWeather() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            position => loadWeather(position.coords),
            loadLimogesWeather,
            { timeout: 8000 }
        );
    } else {
        loadLimogesWeather();
    }
}


// ============================================================
// 5. Horloge
// ============================================================

// Affiche la date et l'heure dans la langue courante, puis se reprogramme
// pour le début de la minute suivante.
function updateDateTime() {
    const locale = root.lang === "en" ? "en-GB" : "fr-FR";
    const now = new Date();
    const date = now.toLocaleDateString(locale, { day: "2-digit", month: "long" });
    const time = now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    headerDateTime.textContent = date + " - " + time;
    const weekday = now.toLocaleDateString(locale, { weekday: "long" });
    widgetDate.textContent = weekday.charAt(0).toUpperCase() + weekday.slice(1) + "\n" + date;
    widgetTime.textContent = time;
    clearTimeout(clockTimer);
    clockTimer = setTimeout(updateDateTime, 60000 - now.getTime() % 60000);
}


// ============================================================
// 6. Thème clair / sombre
// ============================================================

// Applique le thème sur <html data-theme> et met à jour l'icône des boutons.
function applyTheme(theme) {
    root.dataset.theme = theme;
    themeIcons.forEach(icon => {
        icon.src = theme === "dark" ? "img/sun.svg" : "img/moon.svg";
    });
    // Images avec une version claire et une version sombre (data-light / data-dark).
    document.querySelectorAll("img[data-dark]").forEach(img => {
        img.src = theme === "dark" ? img.dataset.dark : img.dataset.light;
    });
}

// Bascule entre les deux thèmes et mémorise le choix.
function toggleTheme() {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("theme", next);
}


// ============================================================
// 7. Fonds d'écran
// ============================================================

// Chaque paire contient le fond du thème clair puis celui du thème sombre.
const bgList = [
    ["sand_day", "sand_night"],
    ["dune_day", "dune_night"],
    ["wave_day", "wave_night"],
    ["fuji_day", "fuji_night"],
    ["ts_day", "ts_night"]
];

// Applique la paire suivante via les variables CSS, puis revient au début après la dernière.
function changeBackground() {
    const light = 'url("/img/bg/' + bgList[bgIndex][0] + '.jpg")';
    const dark = 'url("/img/bg/' + bgList[bgIndex][1] + '.jpg")';
    rootStyle.setProperty("--bg-light", light);
    rootStyle.setProperty("--bg-dark", dark);
    bgIndex = (bgIndex + 1) % bgList.length;
}


// ============================================================
// 8. Réglages mobiles
// ============================================================

// Ouvre ou ferme le panneau de réglages de l'en-tête mobile.
function toggleSettingsPanel() {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsButton.setAttribute("aria-expanded", String(!settingsPanel.hidden));
}


// ============================================================
// 9. Carrousel d'images
// ============================================================

// Affiche l'image d'index donné, en bouclant aux extrémités.
function showImage(content, newIndex) {
    const total = currentImages.length;
    currentImageIndex = (newIndex + total) % total;
    updateCarrouselDisplay(content);
}

function showPreviousImage(content) {
    if (currentImages.length > 1) showImage(content, currentImageIndex - 1);
}

function showNextImage(content) {
    if (currentImages.length > 1) showImage(content, currentImageIndex + 1);
}

// Met à jour l'image, les flèches et les points selon l'état courant.
function updateCarrouselDisplay(content) {
    const carrousel = content.querySelector(".content-carrousel");
    if (!carrousel) return;

    // Aucun visuel : on masque tout le carrousel.
    if (currentImages.length === 0) {
        carrousel.style.display = "none";
        return;
    }

    carrousel.style.display = "flex";

    const image = carrousel.querySelector(".content-image");
    const prevBtn = carrousel.querySelector(".prev");
    const nextBtn = carrousel.querySelector(".next");

    image.src = currentImages[currentImageIndex];
    image.alt = currentAlt;

    let indicators = carrousel.querySelector(".carrousel-indicators");

    // Une seule image : pas besoin de navigation.
    if (currentImages.length <= 1) {
        if (prevBtn) prevBtn.style.display = "none";
        if (nextBtn) nextBtn.style.display = "none";
        if (indicators) indicators.style.display = "none";
        return;
    }

    if (prevBtn) prevBtn.style.display = "flex";
    if (nextBtn) nextBtn.style.display = "flex";

    // Crée le conteneur des points au premier affichage.
    if (!indicators) {
        indicators = document.createElement("div");
        indicators.className = "carrousel-indicators";
        carrousel.appendChild(indicators);
    }
    indicators.style.display = "flex";
    indicators.innerHTML = "";

    // Un point cliquable par image ; celui de l'image visible est actif.
    currentImages.forEach((_, idx) => {
        const dot = document.createElement("button");
        dot.className = "carrousel-dot" + (idx === currentImageIndex ? " active" : "");
        dot.type = "button";
        dot.setAttribute("aria-label", `${translate("slide")} ${idx + 1}`);
        dot.addEventListener("click", () => showImage(content, idx));
        indicators.appendChild(dot);
    });
}

// Branche les commandes du carrousel : boutons, glissement tactile et flèches du clavier.
function initCarrousel(content) {
    const prevBtn = content.querySelector(".content-carrousel .prev");
    const nextBtn = content.querySelector(".content-carrousel .next");
    const image = content.querySelector(".content-image");

    prevBtn?.addEventListener("click", () => showPreviousImage(content));
    nextBtn?.addEventListener("click", () => showNextImage(content));

    // Glissement : un déplacement horizontal d'au moins 50 px change d'image.
    let startX = 0;
    image.addEventListener("touchstart", (e) => {
        startX = e.changedTouches[0].clientX;
    }, { passive: true });

    image.addEventListener("touchend", (e) => {
        const diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) < 50) return;
        if (diff < 0) showNextImage(content);
        else showPreviousImage(content);
    }, { passive: true });

    // Clavier : ← et → changent d'image.
    document.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") showPreviousImage(content);
        else if (e.key === "ArrowRight") showNextImage(content);
    });
}


// ============================================================
// 10. Fiche projet
// ============================================================

// Remplit le dialogue avec les données du projet, en anglais si besoin.
// imageIndex permet de garder l'image visible lors d'un changement de langue.
function injectProject(content, original, imageIndex = 0) {
    // En anglais, les champs traduits remplacent ceux du projet d'origine.
    const project = root.lang === "en"
        ? { ...original, ...englishProjects[original.id] }
        : original;

    content.querySelector(".content-title").textContent = project.title;
    content.querySelector(".content-date").textContent = project.date;
    content.querySelector(".content-language-title").textContent = translate("languages");
    content.querySelector(".content-language").textContent = project.languages.join(", ");
    content.querySelector(".content-techno-title").textContent = translate("technologies");
    content.querySelector(".content-techno").textContent = project.techno.join(", ");
    content.querySelector(".content-usage-title").textContent = translate("purpose");
    content.querySelector(".content-usage").textContent = project.usage;
    content.querySelector(".content-description-title").textContent = translate("description");
    content.querySelector(".content-description").textContent = project.description;

    // Lien vers le dépôt GitHub, masqué si le projet n'en a pas.
    const repoTitle = content.querySelector(".content-repo-title");
    const repoLink = content.querySelector(".content-repo");
    if (project.repo) {
        repoTitle.textContent = translate("repository");
        repoLink.href = project.repo;
        repoLink.textContent = project.repo;
    } else {
        repoTitle.textContent = "";
        repoLink.removeAttribute("href");
        repoLink.textContent = "";
    }

    // link_img accepte un tableau, une chaîne seule ou rien.
    if (Array.isArray(project.link_img)) {
        currentImages = project.link_img;
    } else if (typeof project.link_img === "string" && project.link_img.trim() !== "") {
        currentImages = [project.link_img];
    } else {
        currentImages = [];
    }

    currentImageIndex = imageIndex;
    currentAlt = project.alt_img || project.title || translate("projectImage");
    updateCarrouselDisplay(content);
}


// ============================================================
// 11. Menus des projets (dock et grille mobile)
// ============================================================

// Crée le bouton d'un projet avec son logo ; il ouvre la fiche au clic.
function createProjectButton(project, className, selectProject) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.title = project.title_menu;
    button.setAttribute("aria-label", `${translate("openProject")} ${project.title_menu}`);
    button.setAttribute("aria-controls", "project-dialog");

    const imgLogo = document.createElement("img");
    imgLogo.src = project.logo;
    imgLogo.alt = "";
    button.appendChild(imgLogo);

    button.addEventListener("click", () => selectProject(project));
    return button;
}

// Dock (ordinateur et tablette) : une icône par projet.
// data-project sert à placer le point sous l'icône du projet ouvert.
function buildMenu(taskBar, projects, selectProject) {
    projects.forEach((project) => {
        const button = createProjectButton(project, "tsk-bar-item", selectProject);
        button.dataset.project = project.title_menu;
        taskBar.appendChild(button);
    });
}

// Grille mobile : une icône et son nom par projet.
function buildMobileMenu(menuApps, projects, selectProject) {
    projects.forEach((project) => {
        const button = createProjectButton(project, "app", selectProject);
        const appName = document.createElement("span");
        appName.textContent = project.title_menu;
        button.appendChild(appName);
        menuApps.appendChild(button);
    });
}


// ============================================================
// 12. Chargement des projets
// ============================================================

// Charge les projets et leurs traductions, prépare le carrousel et construit les menus.
async function initProjects(projectDialog) {
    // Les traductions sont facultatives : en cas d'échec, le site reste en français.
    const [projects, translations] = await Promise.all([
        loadJSON("content.json"),
        loadJSON("content.en.json").catch(error => {
            console.warn(error);
            return {};
        })
    ]);
    englishProjects = translations;
    const content = projectDialog.querySelector(".project-content");

    initCarrousel(content);
    updateCarrouselDisplay(content);

    // Ouvre la fiche d'un projet et place le point sous son icône dans le dock.
    function showProject(project) {
        selectedProject = project;
        projectDialog.querySelector(".content-url").textContent = project.url;
        injectProject(content, project);
        projectDialog.scrollTop = 0;
        projectDialog.showModal();
        document.querySelectorAll(".tsk-bar button[data-project]").forEach((button) => {
            button.classList.toggle("has-point", button.dataset.project === project.title_menu);
        });
    }

    // Retire le point du dock à la fermeture de la fiche.
    projectDialog.addEventListener("close", () => {
        document.querySelector(".tsk-bar button.has-point")?.classList.remove("has-point");
    });

    // Boutons ajoutés à la main dans le HTML avec data-dialog-project="NomDuProjet".
    document.querySelectorAll("[data-dialog-project]").forEach((button) => {
        const project = projects.find((entry) => entry.title_menu === button.dataset.dialogProject);
        if (project) {
            button.addEventListener("click", () => showProject(project));
        }
    });

    const taskBar = document.querySelector(".tsk-bar");
    const menuApps = document.querySelector(".m-apps");
    if (taskBar) buildMenu(taskBar, projects, showProject);
    if (menuApps) buildMobileMenu(menuApps, projects, showProject);
}


// ============================================================
// 13. Dialogues stage / contact et CV
// ============================================================

// Ouvre le dialogue d'infos sur la vue demandée ("stage" ou "contact").
// Un panneau est visible si sa liste data-dialog-panel contient cette vue.
function openInfoDialog(view) {
    infoView = view;
    infoDialog.querySelector("#dialog-title").textContent = translate(view === "stage" ? "internshipTitle" : "contacts");
    infoDialog.querySelectorAll("[data-dialog-panel]").forEach((panel) => {
        panel.hidden = !panel.dataset.dialogPanel.split(" ").includes(view);
    });
    infoDialog.scrollTop = 0;
    infoDialog.showModal();
}

// Branche les boutons Stage / Contact et ouvre l'annonce de stage automatiquement :
// à la première visite de la session, ou si l'URL contient ?stage.
function initInfoDialog() {
    document.querySelectorAll("[data-dialog-view]").forEach(button => {
        button.addEventListener("click", () => openInfoDialog(button.dataset.dialogView));
    });

    const url = new URL(window.location.href);
    const stageRequested = url.searchParams.has("stage");
    const stageShown = sessionStorage.getItem("stage-dialog-shown");

    // Retire ?stage de l'URL sans recharger la page.
    if (stageRequested) {
        url.searchParams.delete("stage");
        history.replaceState(history.state, "", url);
    }

    if (stageRequested || !stageShown) {
        openInfoDialog("stage");
        sessionStorage.setItem("stage-dialog-shown", "true");
    }
}

// Branche les boutons CV.
function initCvDialog() {
    document.querySelectorAll('[aria-controls="cv-dialog"]').forEach(button => {
        button.addEventListener("click", () => cvDialog.showModal());
    });
}


// ============================================================
// 14. Traduction
// ============================================================

// Applique la langue ("fr" ou "en") à toute la page.
function applyLanguage(language) {
    root.lang = language;

    // Textes et libellés d'accessibilité marqués dans le HTML.
    document.querySelectorAll("[data-i18n]").forEach(element => {
        element.textContent = translate(element.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-label]").forEach(element => {
        element.setAttribute("aria-label", translate(element.dataset.i18nLabel));
    });

    // Paragraphes rédigés dans les deux langues : on n'affiche que la bonne version.
    document.querySelectorAll("[data-language]").forEach(element => {
        element.hidden = element.dataset.language !== language;
    });

    // Éléments générés ou à libellé composé.
    document.querySelectorAll(".trad").forEach(button => {
        button.title = translate("switchLanguage");
    });
    document.querySelectorAll('button[aria-controls="project-dialog"]').forEach(button => {
        button.setAttribute("aria-label", translate("openProject") + " " + button.title);
    });
    infoDialog.querySelector("#dialog-title").textContent = translate(infoView === "stage" ? "internshipTitle" : "contacts");

    // CV dans la bonne langue (rechargé seulement si le fichier change).
    const pdf = cvDialog.querySelector("embed");
    pdf.title = translate("cv");
    const source = language === "en" ? "content/CV_Rigal_Geoffrey_EN.pdf" : "content/CV_Rigal_Geoffrey.pdf";
    if (pdf.getAttribute("src") !== source) pdf.src = source;

    // Retraduit la fiche ouverte en gardant l'image visible.
    if (selectedProject) {
        injectProject(projectDialog.querySelector(".project-content"), selectedProject, currentImageIndex);
    }

    // Retraduit le widget météo s'il est déjà rempli.
    if (lastWeather) injectWeather(lastWeather.city, lastWeather.wd);

    updateDateTime();
}

// Passe d'une langue à l'autre et mémorise le choix.
function toggleLanguage() {
    const language = root.lang === "fr" ? "en" : "fr";
    localStorage.setItem("language", language);
    applyLanguage(language);
}


// ============================================================
// 15. Démarrage
// ============================================================

initWeather();

settingsButton.addEventListener("click", toggleSettingsPanel);

applyTheme(localStorage.getItem("theme") ?? "light");
document.querySelectorAll(".theme-toggle").forEach(button => {
    button.addEventListener("click", toggleTheme);
});

document.querySelectorAll(".bg-change").forEach(button => {
    button.addEventListener("click", changeBackground);
});

if (infoDialog) initInfoDialog();
if (cvDialog) initCvDialog();

document.querySelectorAll(".trad").forEach(button => {
    button.addEventListener("click", toggleLanguage);
});

// applyLanguage démarre aussi l'horloge de l'en-tête.
applyLanguage(localStorage.getItem("language") === "en" ? "en" : "fr");

if (projectDialog) initProjects(projectDialog);


// ============================================================
// Widgets fixes (ordinateur)
// ============================================================

// Calcule le facteur d'échelle pour que les widgets gardent les proportions
// de l'écran de référence (voir « WIDGETS FIXES » à la fin de style.css).
// Pour revenir en arrière : supprimer cette section et ce bloc CSS.

function updateDesktopScale() {
    const style = getComputedStyle(document.documentElement);
    const refW = parseFloat(style.getPropertyValue("--ref-w")) || window.innerWidth;
    const refH = parseFloat(style.getPropertyValue("--ref-h")) || window.innerHeight;
    // On prend le plus petit rapport pour que tout tienne dans la fenêtre.
    const scale = Math.min(window.innerWidth / refW, window.innerHeight / refH);
    document.documentElement.style.setProperty("--desktop-scale", scale);
}

updateDesktopScale();
window.addEventListener("resize", updateDesktopScale);
