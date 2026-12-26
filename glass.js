// Adaptation pédagogique originale de la méthode décrite par Kube.
// https://kube.io/blog/liquid-glass-css-svg/

const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg');
svg.setAttribute('width', '0');
svg.setAttribute('height', '0');
svg.style.position = 'absolute';
svg.setAttribute('aria-hidden', 'true');
const defs = document.createElementNS(NS, 'defs');
svg.append(defs);
document.body.prepend(svg);

function node(name, attributes) {
    const el = document.createElementNS(NS, name);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
}

// 1. Profil convexe de la surface (squircle).
// Calcule la hauteur relative du verre à la position t dans le rebord.
function surface(t) {
    // Hauteur = racine quatrième de 1 − (1 − t)⁴ : 0 au bord, 1 sur le plat.
    return Math.pow(1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4), 0.25);
}

// 2. Déviation du rayon selon Snell-Descartes (air -> verre).
// Décalage selon la position t, la largeur du rebord, l’épaisseur du verre et son indice optique.
function displacement(t, bezel, thickness, ior = 1.5) {
    const e = 0.001;
    const slope = thickness / bezel * (surface(t + e) - surface(t - e)) / (2 * e);
    const incidence = Math.atan(slope);
    const refraction = Math.asin(Math.sin(incidence) / ior);
    return thickness * surface(t) * Math.tan(incidence - refraction);
}

// 3. Image RG : rouge = déplacement X, vert = déplacement Y.
function makeMap(width, height, radius) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(width, height);
    // Bande déformée : 26 px maximum, sans dépasser le rayon de l’arrondi.
    const bezel = Math.min(26, radius);
    // 256 décalages précalculés du bord vers l’intérieur, pour un verre de 40 px d’épaisseur.
    const samples = Array.from({length: 256}, (_, i) => displacement(i / 255, bezel, 40));
    // Minimum de 1 pour pouvoir diviser par max.
    const max = Math.max(...samples, 1);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            // Distance signée au rectangle arrondi et normale locale.
            // Le demi-pixel mesure depuis le centre du pixel, pas depuis son coin.
            const px = x + .5 - width / 2, py = y + .5 - height / 2;
            const qx = Math.abs(px) - (width / 2 - radius);
            const qy = Math.abs(py) - (height / 2 - radius);
            const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
            const len = Math.hypot(ox, oy);
            // Négative dedans, nulle au bord, positive dehors.
            const d = len + Math.min(Math.max(qx, qy), 0) - radius;
            let nx = 0, ny = 0;
            if (len > 0) { nx = ox / len * Math.sign(px); ny = oy / len * Math.sign(py); }
            else if (qx > qy) nx = Math.sign(px);
            else ny = Math.sign(py);
            // Décalage normalisé dans la bande intérieure, zéro ailleurs.
            const amount = d <= 0 && d > -bezel ? samples[Math.round(-d / bezel * 255)] / max : 0;
            const i = (y * width + x) * 4;
            // Rouge = décalage horizontal, vert = vertical ; 128 signifie aucun décalage.
            pixels.data[i] = Math.round(127.5 - nx * amount * 127.5);
            pixels.data[i+1] = Math.round(127.5 - ny * amount * 127.5);
            pixels.data[i+2] = 128; pixels.data[i+3] = 255;
        }
    }
    ctx.putImageData(pixels, 0, 0);
    // feDisplacementMap déplace au plus de la moitié de son échelle : on double max.
    return { url: canvas.toDataURL(), scale: 2 * max };
}

// 4. Un filtre SVG par élément, recalculé uniquement au redimensionnement.
document.querySelectorAll('.liquid-glass').forEach((el, index) => {
    const id = `glass-${index}`;
    const filter = node('filter', { id, x: '0%', y: '0%', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB', primitiveUnits: 'userSpaceOnUse' });
    const map = node('feImage', { result: 'map', x: 0, y: 0, preserveAspectRatio: 'none' });
    const blur = node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 1.5, result: 'soft' });
    const distort = node('feDisplacementMap', { in: 'soft', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G' });
    filter.append(map, blur, distort); defs.append(filter);
    let baseScale = 0;
    // data-strength (1 par défaut) règle la force de la déformation.
    function updateStrength() { distort.setAttribute('scale', baseScale * Number(el.dataset.strength || 1)); }
    new ResizeObserver(() => {
        const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
        if (!w || !h) return;
        // Rayon CSS du coin, 36 par défaut, borné entre 1 et la moitié du plus petit côté.
        const radius = Math.max(1, Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 36, w/2, h/2));
        const data = makeMap(w, h, radius);
        map.setAttribute('href', data.url); map.setAttribute('width', w); map.setAttribute('height', h);
        baseScale = data.scale; updateStrength();
        // Seuls certains navigateurs acceptent un filtre SVG dans backdrop-filter.
        if (CSS.supports('backdrop-filter', `url(#${id})`)) el.style.backdropFilter = `url(#${id})`;
    }).observe(el);
    new MutationObserver(updateStrength).observe(el, { attributes: true, attributeFilter: ['data-strength'] });
});
