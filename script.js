// ============================================================
// 1. Éléments de la page
// ============================================================

const root = document.documentElement;
const rootStyle = root.style;
const headerDateTimes = document.querySelectorAll(".header-datetime");
const widgetDate = document.querySelector(".widget-date");
const widgetTime = document.querySelector(".widget-time");
const themeIcons = document.querySelectorAll(".theme-toggle img");
const settingsPanel = document.getElementById("mobile-settings");
const settingsButton = document.querySelector('[aria-controls="mobile-settings"]');
const infoDialog = document.getElementById("info-dialog");
const cvDialog = document.getElementById("cv-dialog");
const widgetDialog = document.getElementById("widget-dialog");
const appDialog = document.getElementById("app-dialog");
const projectDialog = document.getElementById("project-dialog");


// ============================================================
// 2. État de l'application
// ============================================================

let selectedProject = null;
let englishProjects = {};
let infoView = "stage";
let currentImages = [];
let currentImageIndex = 0;
let currentAlt = "";
let clockTimer;
let bgIndex = 0;
let lastWeather = null;


// ============================================================
// 3. Utilitaires
// ============================================================

async function loadJSON(path) {
    const answer = await fetch(path);
    if (!answer.ok) throw new Error(`Could not load ${path}: ${answer.status}`);
    return answer.json();
}

// Sur ordinateur, dialogs non modaux (show) pour que le header reste cliquable.
// Ils peuvent se superposer : dialogStack les range du plus ancien au plus récent.
// Sur tablette et téléphone, modaux comme avant.
const dialogStack = [];

function bringToFront(dialog) {
    const index = dialogStack.indexOf(dialog);
    if (index !== -1) dialogStack.splice(index, 1);
    dialogStack.push(dialog);
    // Taille normale : sous le dock (9999), pour pouvoir changer de projet.
    // Maximisé : au-dessus du dock, mais toujours sous le header (20000, dans style.css).
    dialogStack.forEach((item, i) => {
        item.style.zIndex = (item.classList.contains("maximized") ? 10000 : 0) + i + 1;
    });
}

function openDialog(dialog) {
    if (window.matchMedia("(min-width: 1051px)").matches) {
        dialog.show();
        bringToFront(dialog);
    } else {
        dialog.showModal();
    }
}

document.querySelectorAll("dialog").forEach(dialog => {
    // Un clic sur un dialog en arrière-plan le repasse devant, comme une fenêtre macOS.
    dialog.addEventListener("pointerdown", () => {
        if (dialog.open && !dialog.matches(":modal")) bringToFront(dialog);
    });
    dialog.addEventListener("close", () => {
        const index = dialogStack.indexOf(dialog);
        if (index !== -1) dialogStack.splice(index, 1);
        dialog.style.zIndex = "";
    });
});

// Échap ne ferme que les dialogs modaux : on ferme à la main celui du dessus.
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") dialogStack.at(-1)?.close();
});


// ============================================================
// 4. Météo
// ============================================================

