// The same local clock drives the painting, the WebGL lights and the page colours.
// Each stop is [local hour, night paint, warmth, sun, moon]. Midnight wraps.
const stops = [
    [0,     1,   0,  0, 1],
    [4.75,  1,   0,  0, 1],
    [5.75, .86, .4,  0, 0],
    [6.75, .35,  1,  1, 0],
    [9,     0, .15,  1, 0],
    [12,    0,   0,  1, 0],
    [16,    0, .25,  1, 0],
    [18.5, .32,  1,  1, 0],
    [19.5, .83, .6,  0, 0],
    [21,    1,   0,  0, 1],
    [24,    1,   0,  0, 1],
];

function sample(date) {
    const hour = date.getHours() + date.getMinutes() / 60;
    const i = stops.findIndex(([h]) => h > hour);
    const a = stops[i - 1], b = stops[i];
    const t = (hour - a[0]) / (b[0] - a[0]);
    const [, night, warm, sun, moon] = a.map((v, k) => v + (b[k] - v) * t * t * (3 - 2 * t));
    const phase = sun ? (hour - 5.75) / 13.75 : ((hour + 4.5) % 24) / 10.25;
    return { night, warm, sun, moon, phase, evening: hour > 12 };
}

export let light;
const home = document.querySelector('.home');
const canvas = home.querySelector('.sky');
const ctx = canvas.getContext('2d');
const theme = document.querySelector('meta[name="theme-color"]');
const tau = Math.PI * 2;

