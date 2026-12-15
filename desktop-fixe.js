// Widgets fixes : calcule le facteur d'échelle pour que les widgets
// gardent les proportions de l'écran de référence (voir desktop-fixe.css).
// Pour revenir en arrière : supprimer ce fichier et sa ligne dans index.html.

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