async function getCity(latitude, longitude) {
    try {
        const resultReq = await loadJSON(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=jsonv2&zoom=10&accept-language=fr`);
        // Selon la taille de la commune, OpenStreetMap range son nom dans un champ différent.
        const a = resultReq.address ?? {};
        const name = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
        if (name) return name;
    } catch(error) {
        console.warn("Optention de la ville par coordonnées impossible", error)
    }
    return "Paris"
}

function injectWeather(city, wd) {
    const box = document.querySelector(".weather-box");
    if (!box) return;
    lastWeather = { city, wd };
    const english = root.lang === "en";

    box.style.background = wd.cIsDay ? wd.cWeatherCode[4] : BG_NIGHT;

    const cityName = box.querySelector(".weather-city");
    const currentTemperature = box.querySelector(".weather-current-temperature");
    const currentLabel = box.querySelector(".weather-current-label");
    const todayMax = box.querySelector(".weather-max");
    const todayMin = box.querySelector(".weather-min");

    cityName.removeAttribute("data-i18n");
    cityName.textContent = city;
    currentTemperature.textContent = wd.cTemperature + "°C\u00A0\u00A0|";
    currentLabel.textContent = weatherLabel(wd.cWeatherCode);
    todayMax.textContent = "Max: " + wd.tdTemperatureMax + "°C";
    todayMin.textContent = "Min: " + wd.tdTemperatureMin + "°C";

    const hourlyBox = box.querySelector(".weather-box-hourly");
    hourlyBox.replaceChildren();

    wd.hTime.forEach((time, i) => {
        const boxElem = document.createElement("div");
        const hourElem = document.createElement("p");
        const iconElem = document.createElement("img");
        const tempElem = document.createElement("p");

        boxElem.className = "weather-box-hourly-element";
        hourElem.className = "weather-hourly-hour";
        iconElem.className = "weather-hourly-icon";
        tempElem.className = "weather-hourly-temperature";

        hourElem.textContent = english ? time + ":00" : time + "h";
        iconElem.src = "img/meteocons/" + wd.hWeatherCode[i][2];
        iconElem.alt = weatherLabel(wd.hWeatherCode[i]);
        tempElem.textContent = Math.round(wd.hTemperature[i]) + "°";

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

async function loadWeather({ latitude, longitude }) {
    const openMeteoLink = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}`

    try {
        const cLink = `&current=temperature_2m,weather_code,is_day`
        const hLink = `&hourly=temperature_2m,weather_code&forecast_hours=6`
        const dLink = `&daily=weather_code,temperature_2m_min,temperature_2m_max&timezone=auto`
        const weatherDataRaw = await loadJSON(openMeteoLink + cLink + hLink + dLink);

        const weatherData = getWeatherData(weatherDataRaw);
        const city = await getCity(latitude, longitude);
        
        injectWeather(city, weatherData);
    } catch (error) {
        console.warn("Météo indisponible", error);
    }
}

function loadLimogesWeather() {
    return loadWeather({ latitude: 45.8336, longitude: 1.2611 });
}

function extractHours(tab) {
    const newtab = [];
    for (let i = 0; i < tab.length; i++) {
        newtab.push(new Date(tab[i]).getHours());
    }
    return newtab;
}

const DAYS_FR = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function extractDays(tab) {
    const newtab = [];
    for (let i = 0; i < tab.length; i++) {
        newtab.push(new Date(tab[i] + "T12:00").getDay());
    }
    return newtab;
}

const BG_BLUE       = "linear-gradient(#354a79, #868fb4)"; 
const BG_BLUE_DARK  = "linear-gradient(#354a79, #868fb4)"; 
const BG_BLUE_GREY  = "linear-gradient(#354a79, #868fb4)"; 
const BG_GREY_LIGHT = "linear-gradient(#566586, #828692)"; 
const BG_GREY_DARK  = "linear-gradient(#353f55, #5a5d66)"; 
const BG_NIGHT      = "linear-gradient(#0a0c0f, #1c1c1d)"; 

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

function findWeatherCode(code) {
    const line = weatherCodes.find(entry => entry[0] === code);
    return line ?? [code, "Inconnu", "not-available.svg", "not-available.svg", BG_BLUE];
}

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
        cIsDay: c.is_day,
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

function updateDateTime() {
    const locale = root.lang === "en" ? "en-GB" : "fr-FR";
    const now = new Date();
    const date = now.toLocaleDateString(locale, { day: "2-digit", month: "long" });
    const time = now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    headerDateTimes.forEach(element => element.textContent = date + " - " + time);
    const weekday = now.toLocaleDateString(locale, { weekday: "long" });
    widgetDate.textContent = weekday.charAt(0).toUpperCase() + weekday.slice(1) + "\n" + date;
    widgetTime.textContent = time;
    clearTimeout(clockTimer);
    clockTimer = setTimeout(updateDateTime, 60000 - now.getTime() % 60000);
}


// ============================================================
// 6. Thème clair / sombre
// ============================================================

function applyTheme(theme) {
    root.dataset.theme = theme;
    themeIcons.forEach(icon => {
        icon.src = theme === "dark" ? "img/sun.svg" : "img/moon.svg";
    });
    document.querySelectorAll("img[data-dark]").forEach(img => {
        img.src = theme === "dark" ? img.dataset.dark : img.dataset.light;
    });
}

function toggleTheme() {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("theme", next);
}


// ============================================================
// 7. Fonds d'écran
// ============================================================

const bgList = [
    ["sand_day", "sand_night"],
    ["dune_day", "dune_night"],
    ["nurb_day", "nurb_night"],
    ["plane_day", "plane_night"],
    ["fuji_day", "fuji_night"],
    ["ts_day", "ts_night"]
];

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

function toggleSettingsPanel() {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsButton.setAttribute("aria-expanded", String(!settingsPanel.hidden));
}


// ============================================================
// 9. Carrousel d'images
// ============================================================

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

function updateCarrouselDisplay(content) {
    const carrousel = content.querySelector(".content-carrousel");
    if (!carrousel) return;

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

    if (currentImages.length <= 1) {
        if (prevBtn) prevBtn.style.display = "none";
        if (nextBtn) nextBtn.style.display = "none";
        if (indicators) indicators.style.display = "none";
        return;
    }

    if (prevBtn) prevBtn.style.display = "flex";
    if (nextBtn) nextBtn.style.display = "flex";

    if (!indicators) {
        indicators = document.createElement("div");
        indicators.className = "carrousel-indicators";
        carrousel.appendChild(indicators);
    }
    indicators.style.display = "flex";
    indicators.innerHTML = "";

    currentImages.forEach((_, idx) => {
        const dot = document.createElement("button");
        dot.className = "carrousel-dot" + (idx === currentImageIndex ? " active" : "");
        dot.type = "button";
        dot.setAttribute("aria-label", `${translate("slide")} ${idx + 1}`);
        dot.addEventListener("click", () => showImage(content, idx));
        indicators.appendChild(dot);
    });
}

function initCarrousel(content) {
    const prevBtn = content.querySelector(".content-carrousel .prev");
    const nextBtn = content.querySelector(".content-carrousel .next");
    const image = content.querySelector(".content-image");

    prevBtn?.addEventListener("click", () => showPreviousImage(content));
    nextBtn?.addEventListener("click", () => showNextImage(content));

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

    document.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") showPreviousImage(content);
        else if (e.key === "ArrowRight") showNextImage(content);
    });
}


