import { highlights } from './highlights.js';
import { decodeMatch } from './state.js';
import { orderMatch } from './orders.js';
import { clock } from '../timeline.js';
import { Scene } from './scene.js';
import { colorOf } from './art.js';
import { icon } from './icons.js';
import { loadArt } from './atlas.js';
import { Sound, soundEvents } from './sound.js';
import { preferences } from './preferences.js';
const sound = new Sound();
const artReady = loadArt().catch(() => null);

const el = (id) => document.getElementById(id);
const world = el('world'),
    mini = el('mini'),
    seek = el('seek'),
    pov = el('vision'),
    speed = el('speed');
const metrics = [
    'Comida',
    'Madera',
    'Oro',
    'Piedra',
    'Población',
    'Población civil',
    'Población militar',
    'Edad',
    'Puntuación',
    'Edificios destruidos',
    'Eliminaciones registradas',
    'Pérdidas en combate'
];
const orderMetrics = ['Órdenes en los últimos 60 s', 'Órdenes acumuladas'];
const profileId = 20717762;
const icons = ['food', 'wood', 'gold', 'stone', 'pop', 'civil', 'army', 'flag', 'score'];
const shades = [
    '#ff8b79',
    '#e4b07e',
    '#ffda67',
    '#cedfe3',
    '#c8dce2',
    '#81dbcd',
    '#ff9386',
    '#faf2d0',
    '#f3d880'
];
const ages = ['Alta Edad Media', 'Feudal', 'Castillos', 'Imperial'];
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
let game,
    scene,
    ms,
    playing = false,
    reverse = false,
    last = 0,
    dirty = false,
    request = 0,
    noticeTimer;
let statNodes = [],
    tick = -1,
    graph = null,
    drag = null,
    mode = '',
    camera = false;
let clips = [],
    clipIndex = -1;
const keys = new Set();
for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML = icon(node.dataset.icon);
for (const n of [0.5, 1, 1.7, 2, 4, 8, 16, 32]) speed.add(new Option(String(n).replace('.', ',') + '×', n));
speed.value = '1.7';
preferences(
    artReady,
    sound,
    () => {
        keys.clear();
        play(false);
    },
    () => {
        dirty = true;
    }
);
if (location.search.includes('desktop=1')) el('home').href = '../?desktop=1';

