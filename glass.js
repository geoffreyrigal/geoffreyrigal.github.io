// Adaptation pédagogique originale de la méthode décrite par Kube.
// https://kube.io/blog/liquid-glass-css-svg/

// L’espace de noms indique au navigateur que les balises créées appartiennent au SVG.
const NS = 'http://www.w3.org/2000/svg';
// Crée le conteneur SVG qui hébergera les filtres.
const svg = document.createElementNS(NS, 'svg');
// Donne au conteneur une largeur affichée de zéro.
svg.setAttribute('width', '0');
// Donne au conteneur une hauteur affichée de zéro.
svg.setAttribute('height', '0');
// Sort le conteneur du flux pour éviter de déplacer le contenu de la page.
svg.style.position = 'absolute';
// Masque ce conteneur technique aux lecteurs d’écran.
svg.setAttribute('aria-hidden', 'true');
// Crée la balise <defs> dans laquelle on rangera les définitions de filtres.
const defs = document.createElementNS(NS, 'defs');
// Place <defs> à l’intérieur du SVG.
svg.append(defs);
// Insère le SVG au début du corps de la page pour pouvoir référencer ses filtres.
document.body.prepend(svg);

// Cette fonction construit une balise SVG à partir de son nom et de ses attributs.
function node(name, attributes) {
    // Crée la balise demandée, par exemple <filter> ou <feImage>.
    const el = document.createElementNS(NS, name);
    // Parcourt les paires nom-valeur et inscrit chaque attribut sur la balise.
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    // Renvoie la balise prête à être insérée dans le SVG.
    return el;
// Fin de la création d’une balise.
}

// 1. Profil convexe de la surface (squircle).
// Calcule la hauteur relative du verre à la position t dans le rebord.
function surface(t) {
    // Ramène t entre 0 et 1, puis applique la racine quatrième de 1 − (1 − t)⁴. La hauteur passe de 0 au bord à 1 sur le plat.
    return Math.pow(1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4), 0.25);
// Fin du calcul du profil.
}

// 2. Déviation du rayon selon Snell-Descartes (air -> verre).
// Calcule le décalage selon la position t, la largeur du rebord, l’épaisseur du verre et son indice optique (1,5 par défaut).
function displacement(t, bezel, thickness, ior = 1.5) {
    // Choisit un petit pas de part et d’autre de t pour estimer la pente.
    const e = 0.001;
    // Compare les deux hauteurs voisines et ajuste la pente aux proportions réelles du rebord.
    const slope = thickness / bezel * (surface(t + e) - surface(t - e)) / (2 * e);
    // Convertit la pente en angle d’incidence, mesuré en radians par rapport à la perpendiculaire à la surface.
    const incidence = Math.atan(slope);
    // Applique la loi de Snell-Descartes avec un indice de 1 pour l’air pour obtenir l’angle du rayon dans le verre.
    const refraction = Math.asin(Math.sin(incidence) / ior);
    // Multiplie la hauteur locale du verre par la tangente de la déviation pour obtenir le décalage latéral.
    return thickness * surface(t) * Math.tan(incidence - refraction);
// Fin du calcul de réfraction.
}

// 3. Image RG : rouge = déplacement X, vert = déplacement Y.
// Fabrique la carte pour un panneau de largeur, hauteur et rayon donnés en pixels.
function makeMap(width, height, radius) {
    // Crée en mémoire la surface de dessin qui contiendra la carte.
    const canvas = document.createElement('canvas');
    // Donne au dessin la largeur et la hauteur du panneau.
    canvas.width = width; canvas.height = height;
    // Récupère les outils de dessin en deux dimensions.
    const ctx = canvas.getContext('2d');
    // Réserve quatre valeurs par pixel pour les canaux rouge, vert, bleu et alpha.
    const pixels = ctx.createImageData(width, height);
    // Limite la largeur de la bande déformée à 26 pixels et au rayon de l’arrondi.
    const bezel = Math.min(26, radius);
    // Précalcule 256 décalages du bord au centre du rebord, avec une épaisseur simulée de 40 pixels.
    const samples = Array.from({length: 256}, (_, i) => displacement(i / 255, bezel, 40));
    // Choisit le plus grand décalage comme référence, avec un minimum de 1 pour pouvoir diviser par cette valeur.
    const max = Math.max(...samples, 1);
    // Parcourt les lignes de la carte de haut en bas.
    for (let y = 0; y < height; y++) {
        // Parcourt chaque ligne de gauche à droite.
        for (let x = 0; x < width; x++) {
            // Distance signée au rectangle arrondi et normale locale.
            // Repère le centre du pixel par rapport au centre du panneau et le demi-pixel évite de mesurer depuis son coin.
            const px = x + .5 - width / 2, py = y + .5 - height / 2;
            // Mesure la position horizontale par rapport à la partie centrale du rectangle, en exploitant sa symétrie.
            const qx = Math.abs(px) - (width / 2 - radius);
            // Fait le même calcul verticalement.
            const qy = Math.abs(py) - (height / 2 - radius);
            // Conserve sur chaque axe uniquement la distance qui dépasse cette partie centrale.
            const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
            // Calcule la longueur du vecteur (ox, oy) par le théorème de Pythagore.
            const len = Math.hypot(ox, oy);
            // Calcule la distance signée au contour arrondi — négative dedans, nulle au bord et positive dehors.
            const d = len + Math.min(Math.max(qx, qy), 0) - radius;
            // Prépare les deux composantes de la normale, la direction perpendiculaire au contour.
            let nx = 0, ny = 0;
            // Si la longueur est positive, la ramène à 1 et rétablit les signes pour orienter la normale vers l’extérieur.
            if (len > 0) { nx = ox / len * Math.sign(px); ny = oy / len * Math.sign(py); }
            // Sinon, si le côté le plus proche est vertical, oriente la normale vers la gauche ou la droite.
            else if (qx > qy) nx = Math.sign(px);
            // Dans le cas restant, oriente la normale vers le haut ou le bas.
            else ny = Math.sign(py);
            // Dans la bande intérieure, transforme la distance au bord en indice de 0 à 255 et normalise le décalage et ailleurs, utilise zéro.
            const amount = d <= 0 && d > -bezel ? samples[Math.round(-d / bezel * 255)] / max : 0;
            // Trouve le premier canal du pixel dans le tableau en comptant quatre valeurs par pixel.
            const i = (y * width + x) * 4;
            // Encode dans le rouge le décalage horizontal vers l’intérieur et sans décalage, le résultat arrondi vaut 128.
            pixels.data[i] = Math.round(127.5 - nx * amount * 127.5);
            // Encode dans le vert le décalage vertical selon le même principe.
            pixels.data[i+1] = Math.round(127.5 - ny * amount * 127.5);
            // Fixe le bleu à 128 et rend le pixel opaque et le filtre lira les canaux rouge et vert.
            pixels.data[i+2] = 128; pixels.data[i+3] = 255;
        // Fin du parcours de la ligne.
        }
    // Fin du parcours de toutes les lignes.
    }
    // Copie les pixels calculés sur le canvas à partir du coin supérieur gauche.
    ctx.putImageData(pixels, 0, 0);
    // Renvoie le dessin sous forme d’URL PNG et double le maximum car le filtre SVG déplace au plus de la moitié de son échelle sur chaque axe.
    return { url: canvas.toDataURL(), scale: 2 * max };
// Fin de la construction de la carte.
}