// ============================================================
// 10. Fiche projet
// ============================================================

function injectProject(content, original, imageIndex = 0) {
    const project = root.lang === "en"
        ? { ...original, ...englishProjects[original.id] }
        : original;

    content.querySelector(".content-title").textContent = project.title;
    content.querySelector(".content-date").textContent = project.date;
    const languagesRow = content.querySelector(".content-language").parentElement;
    languagesRow.hidden = project.languages.length === 0;
    content.querySelector(".content-language-title").textContent = translate("languages");
    content.querySelector(".content-language").textContent = project.languages.join(", ");
    const technoRow = content.querySelector(".content-techno").parentElement;
    technoRow.hidden = project.techno.length === 0;
    content.querySelector(".content-techno-title").textContent = translate("technologies");
    content.querySelector(".content-techno").textContent = project.techno.join(", ");
    content.querySelector(".content-usage-title").textContent = translate("purpose");
    content.querySelector(".content-usage").innerHTML = project.usage;
    content.querySelector(".content-description-title").textContent = translate("description");
    content.querySelector(".content-description").innerHTML = project.description;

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

function buildMenu(taskBar, projects, selectProject) {
    projects.forEach((project) => {
        const button = createProjectButton(project, "tsk-bar-item", selectProject);
        button.dataset.project = project.title_menu;
        taskBar.appendChild(button);
    });
}

function buildMobileMenu(menuApps, projects, selectProject) {
    const page = menuApps.querySelector(".m-apps-page") ?? menuApps;
    projects.forEach((project) => {
        const button = createProjectButton(project, "app", selectProject);
        const appName = document.createElement("span");
        appName.textContent = project.title_menu;
        button.appendChild(appName);
        page.appendChild(button);
    });
}

// Grille mobile : répartit les apps en pages qui défilent horizontalement, comme sur iPhone.
function paginateMobileMenu(menuApps) {
    const footer = document.querySelector(".m-footer-links");
    const dots = document.querySelector(".m-apps-dots");

    // Grille masquée (ordinateur) : rien à mesurer.
    if (!menuApps.offsetParent) return;

    const currentPage = Math.round(menuApps.scrollLeft / (menuApps.clientWidth || 1));

    // Toutes les apps sur une seule page le temps de les mesurer.
    const apps = [...menuApps.querySelectorAll(".app")];
    const firstPage = document.createElement("div");
    firstPage.className = "m-apps-page";
    firstPage.append(...apps);
    menuApps.replaceChildren(firstPage);

    const DOTS_SPACE = 32; // place réservée aux points au-dessus du footer
    const footerTop = footer ? footer.getBoundingClientRect().top : window.innerHeight;
    const appsTop = menuApps.getBoundingClientRect().top + window.scrollY;
    const height = Math.max(0, footerTop - DOTS_SPACE - appsTop);
    menuApps.style.height = `${height}px`;
    if (dots) dots.style.bottom = `${window.innerHeight - footerTop + 12}px`;

    const style = getComputedStyle(firstPage);
    const columns = style.gridTemplateColumns.split(" ").length;
    const gap = parseFloat(style.rowGap) || 0;
    const appHeight = Math.max(...apps.map(app => app.offsetHeight));
    const rows = Math.max(1, Math.floor((height + gap) / (appHeight + gap)));
    const perPage = columns  * rows;

    const pages = [];
    for (let i = 0; i < apps.length; i += perPage) {
        const page = document.createElement("div");
        page.className = "m-apps-page";
        page.append(...apps.slice(i, i + perPage));
        pages.push(page);
    }
    menuApps.replaceChildren(...pages);

    if (dots) {
        dots.replaceChildren(...pages.map((page, index) => {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.setAttribute("aria-label", `Page ${index + 1}`);
            dot.addEventListener("click", () => {
                menuApps.scrollTo({ left: index * menuApps.clientWidth, behavior: "smooth" });
            });
            return dot;
        }));
        dots.hidden = pages.length < 2;
    }

    const target = Math.min(currentPage, pages.length - 1);
    menuApps.scrollLeft = target * menuApps.clientWidth;
    updateMobileMenuDots(menuApps);
}

function updateMobileMenuDots(menuApps) {
    const dots = document.querySelectorAll(".m-apps-dots button");
    const current = Math.round(menuApps.scrollLeft / (menuApps.clientWidth || 1));
    dots.forEach((dot, index) => dot.classList.toggle("active", index === current));
}

function initMobileMenuPages(menuApps) {
    paginateMobileMenu(menuApps);
    menuApps.addEventListener("scroll", () => updateMobileMenuDots(menuApps), { passive: true });

    // Un seul recalcul par image, même si resize se déclenche en rafale.
    let pending = false;
    window.addEventListener("resize", () => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
            pending = false;
            paginateMobileMenu(menuApps);
        });
    });
}