function node(tag, text, parent) {
    const n = document.createElement(tag);
    n.textContent = text;
    parent.append(n);
    return n;
}
function notify(text, persist = false) {
    clearTimeout(noticeTimer);
    el('notice').hidden = false;
    el('notice').textContent = text;
    if (!persist) noticeTimer = setTimeout(() => (el('notice').hidden = true), 3400);
}
function play(on) {
    playing = !!on;
    if (on) el('notice').hidden = true;
    sound.setPlaying(playing && !reverse && !document.hidden);
    if (on && !reverse && ms >= game.end) ms = game.start;
    if (on && reverse && ms <= game.start) ms = game.end;
    last = performance.now();
    el('play').innerHTML = '<i>' + icon(on ? 'pause' : 'play') + '</i>';
    el('play').setAttribute('aria-label', on ? 'Pausar' : 'Reproducir');
    dirty = true;
}
function leaveHighlights() {
    clipIndex = -1;
    el('clip').hidden = true;
}
function startClip(index) {
    const clip = clips[index];
    if (!clip) {
        leaveHighlights();
        play(false);
        notify('Fin del resumen · Pulsa Espacio para continuar la partida.');
        return;
    }
    sound.reset();
    clipIndex = index;
    ms = clip.from;
    const m = clip.moment;
    scene.pov = 0;
    pov.value = '0';
    focus(m.player || m);
    const caption = game.orders ? 'J' + m.player.id + ' · Orden de ' + ages[m.age] : m.count + ' eliminaciones';
    el('clip').textContent = 'Resumen ' + (index + 1) + '/' + clips.length + ' · ' + caption + '   ×';
    el('clip').hidden = false;
    el('notice').hidden = true;
    play(true);
}
el('clip').onclick = leaveHighlights;
el('highlights').onclick = () => {
    reverse = false;
    el('reverse').setAttribute('aria-pressed', 'false');
    panel('');
    startClip(0);
};
function jump(t) {
    sound.reset();
    leaveHighlights();
    if (!game) return;
    ms = clamp(t, game.start, game.end);
    last = performance.now();
    dirty = true;
}
function focus(o) {
    camera = false;
    if (game.orders) pov.value = '0';
    if (scene.pov && !game.orders) {
        scene.pov = o.id || 0;
        pov.value = String(scene.pov);
    }
    scene.selected = null;
    scene.focus(o);
    dirty = true;
}
function visit(m) {
    if (!m) return;
    play(false);
    jump(m.ms);
    focus(m.player || m);
}
function renderPlayers() {
    const score = el('score');
    score.replaceChildren();
    score.classList.toggle('raw-orders', !!game.orders);
    score.classList.toggle('many', game.players.length > 2);
    statNodes = game.players.map((p, i) => {
        const btn = node('button', '', score);
        btn.className = 'player';
        btn.style.setProperty('--side', colorOf(p));
        btn.title = 'Ir a la base de ' + p.name;
        btn.onclick = () => focus(p);
        node('strong', p.name, btn);
        const age = node('span', '', btn);
        age.className = 'age';
        const bar = node('div', '', btn);
        bar.className = 'bar';
        const nums = [];
        for (const j of game.orders ? [0, 1] : [0, 1, 2, 3, 4, 5, 6, 8]) {
            const value = node('span', '', bar);
            if (!game.orders) {
                const symbol = node('i', '', value);
                symbol.innerHTML = icon(icons[j]);
                symbol.style.color = shades[j];
                value.title = metrics[j];
                value.setAttribute('aria-label', metrics[j]);
            }
            nums.push([j, node('span', '', value)]);
        }
        return (stats) => {
            const v = stats[i];
            age.textContent = game.orders ? 'Órdenes' : (ages[v[7]] || '—') + '  ·  ' + v[10] + ' / ' + v[11];
            if (!game.orders) age.title = 'Eliminaciones y pérdidas registradas entre jugadores';
            for (const [j, out] of nums) {
                out.textContent = game.orders ? v[j] + (j ? ' en total' : ' en 60 s') : (v[j] ?? '—');
            }
        };
    });
}

function setupTimeline() {
    seek.min = game.start;
    seek.max = game.end;
    el('duration').textContent = clock(game.end);
    el('marks').replaceChildren();
    el('moments').replaceChildren();
    for (const m of game.moments) {
        const marker = node('b', '', el('marks'));
        marker.style.left = (100 * (m.ms - game.start)) / (game.end - game.start) + '%';
        if (m.player) marker.style.setProperty('--side', colorOf(m.player));
        else marker.className = 'fight';
        const btn = node('button', '', el('moments'));
        node('time', clock(m.ms), btn);
        const text = m.player
            ? m.player.name + ' · ' + (game.orders ? 'Orden de ' : '') + ages[m.age]
            : 'Combate · ' + m.count + (m.count === 1 ? ' eliminación' : ' eliminaciones');
        const caption = node('span', text, btn);
        if (m.player) caption.style.color = colorOf(m.player);
        btn.title = text;
        btn.onclick = () => visit(m);
    }
    clips = highlights(game);
    el('highlights').hidden = !clips.length;
    el('highlights').textContent = game.orders ? 'Ver órdenes de avance de edad' : 'Ver resumen de combates';
    if (!game.moments.length) node('p', 'Sin hitos reconocidos en esta grabación.', el('moments'));
    pov.replaceChildren(new Option(game.orders ? 'Cámara libre' : 'Visión completa', '0'));
    if (game.visibility) for (const p of game.players) pov.add(new Option('Visión · ' + p.name, p.id));
    if (game.camera) pov.add(new Option('Cámara grabada', 'camera'));
    pov.disabled = pov.options.length === 1;
    const metric = el('metric');
    metric.replaceChildren();
    (game.orders ? orderMetrics : metrics).forEach((v, i) => {
        if (i !== 7) metric.add(new Option(v, i));
    });
    metric.value = game.orders ? '0' : '4';
    el('rows').replaceChildren();
    mode = '';
    panel('');
}

