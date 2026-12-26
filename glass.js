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
function surface(t) {
    return Math.pow(1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4), 0.25);
}

// 2. Déviation du rayon selon Snell-Descartes (air -> verre).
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
    const bezel = Math.min(26, radius);
    const samples = Array.from({length: 256}, (_, i) => displacement(i / 255, bezel, 40));
    const max = Math.max(...samples, 1);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            // Distance signée au rectangle arrondi et normale locale.
            const px = x + .5 - width / 2, py = y + .5 - height / 2;
            const qx = Math.abs(px) - (width / 2 - radius);
            const qy = Math.abs(py) - (height / 2 - radius);
            const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
            const len = Math.hypot(ox, oy);
            const d = len + Math.min(Math.max(qx, qy), 0) - radius;
            let nx = 0, ny = 0;
            if (len > 0) { nx = ox / len * Math.sign(px); ny = oy / len * Math.sign(py); }
            else if (qx > qy) nx = Math.sign(px);
            else ny = Math.sign(py);
            const amount = d <= 0 && d > -bezel ? samples[Math.round(-d / bezel * 255)] / max : 0;
            const i = (y * width + x) * 4;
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
    function updateStrength() { distort.setAttribute('scale', baseScale * Number(el.dataset.strength || 1)); }
    new ResizeObserver(() => {
        const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
        if (!w || !h) return;
        const radius = Math.max(1, Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 36, w/2, h/2));
        const data = makeMap(w, h, radius);
        map.setAttribute('href', data.url); map.setAttribute('width', w); map.setAttribute('height', h);
        baseScale = data.scale; updateStrength();
        // Seuls certains navigateurs acceptent un filtre SVG dans backdrop-filter.
        if (CSS.supports('backdrop-filter', `url(#${id})`)) el.style.backdropFilter = `url(#${id})`;
    }).observe(el);
    new MutationObserver(updateStrength).observe(el, { attributes: true, attributeFilter: ['data-strength'] });
});
