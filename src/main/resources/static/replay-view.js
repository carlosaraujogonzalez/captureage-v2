import {gameView} from './game-view.js';
import {parseRecording, actions} from './recording.js';
import {ages, createTimeline, clock} from './timeline.js';
import {createMap, colors} from './replay-map.js';

const byId = id => document.getElementById(id);
const modal = byId('replayModal');
const log = byId('eventLog');
const seek = byId('replaySeek');
const toggle = byId('btnTogglePlay');
const canvas = byId('replayCanvas');
const localFile = byId('localFile');
const showStart = byId('showStart');
const showCamera = byId('showCamera');
const buildings = {
    12:'Cuartel', 49:'Taller de maquinaria', 50:'Granja', 68:'Molino', 70:'Casa',
    72:'Empalizada', 79:'Torre', 82:'Castillo', 84:'Mercado', 87:'Galería de tiro',
    101:'Establo', 103:'Herrería', 104:'Monasterio', 109:'Centro urbano', 117:'Muralla',
    209:'Universidad', 562:'Campamento maderero', 584:'Campamento minero',
    598:'Puesto avanzado', 621:'Centro urbano'
};
const units = {
    4:'Arquero', 5:'Artillero manual', 7:'Guerrillero', 36:'Cañón de asedio',
    38:'Caballero', 46:'Jenízaro', 74:'Milicia', 83:'Aldeano', 93:'Lancero',
    125:'Monje', 280:'Mangana', 331:'Lanzapiedras', 440:'Petardo', 448:'Explorador'
};
const techs = {
    14:'Collera', 22:'Telar', 55:'Minería aurífera', 67:'Forja', 93:'Balística',
    199:'Emplumado', 202:'Hacha de doble filo', 203:'Sierra de arco', 213:'Carretilla',
    222:'Hombre de armas', 249:'Carro de mano', 278:'Minería de piedra'
};
const market = ['Comida','Madera','Piedra'];
const labels = {101:techs, 102:buildings, 105:buildings, 122:market, 123:market, 129:units};
let session, request, profileId, animation, lastTick;

function timeButton(event) {
    const button = document.createElement('button');
    button.dataset.ms = event.ms;
    button.title = 'Ir a ' + clock(event.ms) + ' · J' + event.player;
    button.textContent = clock(event.ms);
    return button;
}

function renderComparison({tracks, gaps}, own) {
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const text of ['Jugador', ...ages.values()]) {
        const th = document.createElement('th');
        th.textContent = text;
        head.append(th);
    }
    const body = table.createTBody();
    const activity = byId('activity');
    activity.replaceChildren();
    const markers = [];
    const counters = tracks.map(({player, advances}) => {
        const row = body.insertRow();
        const label = 'J' + player + (player === own ? ' · Tú' : '');
        const name = row.insertCell();
        name.textContent = label;
        name.style.color = colors[player];
        for (const id of ages.keys()) {
            const cell = row.insertCell();
            const orders = advances.filter(e => e.id === id);
            if (!orders.length) cell.textContent = '—';
            for (const event of orders) {
                const button = timeButton(event);
                button.title += ' · Orden de avance a ' + ages.get(id);
                cell.append(button);
                markers.push(button);
            }
        }
        const item = document.createElement('div'), counter = document.createElement('b');
        item.style.color = colors[player];
        item.append(label,counter);
        activity.append(item);
        return counter;
    });
    if (gaps.size) {
        const row = body.insertRow();
        row.insertCell().textContent = 'Tu diferencia';
        for (const id of ages.keys()) {
            const cell = row.insertCell();
            const gap = gaps.get(id);
            if (gap == null) {
                cell.textContent = '—';
                continue;
            }
            const abs = Math.abs(gap);
            const delta = abs < 1000 && abs > 0 ? '<1 s' : clock(abs);
            cell.textContent = gap === 0 ? 'Igual' : delta + (gap > 0 ? ' después' : ' antes');
            cell.title = 'Primera orden de ' + ages.get(id) + ' · diferencia absoluta de ' + abs + ' ms';
        }
    }
    byId('ageTable').replaceChildren(table);
    byId('comparison').hidden = false;
    return ({ms, activity}) => {
        markers.forEach(button => button.classList.toggle('past', Number(button.dataset.ms) <= ms));
        counters.forEach((counter,i) => {
            if (counter.textContent !== String(activity[i])) counter.textContent = activity[i];
        });
    };
}

function renderLog(events) {
    log.replaceChildren();
    if (!events.length) log.textContent = 'Esperando la primera orden…';
    for (const e of events) {
        const button = timeButton(e);
        const stamp = document.createElement('time');
        stamp.textContent = clock(e.ms);
        const player = document.createElement('strong');
        player.style.color = colors[e.player];
        player.textContent = 'J' + e.player;
        const name = (e.type === 101 && ages.get(e.id)) || labels[e.type]?.[e.id];
        const detail = e.id == null ? '' : ' · ' + (name || '#'+e.id);
        button.replaceChildren(stamp,player,actions.get(e.type)+detail);
        log.append(button);
    }
    log.scrollTop = 0;
}