function panel(which) {
    mode = which;
    el('panel').hidden = !mode;
    el('panelTitle').textContent = mode === 'events' ? 'Momentos de la partida' : 'Estadísticas';
    el('moments').hidden = mode !== 'events';
    el('highlights').hidden = mode !== 'events' || !clips.length;
    el('stats').hidden = mode !== 'numbers';
    for (const id of ['events', 'numbers']) el(id).setAttribute('aria-pressed', mode === id);
    tick = -1;
    graph = null;
    dirty = true;
}
function plot(stats) {
    const c = el('plot'),
        g = c.getContext('2d'),
        metric = Number(el('metric').value);
    const { width: w, height: h } = c;
    if (!graph) {
        const chart = document.createElement('canvas');
        chart.width = w;
        chart.height = h;
        const ctx = chart.getContext('2d');
        let max = 1;
        for (const f of game.frames) for (const v of f[1]) max = Math.max(max, v[metric] ?? 0);
        ctx.fillStyle = '#92a6ae';
        ctx.font = '20px system-ui';
        ctx.fillText(String(max), 3, 22);
        ctx.fillText('0', 3, h - 6);
        for (let y = 8; y < h; y += (h - 16) / 4) {
            ctx.fillStyle = '#ffffff22';
            ctx.fillRect(0, y, w, 1);
        }
        game.players.forEach((p, j) => {
            ctx.strokeStyle = colorOf(p);
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (const f of game.frames) {
                const n = f[1][j][metric];
                if (n == null) continue;
                ctx.lineTo(((f[0] - game.start) * w) / (game.end - game.start), h - 8 - (n * (h - 35)) / max);
            }
            ctx.stroke();
        });
        graph = chart;
    }
    g.clearRect(0, 0, w, h);
    g.drawImage(graph, 0, 0);
    g.fillStyle = '#fff9d8';
    g.fillRect(clamp(((ms - game.start) * w) / (game.end - game.start), 0, w - 2), 0, 2, h);
    el('rows').replaceChildren();
    game.players.forEach((p, i) => {
        const row = node('div', '', el('rows'));
        node('span', p.name, row).style.color = colorOf(p);
        node('strong', stats[i][metric] ?? '—', row);
    });
}

function render() {
    const state = game.at(ms);
    if (camera) {
        const pos = state.camera;
        scene.center = pos
            ? { x: clamp(pos.x, 0, 1) * game.size, y: clamp(pos.y, 0, 1) * game.size }
            : game.players[0];
    }
    const detail = scene.draw(state, ms);
    sound.update(ms, scene, state);
    el('selection').hidden = !detail;
    el('selection').textContent = detail;
    if (tick !== state.tick) {
        tick = state.tick;
        statNodes.forEach((fn) => fn(state.stats));
        if (mode === 'numbers') plot(state.stats);
    }
    if (mode === 'events') {
        const active = game.moments.findLastIndex((m) => m.ms <= ms);
        const list = el('moments');
        const target = list.children[active];
        if (!target?.classList.contains('current')) {
            list.querySelector('.current')?.classList.remove('current');
            target?.classList.add('current');
        }
    }
    el('time').textContent = clock(ms);
    seek.value = ms;
    seek.setAttribute('aria-valuetext', clock(ms));
    seek.style.setProperty('--progress', (100 * (ms - game.start)) / (game.end - game.start) + '%');
}
function animate(now) {
    const dt = Math.max(0, now - last);
    last = now;
    if (playing) {
        ms = clamp(ms + dt * Number(speed.value) * (reverse ? -1 : 1), game.start, game.end);
        if (clipIndex >= 0 && ms >= clips[clipIndex].until) {
            ms = clips[clipIndex].until;
            startClip(clipIndex + 1);
        } else if ((reverse && ms <= game.start) || (!reverse && ms >= game.end)) play(false);
        dirty = true;
    }
    if (scene && keys.size)
        pan(
            (keys.has('a') - keys.has('d')) * Math.min(50, dt) * 0.6,
            (keys.has('w') - keys.has('s')) * Math.min(50, dt) * 0.6
        );
    if (scene && dirty) {
        render();
        dirty = false;
    }
    requestAnimationFrame(animate);
}

