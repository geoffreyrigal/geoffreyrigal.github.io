async function loadJSON(path) {
    const answer = await fetch(path);
    if (!answer.ok) throw new Error(`Could not load ${path}: ${answer.status}`);
    return answer.json();
}

async function loadWeather({ latitude, longitude }) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`;
    try {
        console.log(await loadJSON(url));
    } catch (error) {
        console.warn("Météo indisponible", error);
    }
}

function loadLimogesWeather() {
    return loadWeather({ latitude: 45.8336, longitude: 1.2611 });
}

if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
        position => loadWeather(position.coords),
        loadLimogesWeather,
        { timeout: 8000 }
    );
} else {
    loadLimogesWeather();
}

let selectedProject = null;
let englishProjects = {};
let infoView = "stage";
let currentImages = [];
let currentImageIndex = 0;
let currentAlt = "";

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
    } else {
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
            dot.addEventListener("click", () => {
                currentImageIndex = idx;
                updateCarrouselDisplay(content);
            });
            indicators.appendChild(dot);
        });
    }
}

function initCarrousel(content) {
    const prevBtn = content.querySelector(".content-carrousel .prev");
    const nextBtn = content.querySelector(".content-carrousel .next");

    if (prevBtn) {
        prevBtn.addEventListener("click", () => {
            if (currentImages.length > 1) {
                currentImageIndex = (currentImageIndex - 1 + currentImages.length) % currentImages.length;
                updateCarrouselDisplay(content);
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            if (currentImages.length > 1) {
                currentImageIndex = (currentImageIndex + 1) % currentImages.length;
                updateCarrouselDisplay(content);
            }
        });
    }

    const image = content.querySelector(".content-image");
    let startX = 0;

    image.addEventListener("touchstart", (e) => {
        startX = e.changedTouches[0].clientX;
    }, { passive: true });

    image.addEventListener("touchend", (e) => {
        const diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) < 50 || currentImages.length <= 1) return;

        if (diff < 0) {
            currentImageIndex = (currentImageIndex + 1) % currentImages.length;
        } else {
            currentImageIndex = (currentImageIndex - 1 + currentImages.length) % currentImages.length;
        }
        updateCarrouselDisplay(content);
    }, { passive: true });

    document.addEventListener("keydown", (e) => {
        if (currentImages.length > 1) {
            if (e.key === "ArrowLeft") {
                currentImageIndex = (currentImageIndex - 1 + currentImages.length) % currentImages.length;
                updateCarrouselDisplay(content);
            } else if (e.key === "ArrowRight") {
                currentImageIndex = (currentImageIndex + 1) % currentImages.length;
                updateCarrouselDisplay(content);
            }
        }
    });
}

function inject_project(content, original, imageIndex = 0) {
    const project = document.documentElement.lang === "en"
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

const headerDateTime = document.querySelector(".header-datetime");
let clockTimer;
function updateHeaderDateTime() {
    if (!headerDateTime) return;
    const locale = document.documentElement.lang === "en" ? "en-GB" : "fr-FR";
    const now = new Date();
    const date = now.toLocaleDateString(locale, { day: "2-digit", month: "long" });
    const time = now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    headerDateTime.textContent = date + " - " + time;
    clearTimeout(clockTimer);
    clockTimer = setTimeout(updateHeaderDateTime, 60000 - now.getTime() % 60000);
}

const root = document.documentElement;
const settingsPanel = document.getElementById("mobile-settings");
const settingsButton = document.querySelector('[aria-controls="mobile-settings"]');

settingsButton.addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsButton.setAttribute("aria-expanded", String(!settingsPanel.hidden));
});
const themeIcons = document.querySelectorAll(".theme-toggle img");

function applyTheme(theme) {
    root.dataset.theme = theme;
    themeIcons.forEach(icon => {
        icon.src = theme === "dark" ? "img/sun.svg" : "img/moon.svg";
    });
}

const saved = localStorage.getItem("theme");
applyTheme(saved ?? "light");

function toggleTheme() {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("theme", next);
}

document.querySelectorAll(".theme-toggle").forEach(button => {
    button.addEventListener("click", toggleTheme);
});

const bgList = [
    ["sand_day", "sand_night"],
    ["dune_day", "dune_night"],
    ["wave_day", "wave_night"],
    ["fuji_day", "fuji_night"],
    ["ts_day", "ts_night"]
];
const rootStyle = document.documentElement.style;

let index = 0;
function changeBackground() {
    const light = 'url("/img/bg/' + bgList[index][0] + '.jpg")';
    const dark = 'url("/img/bg/' + bgList[index][1] + '.jpg")';
    rootStyle.setProperty("--bg-light", light);
    rootStyle.setProperty("--bg-dark", dark);
    index += 1;
    if (index >= bgList.length) {
        index = 0;
    }
}

document.querySelectorAll(".bg-change").forEach(button => {
    button.addEventListener("click", changeBackground);
});

// Ajoute une icône cliquable à la barre pour chaque projet.
function buildMenu(taskBar, projects, selectProject) {
    projects.forEach((project) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tsk-bar-item";
        button.dataset.project = project.title_menu;
        button.title = project.title_menu;
        button.setAttribute("aria-label", `${translate("openProject")} ${project.title_menu}`);
        button.setAttribute("aria-controls", "project-dialog");

        const imgLogo = document.createElement("img");
        imgLogo.src = project.logo;
        imgLogo.alt = "";

        button.appendChild(imgLogo);
        button.addEventListener("click", () => selectProject(project));
        taskBar.appendChild(button);
    });
}

function buildMobileMenu(menuApps, projects, selectProject) {
    projects.forEach((project) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "app";
        button.title = project.title_menu;
        button.setAttribute("aria-label", `${translate("openProject")} ${project.title_menu}`);
        button.setAttribute("aria-controls", "project-dialog");

        const imgLogo = document.createElement("img");
        imgLogo.src = project.logo;
        imgLogo.alt = "";

        const appName = document.createElement("span");
        appName.textContent = project.title_menu;

        button.append(imgLogo, appName);
        button.addEventListener("click", () => selectProject(project));
        menuApps.appendChild(button);
    });
}

async function main(projectDialog) {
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
        inject_project(content, project);
        projectDialog.scrollTop = 0;
        projectDialog.showModal();
        document.querySelectorAll(".tsk-bar button[data-project]").forEach((button) => {
            button.classList.toggle("has-point", button.dataset.project === project.title_menu);
        });
    }

    projectDialog.addEventListener("close", () => {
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
    if (taskBar) {
        buildMenu(taskBar, projects, showProject);
    }
    if (menuApps) {
        buildMobileMenu(menuApps, projects, showProject);
    }
}

const infoDialog = document.getElementById("info-dialog");

function openInfoDialog(view) {
    infoView = view;
    infoDialog.querySelector("#dialog-title").textContent = translate(view === "stage" ? "internshipTitle" : "contacts");
    infoDialog.querySelectorAll("[data-dialog-panel]").forEach((panel) => {
        panel.hidden = !panel.dataset.dialogPanel.split(" ").includes(view);
    });
    infoDialog.scrollTop = 0;
    infoDialog.showModal();
}

if (infoDialog) {
    document.querySelectorAll("[data-dialog-view]").forEach(button => {
        button.addEventListener("click", () => openInfoDialog(button.dataset.dialogView));
    });

    const url = new URL(window.location.href);
    const stageRequested = url.searchParams.has("stage");
    const stageShown = sessionStorage.getItem("stage-dialog-shown");

    if (stageRequested) {
        url.searchParams.delete("stage");
        history.replaceState(history.state, "", url);
    }

    if (stageRequested || !stageShown) {
        openInfoDialog("stage");
        sessionStorage.setItem("stage-dialog-shown", "true");
    }
}

const cvDialog = document.getElementById("cv-dialog");
if (cvDialog) {
    document.querySelectorAll('[aria-controls="cv-dialog"]').forEach(button => {
        button.addEventListener("click", () => cvDialog.showModal());
    });
}

const projectDialog = document.getElementById("project-dialog");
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
        inject_project(projectDialog.querySelector(".project-content"), selectedProject, currentImageIndex);
    }
    updateHeaderDateTime();
}

document.querySelectorAll(".trad").forEach(button => {
    button.addEventListener("click", () => {
        const language = root.lang === "fr" ? "en" : "fr";
        localStorage.setItem("language", language);
        applyLanguage(language);
    });
});

applyLanguage(localStorage.getItem("language") === "en" ? "en" : "fr");
if (projectDialog) {
    main(projectDialog);
}