function render() {
    const frame = session.timeline.at(session.ms);
    if (!gameView.visible()) session.draw(frame, showStart.checked, showCamera.checked);
    session.update(frame);
    seek.value = frame.ms;
    seek.setAttribute('aria-valuetext', clock(frame.ms));
    byId('replayTime').textContent = clock(frame.ms);
    if (frame.count !== session.count) {
        renderLog(frame.log);
        session.count = frame.count;
    }
}

function pause() {
    cancelAnimationFrame(animation);
    animation = null;
    toggle.textContent = '▶ Play';
}

function tick(now) {
    const elapsed = Math.max(0, now-lastTick);
    lastTick = now;
    session.ms = Math.min(session.end, session.ms + elapsed*Number(byId('replaySpeed').value));
    render();
    if (session.ms >= session.end) pause();
    else animation = requestAnimationFrame(tick);
}

function play() {
    if (session.ms >= session.end) session.ms = 0;
    toggle.textContent = '⏸ Pausa';
    lastTick = performance.now();
    animation = requestAnimationFrame(tick);
}

export async function openReplay(profile, matchUuid, file) {
    gameView.reset();
    profileId = profile;
    pause();
    request?.abort();
    const {signal} = request = new AbortController();
    session = null;
    if (!modal.open) modal.showModal();
    byId('replayTitle').textContent = file ? file.name : 'Partida #' + matchUuid;
    byId('replayBadge').textContent = 'Buscando la grabación…';
    byId('comparison').hidden = true;
    log.textContent = '';
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    toggle.disabled = seek.disabled = showStart.disabled = showCamera.disabled = true;
    byId('replayTime').textContent = byId('replayDuration').textContent = '0:00';
    seek.value = 0;
    try {
        if (file && file.size > 64*1024*1024) throw Error('Archivo demasiado grande.');
        const source = file || await fetch('/api/matches/'+encodeURIComponent(matchUuid)+'/replay/download', {signal});
        if (!file && !source.ok) throw Error('Grabación no disponible. Reintenta o abre un archivo local.');
        const approximate = !file && source.headers.get('X-Replay-Source') === 'savegame-local';
        const bytes = await source.arrayBuffer();
        if (signal.aborted) return;
        const recording = await parseRecording(bytes, profile);
        if (signal.aborted) return;
        if (approximate) byId('replayTitle').textContent = 'Coincidencia local aproximada · Confirma la partida';
        const timeline = createTimeline(recording);
        session = {
            timeline, ms:0, end:recording.durationMs,
            draw:createMap(canvas,recording),
            update:renderComparison(timeline, recording.own)
        };
        toggle.disabled = seek.disabled = false;
        showStart.disabled = !recording.initial.length;
        showCamera.disabled = !recording.camera.length;
        const {events, actionRecords, perspective, build} = recording;
        byId('replayBadge').textContent = events.length+' de '+actionRecords+' registros interpretados' +
            (perspective >= 1 && perspective <= 8 ? ' · Cámara J'+perspective : '') +
            ' · Versión '+build + (showStart.disabled ? ' · Sin objetos iniciales' : '');
        gameView.bind({
            file, matchUuid, approximate, bytes, signal, pause, render, end:session.end,
            adjust(ms) {
                session.ms = ms;
                lastTick = performance.now();
                render();
            }
        });
        seek.max = session.end;
        byId('replayDuration').textContent = clock(session.end);
        render();
        play();
    } catch (error) {
        if (signal.aborted) return;
        byId('replayBadge').textContent = 'No se pudo reproducir';
        log.textContent = error instanceof TypeError ? 'Comprueba la conexión o el formato del archivo.' : error.message;
    }
}

toggle.onclick = () => animation == null ? play() : pause();
for (const option of [showCamera,showStart]) option.onchange = render;
seek.onkeydown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    seek.value = session.ms + (event.key === 'ArrowRight' ? 5000 : -5000);
    seek.oninput();
};
seek.oninput = () => {
    if (gameView.seek(Number(seek.value))) {
        seek.value = session.ms;
        return;
    }
    session.ms = Number(seek.value);
    lastTick = performance.now();
    render();
};
modal.onclick = event => {
    const marker = event.target.closest('button[data-ms]');
    if (session && marker) {
        if (gameView.seek(Number(marker.dataset.ms))) return;
        pause();
        session.ms = Number(marker.dataset.ms);
        render();
    }
    if (event.target === modal) modal.close();
};
byId('openLocal').onclick = () => localFile.click();
localFile.onchange = () => {
    if (localFile.files[0]) openReplay(profileId, null, localFile.files[0]);
    localFile.value = '';
};
byId('btnCloseReplay').onclick = () => modal.close();
modal.onclose = () => {
    gameView.reset();
    pause();
    request?.abort();
    session = null;
};