async function load(getMatch, example = false) {
    leaveHighlights();
    const attempt = ++request;
    play(false);
    notify('Preparando la partida…', true);
    try {
        const [data, art] = await Promise.all([getMatch(), artReady]);
        if (attempt !== request) return;
        const next = new Scene(world, mini, data, art);
        sound.events = soundEvents(data);
        game = data;
        scene = next;
        ms = game.start;
        reverse = camera = false;
        keys.clear();
        el('reverse').setAttribute('aria-pressed', 'false');
        el('mapName').textContent = game.map;
        el('size').textContent = game.size + ' × ' + game.size;
        el('title').textContent = game.title;
        el('title').title = game.title;
        el('mode').textContent = game.orders
            ? 'Solo órdenes'
            : example
              ? 'Demo · Estados reales'
              : 'Estados de partida';
        el('mode').classList.toggle('raw', !!game.orders);
        el('closeups').hidden = !example;
        el('provenance').textContent = game.orders
            ? 'Archivo de órdenes. Terreno y recursos iniciales, solicitudes de construcción y destinos. Los cuadrados son órdenes, no edificios confirmados. No hay posiciones ni economía medidas tras el inicio.'
            : (example
                  ? 'Final de King of the Desert IV, partida 1. Datos SAGE de van Wingerden, Theune y Gatti. Primera muestra en 0:04. '
                  : '') +
              'Las estadísticas muestran la última muestra disponible. Se interpolan movimientos cortos. La visión filtra solo el mapa. Junto a la edad aparecen las eliminaciones y pérdidas registradas entre jugadores. Los rombos marcan combates y las líneas señalan cambios de edad.';
        renderPlayers();
        setupTimeline();
        el('notice').hidden = true;
        if (!art) notify('No se pudieron cargar las ilustraciones. Se ha activado la vista esquemática.');
        else if (game.orders) notify('Mapa de órdenes · Sin estados de unidades ni economía.');
        else if (example) notify('Final de ejemplo · Pulsa Espacio para reproducir.');
        dirty = true;
    } catch (e) {
        if (attempt === request) notify('No se pudo abrir la partida. ' + e.message, !game);
    }
}
async function download(url, headers = {}) {
    const res = await fetch(url, { headers });
    if (!res.ok) throw Error('Archivo no disponible. Vuelve a seleccionarlo desde la biblioteca.');
    return res.blob();
}
function example() {
    return load(async () => {
        const embedded = el('packaged-demo');
        const file = embedded
            ? new Blob([Uint8Array.from(atob(embedded.textContent), (c) => c.charCodeAt(0))])
            : await download('kotd4.cav2');
        return decodeMatch(file);
    }, true);
}
if (location.protocol === 'file:') {
    el('home').href = '#';
    el('home').setAttribute('aria-label', 'Abrir la final de ejemplo');
    el('home').onclick = (e) => {
        e.preventDefault();
        example();
    };
}
for (const select of document.querySelectorAll('select')) select.addEventListener('change', () => select.blur());
el('open').onclick = () => el('file').click();
el('file').onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) load(() => (/\.aoe2record$/i.test(f.name) ? orderMatch(f, f.name, profileId) : decodeMatch(f)));
};
el('guide').onclose = () => keys.clear();
el('help').onclick = () => {
    play(false);
    el('guide').showModal();
};
el('done').onclick = () => el('guide').close();
el('demo').onclick = () => {
    el('guide').close();
    example();
};
// Camera bookmarks in the bundled final. Use the regular replay clock and
// follow logic, so a pause, a seek or a camera drag works immediately.
for (const [button, time, unit] of [
    ['watchScout', 99726, 1861],
    ['watchWorkers', 405368, 1857],
    ['watchArchers', 1551928, 3196]
]) {
    el(button).onclick = () => {
        el('guide').close();
        panel('');
        jump(time);
        reverse = false;
        el('reverse').setAttribute('aria-pressed', 'false');
        speed.value = '1';
        scene.pov = 0;
        pov.value = '0';
        scene.selected = unit;
        scene.follow = true;
        scene.scale = Math.min(87, scene.h * 0.17, scene.w * 0.16);
        play(true);
    };
}
el('full').onclick = async () => {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch {
        notify('Pantalla completa no disponible.');
    }
};
el('play').onclick = () => {
    if (game) play(!playing);
};
el('reverse').onclick = () => {
    if (!game) return;
    leaveHighlights();
    reverse = !reverse;
    el('reverse').setAttribute('aria-pressed', reverse);
    play(true);
};
el('first').onclick = () => {
    if (game) {
        play(false);
        jump(game.start);
    }
};
el('back').onclick = () => jump(ms - 10000);
el('forward').onclick = () => jump(ms + 10000);
el('next').onclick = () => {
    if (!game) return;
    const next = game.moments.find((m) => m.ms > ms);
    if (next) visit(next);
    else {
        play(false);
        jump(game.end);
    }
};
seek.oninput = () => jump(Number(seek.value));
pov.onchange = () => {
    if (!game) return;
    camera = pov.value === 'camera';
    scene.pov = Number(pov.value) || 0;
    scene.selected = null;
    scene.follow = false;
    if (scene.pov) scene.focus(game.players.find((p) => p.id === scene.pov));
    dirty = true;
};
for (const id of ['events', 'numbers'])
    el(id).onclick = () => {
        if (game) panel(id === mode ? '' : id);
    };