// Reuse the same marks as the light moves, including after resizes.
function paintSky() {
    if (!ctx) return;
    const { night, warm, sun, moon, phase, evening } = light;
    const w = home.clientWidth, h = home.clientHeight;
    const scale = Math.min(devicePixelRatio, 2, 2560 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.scale(scale, scale);
    let seed = 218;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const unit = Math.min(w / 940, h / 690);
    const mobile = w <= 510 || (w <= 700 && w <= h);
    const high = Math.sin(phase * Math.PI);
    const pathX = w <= h ? .405 + .105 * phase : w < 1000 ? .53 + .045 * phase : .43 + .14 * phase;
    const x = w * (mobile ? .79 + phase * .06 : pathX);
    const y = mobile ? Math.max(86, h * (.24 - .115 * high)) : h * (.665 - .51 * high);
    const radius = Math.max(17, 38 * unit) * (1.22 - .22 * high);

    function glow(x, y, size, color, alpha) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, size);
        g.addColorStop(0, color);
        g.addColorStop(1, color + '00');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }

    // The horizon glows through the brushwork before sunrise and after sunset.
    if (warm) {
        const wash = ctx.createLinearGradient(0, 0, 0, h);
        wash.addColorStop(0, evening ? '#9b5883' : '#bc91c8');
        wash.addColorStop(.45, evening ? '#ff8875' : '#ffb7b1');
        wash.addColorStop(.73, '#ffd278');
        wash.addColorStop(.84, '#ff8c4600');
        ctx.globalAlpha = .69 * warm;
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, w, h);
    }
    if (night > .45) {
        const stars = (night - .45) / .55;
        for (let i = 0; i < w * h / 4300; i++) {
            const sx = rand() * w, sy = rand() * h * .73;
            const r = (.55 + 2.6 * rand() ** 7) * Math.max(.7, unit);
            const a = stars * (.35 + rand() * .65) * (1 - sy / h) * (sx < .4 * w && sy > .16 * h ? .45 : 1);
            if (r > 1.65) glow(sx, sy, r * 6, '#ffe697', a * .6);
            ctx.globalAlpha = a;
            ctx.fillStyle = i % 3 ? '#fff6cf' : '#bfe9ff';
            ctx.beginPath();
            ctx.ellipse(sx, sy, r, r * .8, rand() * tau, 0, tau);
            ctx.fill();
        }
    }
    // Sunlight dissolves into the existing sky. Keep the brush marks stable
    // as the clock moves the warm patch along its arc.
    seed = 183;
    if (sun) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(radius, radius);
        ctx.rotate(-.09);
        ctx.save();
        ctx.scale(1 + .52 * warm, 1);
        glow(0, 0, 6.8, '#ffad52', sun * warm * .47);
        glow(0, 0, 5.4, '#ffedb5', sun * .48);
        glow(0, 0, 3.2, '#fff1b9', sun * .66);
        ctx.restore();
        glow(0, 0, 1.85, '#fff5c8', sun * .85);
        glow(0, 0, 1.18, '#ffffed', sun);
        // Broken ribbons of light follow the wind across the sky.
        ctx.lineCap = 'round';
        for (let i = 0; i < 165; i++) {
            const u = (rand() + rand() - 1) * 3.2, v = (rand() + rand() - 1) * 2.9;
            const falloff = Math.exp(-.39 * (u * u + v * v));
            const len = (.15 + rand() * .67) * (1 + .75 * warm), width = .05 + rand() * .21;
            const bend = .12 * Math.sin(1.7 * v + .65 * u);
            ctx.strokeStyle = i % 5 ? '#ffffed' : '#ffda8b';
            ctx.globalAlpha = sun * (.035 + .23 * falloff) * (.4 + .6 * rand());
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(u - len, v);
            ctx.quadraticCurveTo(u, v + bend, u + len, v + bend * .7);
            ctx.stroke();
        }
        glow(0, 0, 1.1, '#fffff3', sun * .86);
        ctx.restore();
        return;
    }
    if (!moon) return;
    const gold = '#fff5bc';
    glow(x, y, radius * 5, gold, moon * .23);
    glow(x, y, radius * 2.1, gold, moon * .21);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.rotate(-.38);
    // Lay the halo down in uneven ribbons, then clip finer marks to the lit face.
    function arcs(count, inner, outer) {
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i++) {
            const r = inner + rand() * (outer - inner), a = rand() * tau;
            ctx.strokeStyle = i % 3 ? '#fffde1' : gold;
            ctx.lineWidth = .02 + rand() * .13;
            ctx.globalAlpha = moon * (.14 + rand() * .56) * Math.min(1, (2.4 - r) * .52);
            ctx.beginPath();
            ctx.ellipse((rand() - .5) * .26, (rand() - .5) * .17, r, r * 1.09, .4, a, a + .1 + rand() * .84);
            ctx.stroke();
        }
    }
    arcs(100, 1.08, 2.36);
    ctx.fillStyle = '#ffe397';
    ctx.globalAlpha = moon;
    ctx.beginPath();
    // Two intersecting circles leave the unlit side open to the blue sky.
    const a = Math.acos(.32);
    ctx.arc(0, 0, 1, a, tau - a);
    ctx.arc(.64, 0, 1, Math.PI + a, Math.PI - a, true);
    ctx.fill();
    ctx.clip();
    arcs(110, .03, 1.04);
    ctx.restore();
}

function update() {
    light = sample(new Date());
    const { night, warm } = light;
    const root = document.documentElement;
    root.style.setProperty('--night', night);
    root.style.setProperty('--warm', warm);
    root.toggleAttribute('data-night', night > 0);
    root.toggleAttribute('data-dark', night > .73);
    root.toggleAttribute('data-twilight', night > .22);
    const edge = [74, 132, 202].map((v, i) =>
        Math.round(v + ([16, 22, 62][i] - v) * night + [56, -22, -39][i] * warm));
    theme.content = 'rgb(' + edge.join(',') + ')';
    root.style.setProperty('--sky-edge', theme.content);
    paintSky();
    window.dispatchEvent(new Event('lightchange'));
}

update();
new ResizeObserver(paintSky).observe(home);
setInterval(() => { if (!document.hidden) update(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
window.addEventListener('pageshow', event => { if (event.persisted) update(); });