const SHOWN_TECHNOS = {
    "React 19": "React",
    "Spring Boot": "Spring Boot",
    "Tailwind CSS": "Tailwind CSS",
    "Vite": "Vite",
    "Fusion360": "Fusion 360",
    "Kathará": "Réseau"
};

// Compétences sans projet sur le site : { "Compétence": ["Texte affiché"] }.
const SKILLS_WITHOUT_PROJECT = {};

// Textes du tableau des compétences qui changent selon la langue (clés de i18n.js).
// Les clés de SKILL_LEVELS et SKILLS_WITHOUT_PROJECT restent en français.
const SKILL_TRANSLATIONS = {
    "Réseau": "skillNetwork"
};

function skillText(name) {
    return SKILL_TRANSLATIONS[name] ? translate(SKILL_TRANSLATIONS[name]) : name;
}

let skillsTableArgs = null;

const SKILL_LEVELS = {
    "HTML/CSS": 3,
    "Python": 3,
    "JavaScript": 2,
    "C++": 1,
    "Java": 1,
    "Rust": 1,
    "SQL": 2,
    "TypeScript": 2,
    "Fusion 360": 1,
    "React": 2,
    "Tailwind CSS": 3,
    "Vite": 2,
    "Réseau": 2,
    "Bash": 2
};

