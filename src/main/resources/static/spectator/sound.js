import { indexAt } from './state.js';

const files = { combat: 'metal-clang.wav', age: 'bell-ding.wav', build: 'book-place.wav', select: 'cloth-2.wav' };
export const effects = { combat: 'Combate', age: 'Cambio de edad', build: 'Construcción', select: 'Selección' };
const gain = { combat: 0.55, age: 0.43, build: 0.5, select: 0.29 };
const rate = { combat: 0.74, age: 0.8, build: 0.69, select: 1 };

// Only actual transitions between sampled states. The first frame describes the opening.
export function soundEvents(game) {
    const events = game.moments.filter((m) => m.player).map((m) => ({ ms: m.ms, type: 'age' }));
    if (!game.orders) {
        for (const [ms, , , x, y] of game.fights) events.push({ ms, type: 'combat', x, y });
        const foundations = new Set();
        for (const [ms, , objects, removed] of game.frames) {
            for (const id of removed) foundations.delete(id);
            for (const obj of objects) {
                if (obj.kind === -80) foundations.add(obj.id);
                if (obj.kind === 80 && foundations.delete(obj.id))
                    events.push({ ms, type: 'build', x: obj.x, y: obj.y });
            }
        }
    }
    return events.sort((a, b) => a.ms - b.ms);
}

export function cuesBetween(events, from, to) {
    if (from == null || from >= to || to - from > 3000) return [];
    const a = indexAt(events, from, (e) => e.ms),
        b = indexAt(events, to, (e) => e.ms);
    return events.slice(a + 1, b + 1);
}

async function bytes(name) {
    const embedded = document.getElementById(name);
    if (embedded) return Uint8Array.from(atob(embedded.textContent), (c) => c.charCodeAt(0)).buffer;
    const res = await fetch(name);
    if (!res.ok) throw Error('Efecto no disponible');
    return res.arrayBuffer();
}

// A low, continuous outdoor ambience with brief birdsong, generated locally.
function landscape(ctx) {
    const hz = 24000,
        duration = 15;
    const buffer = ctx.createBuffer(1, hz * duration, hz);
    const data = buffer.getChannelData(0);
    let wind = 0;
    for (let i = 0; i < data.length; i++) {
        const t = i / hz;
        wind = 0.95 * wind + 0.05 * (Math.random() - 0.5);
        data[i] = wind * (0.27 + 0.11 * Math.cos((4 * Math.PI * t) / duration));
    }
    for (const [start, f0, f1] of [
        [0.5, 2100, 2880],
        [0.71, 2600, 2050],
        [5.3, 1780, 2140],
        [10.1, 2420, 1890],
        [10.39, 2420, 2040]
    ]) {
        const seconds = 0.16;
        for (let i = 0; i < hz * seconds; i++) {
            const t = i / hz;
            const envelope = Math.sin((Math.PI * t) / seconds) ** 2;
            data[Math.round(start * hz) + i] +=
                0.027 * envelope * Math.sin(2 * Math.PI * t * (f0 + ((f1 - f0) * t) / (2 * seconds)));
        }
    }
    return buffer;
}

export class Sound {
    constructor() {
        this.volume = 0.48;
        this.muted = false;
        this.running = false;
        this.sources = new Set();
        this.buffers = new Map();
        this.custom = new Map();
        this.recent = new Map();
        this.events = [];
    }
    init() {
        if (!this.ctx) {
            const ctx = (this.ctx = new AudioContext());
            this.out = ctx.createGain();
            this.out.gain.value = this.volume;
            this.out.connect(ctx.destination);
            this.ambient = ctx.createGain();
            this.ambient.gain.value = 0;
            this.ambient.connect(this.out);
            const outdoors = ctx.createBufferSource();
            outdoors.buffer = landscape(ctx);
            outdoors.loop = true;
            outdoors.connect(this.ambient);
            outdoors.start();
            this.ready = Promise.all(
                Object.entries(files).map(async ([key, file]) => {
                    try {
                        this.buffers.set(key, await ctx.decodeAudioData(await bytes(file)));
                    } catch {
                        console.warn('Efecto no disponible', key);
                    }
                })
            );
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    setPlaying(on) {
        this.running = on;
        if (!this.muted && on && this.volume > 0 && window.AudioContext) this.init();
        if (!this.ctx) return;
        this.ambient.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.045);
        this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
        if (!on || this.muted) this.reset();
    }
    reset() {
        this.previous = null;
        this.recent.clear();
        for (const source of this.sources) source.stop();
        this.sources.clear();
    }
    trigger(key, pan = 0, preview = false) {
        if (this.muted || !this.volume || !window.AudioContext) return;
        this.init();
        const ctx = this.ctx,
            now = ctx.currentTime;
        const buffer = this.custom.get(key) || this.buffers.get(key);
        if (!buffer || (!preview && now - (this.recent.get(key) ?? -1) < 0.15)) return;
        this.recent.set(key, now);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = this.custom.has(key) ? 1 : rate[key];
        const level = ctx.createGain();
        level.gain.value = gain[key];
        const stereo = ctx.createStereoPanner();
        stereo.pan.value = pan;
        source.connect(level).connect(stereo).connect(this.out);
        this.sources.add(source);
        source.onended = () => this.sources.delete(source);
        source.start();
    }
    update(ms, scene, state) {
        if (!this.running || this.muted || !this.ctx) return;
        const cues = cuesBetween(this.events, this.previous, ms);
        this.previous = ms;
        for (const e of cues) {
            if (e.x == null) {
                this.trigger(e.type);
                continue;
            }
            const [x, y] = scene.xy(e.x, e.y);
            if (x < 0 || x > scene.w || y < 0 || y > scene.h || !scene.visible(e, state)) continue;
            this.trigger(e.type, (x / scene.w - 0.5) * 1.5);
        }
    }
    async replace(key, file) {
        if (!file) {
            this.custom.delete(key);
            return;
        }
        if (!/\.(wav|mp3|ogg)$/i.test(file.name) || file.size > 2 * 1024 * 1024)
            throw Error('Usa un WAV, MP3 u OGG de hasta 2 MiB.');
        this.init();
        const buffer = await this.ctx.decodeAudioData(await file.arrayBuffer());
        if (buffer.duration > 5 || buffer.numberOfChannels > 2)
            throw Error('Utiliza un sonido de hasta 5 segundos en mono o estéreo.');
        this.custom.set(key, buffer);
    }
}