// 4. Un filtre SVG par élément, recalculé uniquement au redimensionnement.
// Parcourt les éléments de classe liquid-glass pour donner à chacun son propre filtre.
document.querySelectorAll('.liquid-glass').forEach((el, index) => {
    // Construit un identifiant unique à partir du numéro du panneau.
    const id = `glass-${index}`;
    // Crée un filtre couvrant tout le panneau, interprète les couleurs en sRGB et exprime les mesures des opérations dans le repère du panneau.
    const filter = node('filter', { id, x: '0%', y: '0%', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB', primitiveUnits: 'userSpaceOnUse' });
    // Prépare l’image de déplacement nommée « map » et autorise son étirement aux dimensions du panneau.
    const map = node('feImage', { result: 'map', x: 0, y: 0, preserveAspectRatio: 'none' });
    // Applique un léger flou au fond et nomme le résultat « soft » pour le réutiliser.
    const blur = node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: .7, result: 'soft' });
    // Déforme ce fond flouté à partir de la carte en lisant le rouge pour X et le vert pour Y.
    const distort = node('feDisplacementMap', { in: 'soft', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G' });
    // Place les trois opérations dans le filtre dans leur ordre d’utilisation, puis ajoute le filtre aux définitions SVG.
    filter.append(map, blur, distort); defs.append(filter);
    // Mémorise l’échelle de référence du panneau et elle sera renseignée après le calcul de la carte.
    let baseScale = 0;
    // Multiplie cette échelle par data-strength (1 par défaut) pour régler la force de la déformation.
    function updateStrength() { distort.setAttribute('scale', baseScale * Number(el.dataset.strength || 1)); }
    // Prépare une fonction appelée lors de la première mesure du panneau puis lorsque sa taille observée change.
    new ResizeObserver(() => {
        // Lit la largeur et la hauteur du panneau, bordures comprises, en pixels entiers.
        const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
        // Interrompt cette mise à jour si une des dimensions est nulle.
        if (!w || !h) return;
        // Lit le rayon CSS du coin supérieur gauche, utilise 36 comme repli et le borne entre 1 et la moitié du plus petit côté.
        const radius = Math.max(1, Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 36, w/2, h/2));
        // Génère la carte avec ces dimensions et ce rayon.
        const data = makeMap(w, h, radius);
        // Charge la carte dans <feImage> et fixe ses dimensions pour l’aligner sur le panneau.
        map.setAttribute('href', data.url); map.setAttribute('width', w); map.setAttribute('height', h);
        // Mémorise la nouvelle échelle puis applique immédiatement l’intensité choisie.
        baseScale = data.scale; updateStrength();
        // Si le navigateur accepte cette syntaxe CSS, applique le filtre SVG à l’arrière-plan du panneau.
        if (CSS.supports('backdrop-filter', `url(#${id})`)) el.style.backdropFilter = `url(#${id})`;
    // Démarre la surveillance de la taille de cet élément.
    }).observe(el);
    // Surveille uniquement les changements de data-strength pour régler le filtre sans recalculer la carte.
    new MutationObserver(updateStrength).observe(el, { attributes: true, attributeFilter: ['data-strength'] });
// Fin de la configuration de chaque panneau.
});