function groupProjectsBy(projects, getSkills) {
    const skills = {};
    projects.forEach((project) => {
        getSkills(project).forEach((skill) => {
            if (!skills[skill]) skills[skill] = [];
            skills[skill].push(project);
        });
    });
    const names = Object.keys(skills).sort((a, b) =>
        skills[b].length - skills[a].length || a.localeCompare(b)
    );
    return names.map((name) => [name, skills[name]]);
}

function buildSkillsTable(table, projects, selectProject) {
    skillsTableArgs = [table, projects, selectProject];
    const languages = groupProjectsBy(projects, (project) => project.languages);
    const technos = groupProjectsBy(projects, (project) =>
        project.techno.filter((techno) => techno in SHOWN_TECHNOS).map((techno) => SHOWN_TECHNOS[techno])
    );
    const others = Object.entries(SKILLS_WITHOUT_PROJECT);

    table.replaceChildren();
    const body = document.createElement("tbody");

    [...languages, ...technos, ...others].forEach(([name, skillProjects]) => {
        const row = document.createElement("tr");

        const skillCell = document.createElement("th");
        skillCell.scope = "row";
        skillCell.textContent = skillText(name);

        const projectsCell = document.createElement("td");
        const projectsList = document.createElement("div");
        projectsList.className = "skill-projects";
        skillProjects.forEach((project) => {
            if (typeof project === "string") {
                const label = document.createElement("span");
                label.className = "skill-project skill-project-static";
                label.textContent = skillText(project);
                projectsList.appendChild(label);
                return;
            }
            const button = document.createElement("button");
            button.type = "button";
            button.className = "skill-project";
            button.textContent = project.title_menu;
            button.addEventListener("click", () => selectProject(project));
            projectsList.appendChild(button);
        });
        projectsCell.appendChild(projectsList);

        const level = Math.min(Math.max(SKILL_LEVELS[name] ?? skillProjects.length, 1), 3);
        const levelCell = document.createElement("td");
        levelCell.className = "skill-level";
        const stars = document.createElement("div");
        stars.className = "skill-stars";
        stars.setAttribute("role", "img");
        stars.setAttribute("aria-label", `${translate("skillLevel")} ${level} ${translate("skillLevelOf")} 3`);
        for (let i = 0; i < level; i++) {
            const star = document.createElement("span");
            star.textContent = "★";
            star.setAttribute("aria-hidden", "true");
            stars.appendChild(star);
        }
        levelCell.appendChild(stars);

        row.append(skillCell, levelCell, projectsCell);
        body.appendChild(row);
    });

    table.appendChild(body);
}


// ============================================================
// 12. Chargement des projets
// ============================================================

