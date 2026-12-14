import { sunlight } from './solar.js?v=20261213c';
import { zones } from './zones.js?v=20261213c';

// A time zone alone cannot distinguish Seattle and Los Angeles.
let locationHint;
function coordinates(date) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (locationHint) {
        const { lat, lon, timezone } = locationHint;
        // A distant VPN exit is a worse estimate than the device's zone.
        if (!timezone || timezone === zone || sameClock(date, zone, timezone)) return [lat, lon];
    }
    return zones[zone] || [0, -date.getTimezoneOffset() / 4];
}

function sameClock(date, a, b) {
    try {
        const time = timeZone => new Intl.DateTimeFormat('en', { timeZone, timeStyle: 'short' }).format(date);
        return time(a) === time(b);
    } catch {
        return false;
    }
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
    // A cool wash around the whole moon, then earthshine on the unlit side.
    glow(x, y, radius * 5.4, '#80baff', moon * .24);
    glow(x, y, radius * 2.6, '#c3e2ff', moon * .23);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.rotate(-.58);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, tau);
    const shade = ctx.createRadialGradient(0, 0, .24, 0, 0, 1);
    shade.addColorStop(0, '#243c71');
    shade.addColorStop(1, '#34538a50');
    ctx.globalAlpha = moon * .77;
    ctx.fillStyle = shade;
    ctx.fill();

    // The inner edge is a projected half ellipse. The two curves meet
    // tangentially at the tips, even when the crescent is phone-sized.
    const face = ctx.createLinearGradient(-.9, .3, 0, -.3);
    face.addColorStop(0, '#fffbe1');
    face.addColorStop(.55, '#ffedba');
    face.addColorStop(1, '#e6ca9a');
    ctx.beginPath();
    ctx.arc(0, 0, 1, .5 * Math.PI, 1.5 * Math.PI);
    ctx.ellipse(0, 0, .32, 1, 0, -.5 * Math.PI, .5 * Math.PI, true);
    ctx.globalAlpha = moon;
    ctx.fillStyle = face;
    ctx.shadowColor = '#fff1bcaa';
    ctx.shadowBlur = radius * scale * .35;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.clip();

    // Short overlapping marks break up the flat colour of the crescent.
    for (let i = 0; i < 170; i++) {
        const u = -.98 + rand() * .95, v = rand() * 2 - 1;
        ctx.fillStyle = i % 3 ? '#fffef0' : '#bd9375';
        ctx.globalAlpha = moon * (.04 + .12 * rand());
        ctx.beginPath();
        ctx.ellipse(u, v, .025 + .14 * rand(), .01 + .045 * rand(), .5 + .24 * v, 0, tau);
        ctx.fill();
    }
    ctx.restore();
}

function update() {
    const now = new Date();
    light = sunlight(now, ...coordinates(now));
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

// Use the same responsive assets as CSS, including the mobile crop.
export function backgroundUrl(element, pseudo = null) {
    return /url\(["']?(.+?)["']?\)/.exec(getComputedStyle(element, pseudo).backgroundImage)?.[1];
}

async function startClock() {
    // The location request starts in the head. Give it a short window to
    // settle before painting. A late answer is used on the next clock tick.
    const hint = fetch('/api/sky')
        .then(response => response.ok ? response.json() : null)
        .then(value => {
            if (Number.isFinite(value?.lat) && Number.isFinite(value?.lon)) locationHint = value;
        })
        .catch(() => { /* Use the browser's time zone. */ });
    await Promise.race([hint, new Promise(resolve => setTimeout(resolve, 400))]);
    update();
    new ResizeObserver(paintSky).observe(home);
    setInterval(() => { if (!document.hidden) update(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
    window.addEventListener('pageshow', event => { if (event.persisted) update(); });
}

export const lightReady = startClock();

export const paintingReady = lightReady.then(async () => {
    const urls = [backgroundUrl(home.querySelector('.clouds'))];
    if (light.night < 1) urls.push(backgroundUrl(document.body));
    if (light.night > 0) urls.push(backgroundUrl(home, '::before'));
    const paintings = urls.filter(Boolean).map(url => {
        const image = new Image();
        image.src = url;
        return image.decode();
    });
    await Promise.allSettled([document.fonts.ready, ...paintings]);
});
