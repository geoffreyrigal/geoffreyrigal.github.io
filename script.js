async function charge_file() {
    const answer = await fetch("content.json");
    const text = await answer.json();
    return text;
}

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
            dot.setAttribute("aria-label", `Afficher l'image ${idx + 1}`);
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

async function inject_project(content, project) {
    content.querySelector(".content-title").textContent = project.title;
    content.querySelector(".content-date").textContent = project.date;
    content.querySelector(".content-language-title").textContent = "Langage utilisé(s) : ";
    content.querySelector(".content-language").textContent = project.languages.join(", ");
    content.querySelector(".content-techno-title").textContent = "Technologies utilisé(s) : ";
    content.querySelector(".content-techno").textContent = project.techno.join(", ");
    content.querySelector(".content-usage-title").textContent = "Role du projet";
    content.querySelector(".content-usage").textContent = project.usage;
    content.querySelector(".content-description-title").textContent = "Description du projet";
    content.querySelector(".content-description").textContent = project.description;

    const repoTitle = content.querySelector(".content-repo-title");
    const repoLink = content.querySelector(".content-repo");
    if (project.repo) {
        repoTitle.textContent = "Dépot Github : ";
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

    currentImageIndex = 0;
    currentAlt = project.alt_img || project.title || "Image du projet";
    updateCarrouselDisplay(content);
}

const root = document.documentElement;
const imgTheme = document.querySelector(".theme-img");

function applyTheme(theme) {
    root.dataset.theme = theme;
    imgTheme.src = theme === "dark" ? "img/sun.svg" : "img/moon.svg";
}

const saved = localStorage.getItem("theme");
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
applyTheme(saved ?? (prefersDark ? "dark" : "light"));   // au chargement

document.querySelector(".theme-toggle").addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("theme", next);
});

function buildMenu(liste, projects, content) {
    const categoryLists = {};

    projects.forEach((project, index) => {
        if (!categoryLists[project.category]) {
            const categoryLi = document.createElement("li");

            const categoryTitle = document.createElement("strong");
            categoryTitle.textContent = project.category;
            categoryLi.appendChild(categoryTitle);

            const subUl = document.createElement("ul");
            categoryLi.appendChild(subUl);

            liste.appendChild(categoryLi);
            categoryLists[project.category] = subUl;
        }

        const li = document.createElement("li");
        li.textContent = project.title_menu;
        li.classList.add("project-item");
        li.dataset.index = index;

        li.addEventListener("click", () => {
            // marque comme actif l'entrée cliquée dans les DEUX menus
            document.querySelectorAll(".project-item").forEach((item) => {
                item.classList.toggle("active", Number(item.dataset.index) === index);
            });

            inject_project(content, project);
            document.querySelector(".header-mobile-menu").removeAttribute("open"); // referme le dropdown
        });

        categoryLists[project.category].appendChild(li);
    });
}

async function main() {
    const projects = await charge_file();
    const content = document.querySelector(".project-content");

    initCarrousel(content);

    document
        .querySelectorAll(".project-menu > ul, .header-mobile-menu > ul")
        .forEach((liste) => buildMenu(liste, projects, content));
}

const infoDialog = document.getElementById("info-dialog");

if (infoDialog) {
    function openInfoDialog(view) {
        const showStage = view === "stage";
        infoDialog.querySelector("#dialog-title").textContent = showStage
            ? "Je recherche un stage en développement informatique"
            : "Contacts";
        infoDialog.querySelector("#stage-details").hidden = !showStage;
        infoDialog.showModal();
    }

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

if (document.querySelector(".project-content")) {
    main();
}