async function initProjects(projectDialog) {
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

    function showProject(project) {
        selectedProject = project;
        projectDialog.querySelector(".content-url").textContent = project.url;
        injectProject(content, project);
        projectDialog.scrollTop = 0;
        openDialog(projectDialog);
        document.querySelectorAll(".tsk-bar button[data-project]").forEach((button) => {
            button.classList.toggle("has-point", button.dataset.project === project.title_menu);
        });
    }

    projectDialog.querySelector(".dialog-zoom").addEventListener("click", () => {
        const toggle = () => {
            projectDialog.classList.toggle("maximized");
            if (!projectDialog.matches(":modal")) bringToFront(projectDialog);
        };
        if (document.startViewTransition) document.startViewTransition(toggle);
        else toggle();
    });

    projectDialog.addEventListener("close", () => {
        projectDialog.classList.remove("maximized");
        document.querySelector(".tsk-bar button.has-point")?.classList.remove("has-point");
    });

    document.querySelectorAll("[data-dialog-project]").forEach((button) => {
        const project = projects.find((entry) => entry.title_menu === button.dataset.dialogProject);
        if (project) {
            button.addEventListener("click", () => showProject(project));
        }
    });

    const taskBar = document.querySelector(".tsk-bar");
    const menuApps = document.querySelector(".m-apps");
    if (taskBar) buildMenu(taskBar, projects, showProject);
    if (menuApps) {
        buildMobileMenu(menuApps, projects, showProject);
        initMobileMenuPages(menuApps);
    }

    const skillsTable = document.querySelector(".competence-box table");
    if (skillsTable) buildSkillsTable(skillsTable, projects, showProject);
}


// ============================================================
// 13. Dialogues stage / contact / CV / Widget
// ============================================================

function openInfoDialog(view) {
    infoView = view;
    infoDialog.querySelector("#dialog-title").textContent = translate(view === "stage" ? "internshipTitle" : "contacts");
    infoDialog.querySelectorAll("[data-dialog-panel]").forEach((panel) => {
        panel.hidden = !panel.dataset.dialogPanel.split(" ").includes(view);
    });
    infoDialog.scrollTop = 0;
    openDialog(infoDialog);
}

function initInfoDialog() {
    document.querySelectorAll("[data-dialog-view]").forEach(button => {
        button.addEventListener("click", () => openInfoDialog(button.dataset.dialogView));
    });

    // Le dialog stage ne s'ouvre au chargement qu'avec un lien …/?stage.
    const url = new URL(window.location.href);
    if (url.searchParams.has("stage")) {
        url.searchParams.delete("stage");
        history.replaceState(history.state, "", url);
        openInfoDialog("stage");
    }
}

function initCvDialog() {
    document.querySelectorAll('[aria-controls="cv-dialog"]').forEach(button => {
        button.addEventListener("click", () => openDialog(cvDialog));
    });
}

function initWidgetDialog() {
    document.querySelectorAll('[aria-controls="widget-dialog"]').forEach(button => {
        button.addEventListener("click", () => openDialog(widgetDialog));
    });
}

function initWidgetSettings() {
    document.querySelectorAll(".widget-dialog-selection input[type='checkbox']").forEach((checkbox) => {
        checkbox.addEventListener("change", () => {
            const widget = document.querySelector("." + checkbox.value);
            if (widget) widget.hidden = !checkbox.checked;
        });
    });
}

// Version mobile : le widget est déplacé (pas copié) dans app-dialog pour que la météo
// et la traduction continuent de le mettre à jour, puis remis à sa place à la fermeture.
function initAppDialog() {
    const content = appDialog.querySelector(".app-dialog-content");
    const title = appDialog.querySelector("#app-dialog-title");
    let opened = null; // { widget, parent, next, hidden }

    document.querySelectorAll('[aria-controls="app-dialog"][data-widget]').forEach(button => {
        button.addEventListener("click", () => {
            const widget = document.querySelector("." + button.dataset.widget);
            if (!widget) return;
            opened = { widget, parent: widget.parentNode, next: widget.nextSibling, hidden: widget.hidden };
            widget.hidden = false; // visible même s'il est décoché dans les réglages des widgets
            content.appendChild(widget);
            const key = button.querySelector("span").dataset.i18n;
            title.dataset.i18n = key;
            title.textContent = translate(key);
            appDialog.scrollTop = 0;
            appDialog.showModal();
        });
    });

    appDialog.addEventListener("close", () => {
        if (!opened) return;
        opened.parent.insertBefore(opened.widget, opened.next);
        opened.widget.hidden = opened.hidden;
        opened = null;
    });
}