el('close').onclick = () => panel('');
el('metric').onchange = () => {
    graph = null;
    tick = -1;
    dirty = true;
};
el('plot').onclick = (e) => {
    const b = e.target.getBoundingClientRect();
    jump(game.start + ((game.end - game.start) * (e.clientX - b.left)) / b.width);
};
el('overview').onclick = () => {
    if (scene) focusAll();
};
function focusAll() {
    focus({ x: game.size / 2, y: game.size / 2 });
    scene.scale = scene.minimum;
}
function pan(dx, dy) {
    if (camera) {
        camera = false;
        pov.value = '0';
    }
    scene.follow = false;
    scene.pan(dx, dy);
    dirty = true;
}
for (const [id, n] of [
    ['zoomIn', 1.25],
    ['zoomOut', 0.8]
])
    el(id).onclick = () => {
        scene?.zoom(n);
        dirty = true;
    };
world.onwheel = (e) => {
    e.preventDefault();
    scene?.zoom(Math.exp(clamp(-e.deltaY * 0.0017, -0.5, 0.5)), e.offsetX, e.offsetY);
    dirty = true;
};
world.onpointerdown = (e) => {
    if (!scene) return;
    world.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, d: 0 };
};
world.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
    drag.d += Math.abs(dx) + Math.abs(dy);
    if (drag.d > 3) pan(dx, dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
};
world.onpointerup = (e) => {
    if (drag && drag.d <= 3) {
        if (dirty) render();
        scene.pick(e.offsetX, e.offsetY);
        if (scene.selected != null) sound.trigger('select');
        dirty = true;
    }
    drag = null;
};
world.ondblclick = (e) => {
    if (!scene || game.orders) return;
    scene.pick(e.offsetX, e.offsetY, true);
    dirty = true;
};
world.onpointercancel = () => {
    drag = null;
};
mini.onpointerdown = (e) => {
    if (!scene) return;
    mini.setPointerCapture(e.pointerId);
    pan(0, 0);
    scene.mapClick(e.offsetX / mini.clientWidth, e.offsetY / mini.clientHeight);
};
mini.onpointermove = (e) => {
    if (mini.hasPointerCapture(e.pointerId)) mini.onpointerdown(e);
};
window.onresize = () => {
    scene?.resize();
    dirty = true;
};
window.addEventListener('keydown', (e) => {
    if (
        !game ||
        el('guide').open ||
        el('preferences').open ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target.matches('select')
    )
        return;
    if (e.target.matches('input') && ![' ', 'r', 'R', 'm', 'M', 'ArrowLeft', 'ArrowRight'].includes(e.key))
        return;
    const k = e.key.toLowerCase();
    if (k === 'escape' && clipIndex >= 0) leaveHighlights();
    else if (['w', 'a', 's', 'd'].includes(k)) keys.add(k);
    else if (k === 'arrowleft' || k === 'arrowright') jump(ms + (k === 'arrowleft' ? -10000 : 10000));
    else if (k === ' ' && !e.repeat) play(!playing);
    else if (k === 'r' && !e.repeat) el('reverse').click();
    else if (k === 'm') focusAll();
    else return;
    e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
    sound.setPlaying(playing && !reverse && !document.hidden);
    last = performance.now();
});
requestAnimationFrame(animate);
const params = new URLSearchParams(location.search);
const steam = params.get('steam');
if (steam && /^[0-9a-f-]{36}$/i.test(steam) && location.hostname === '127.0.0.1') {
    load(async () =>
        orderMatch(
            await download('/api/desktop/recordings/' + steam, { 'X-CaptureAge-Desktop': '1' }),
            'Grabación de Steam',
            profileId
        )
    );
} else example();