// ============================================================
// 14. Traduction
// ============================================================

function applyLanguage(language) {
    root.lang = language;

    document.querySelectorAll("[data-i18n]").forEach(element => {
        element.textContent = translate(element.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-label]").forEach(element => {
        element.setAttribute("aria-label", translate(element.dataset.i18nLabel));
    });

    document.querySelectorAll("[data-language]").forEach(element => {
        element.hidden = element.dataset.language !== language;
    });

    document.querySelectorAll(".trad").forEach(button => {
        button.title = translate("switchLanguage");
    });
    document.querySelectorAll('button[aria-controls="project-dialog"]').forEach(button => {
        button.setAttribute("aria-label", translate("openProject") + " " + button.title);
    });
    infoDialog.querySelector("#dialog-title").textContent = translate(infoView === "stage" ? "internshipTitle" : "contacts");

    const pdf = cvDialog.querySelector("embed");
    pdf.title = translate("cv");
    const source = language === "en" ? "content/CV_Rigal_Geoffrey_EN.pdf" : "content/CV_Rigal_Geoffrey.pdf";
    if (pdf.getAttribute("src") !== source) pdf.src = source;

    if (selectedProject) {
        injectProject(projectDialog.querySelector(".project-content"), selectedProject, currentImageIndex);
    }

    if (lastWeather) injectWeather(lastWeather.city, lastWeather.wd);

    if (skillsTableArgs) buildSkillsTable(...skillsTableArgs);

    updateDateTime();
    fitNoteText();
}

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
if (widgetDialog) initWidgetDialog();
if (widgetDialog) initWidgetSettings();
if (appDialog) initAppDialog();

document.querySelectorAll(".trad").forEach(button => {
    button.addEventListener("click", toggleLanguage);
});

applyLanguage(localStorage.getItem("language") === "en" ? "en" : "fr");

if (projectDialog) initProjects(projectDialog);


// ============================================================
// Widgets fixes (ordinateur)
// ============================================================


function updateDesktopScale() {
    const style = getComputedStyle(document.documentElement);
    const refW = parseFloat(style.getPropertyValue("--ref-w")) || window.innerWidth;
    const refH = parseFloat(style.getPropertyValue("--ref-h")) || window.innerHeight;
    const scale = Math.min(window.innerWidth / refW, window.innerHeight / refH);
    document.documentElement.style.setProperty("--desktop-scale", scale);
}

updateDesktopScale();
window.addEventListener("resize", updateDesktopScale);

function fitNoteText() {
    const box = document.querySelector(".note-box");
    if (!box) return;
    box.style.removeProperty("--note-font");
    const onDesktop = window.matchMedia("(min-width: 1051px)").matches && box.closest(".main-desktop");
    if (!onDesktop || box.hidden || box.clientHeight === 0) return;

    let min = 12;
    let max = 60;
    while (max - min > 0.5) {
        const size = (min + max) / 2;
        box.style.setProperty("--note-font", size + "px");
        if (box.scrollHeight <= box.clientHeight) min = size;
        else max = size;
    }
    box.style.setProperty("--note-font", min + "px");
}

const noteBox = document.querySelector(".note-box");
if (noteBox) new ResizeObserver(fitNoteText).observe(noteBox);
document.fonts.ready.then(fitNoteText);

// Hauteur du header, pour que les dialogs non modaux ne passent pas dessous.
const pcHeader = document.querySelector(".pc-header");
if (pcHeader) {
    new ResizeObserver(() => {
        rootStyle.setProperty("--pc-header-h", `${pcHeader.offsetHeight}px`);
    }).observe(pcHeader);
}
