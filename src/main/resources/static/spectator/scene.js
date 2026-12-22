import { colorOf, label, spriteCache, terrain } from './art.js';
import { position } from './state.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const project = (x, y) => [x - y, (x + y) / 2];
export const unproject = (u, v) => [v + u / 2, v - u / 2];

export class Scene {
    constructor(canvas, mini, match, art) {
        this.canvas = canvas;
        this.mini = mini;
        this.game = match;
        this.colors = Object.fromEntries(match.players.map((p) => [p.id, colorOf(p)]));
        this.center = { x: match.size / 2, y: match.size / 2 };
        this.art = art;
        this.sheet = terrain(match, art?.grass);
        this.fog = document.createElement('canvas');
        this.fog.width = this.fog.height = match.size;
        this.sprite = spriteCache();
        this.pov = 0;
        this.selected = null;
        this.hits = [];
        this.resize();
        this.focus(match.players[0]);
    }

    resize() {
        const { canvas } = this;
        this.w = canvas.clientWidth;
        this.h = canvas.clientHeight;
        this.dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = this.w * this.dpr;
        canvas.height = this.h * this.dpr;
        this.minimum = Math.min(this.w / (this.game.size * 2), this.h / this.game.size) * 0.95;
        this.scale = clamp(this.scale || this.w / 58, this.minimum, 90);
    }

    focus({ x, y }, level = Math.max(16, this.w / 55)) {
        this.follow = false;
        this.scale = clamp(level, this.minimum, 90);
        this.center = { x, y };
    }

    xy(x, y) {
        const [u, v] = project(x - this.center.x, y - this.center.y);
        return [this.w / 2 + u * this.scale, this.h / 2 + v * this.scale];
    }

    pan(dx, dy) {
        const [x, y] = unproject(dx / this.scale, dy / this.scale);
        const limit = this.game.size;
        this.center = { x: clamp(this.center.x - x, 0, limit), y: clamp(this.center.y - y, 0, limit) };
    }

    zoom(amount, x = this.w / 2, y = this.h / 2) {
        const old = this.scale;
        this.scale = clamp(old * amount, this.minimum, 90);
        this.pan((x - this.w / 2) * (1 - this.scale / old), (y - this.h / 2) * (1 - this.scale / old));
    }

    mapClick(x, y) {
        const s = this.game.size;
        const [u, v] = unproject((x - 0.5) * 2 * s, y * s);
        this.center = { x: clamp(u, 0, s), y: clamp(v, 0, s) };
    }

    // Never follow a unit that has gone out of sight, even for one frame.
    visible(o, state) {
        if (!this.pov || o.owner === this.pov) return true;
        const x = Math.floor(o.x),
            y = Math.floor(o.y),
            s = this.game.size;
        return x < s && y < s && !!(state.mask[y * s + x] & (1 << this.pov));
    }

    pick(x, y, follow = false) {
        let best = Infinity,
            id = null;
        for (const [o, a, b] of this.hits) {
            const building = Math.abs(o.kind) === 80;
            const distance = Math.hypot(x - a, y - b + this.scale * (building ? 0.7 : 0.52));
            if (distance < Math.max(10, this.scale * (building ? 1.7 : 0.76)) && distance < best) {
                best = distance;
                id = o.id;
            }
        }
        this.selected = id;
        this.follow = follow && id !== null && this.hits.some(([o]) => o.id === id && o.kind === 70);
    }

    ground(g, width, height, scale, cx, cy) {
        const size = this.game.size;
        g.save();
        g.translate(width / 2 - (cx - cy) * scale, height / 2 - ((cx + cy) * scale) / 2);
        g.transform(scale, scale / 2, -scale, scale / 2, 0, 0);
        g.drawImage(this.sheet, 0, 0, size, size);
        if (this.pov) {
            g.imageSmoothingEnabled = false;
            g.drawImage(this.fog, 0, 0, size, size);
        }
        g.restore();
    }

    draw(state, ms) {
        if (this.follow) {
            const raw = state.objects.get(this.selected);
            const o = raw && position(raw, state);
            if (o && this.visible(o, state)) this.center = { x: o.x, y: o.y };
            else this.follow = false;
        }
        const { w, h, scale, game, center, pov } = this,
            s = game.size;
        const g = this.canvas.getContext('2d');
        g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        g.clearRect(0, 0, w, h);
        if (pov && (this.lastPov !== pov || this.tick !== state.tick)) {
            const ctx = this.fog.getContext('2d');
            const img = ctx.createImageData(s, s);
            for (let i = 0; i < state.mask.length; i++)
                if (!(state.mask[i] & (1 << pov))) img.data[i * 4 + 3] = 181;
            ctx.putImageData(img, 0, 0);
        }
        this.lastPov = pov;
        this.tick = state.tick;
        this.ground(g, w, h, scale, center.x, center.y);
        const mini = this.mini.getContext('2d'),
            k = this.mini.height / s;
        mini.clearRect(0, 0, this.mini.width, this.mini.height);
        this.ground(mini, this.mini.width, this.mini.height, k, s / 2, s / 2);
        const items = [];
        this.hits = [];
        let detail = '';
        for (const raw of state.objects.values()) {
            const o = position(raw, state);
            if (!this.visible(o, state)) continue;
            const color = this.colors[o.owner] || '#c5b194';
            if (o.owner || [7, 8, 15, 32].includes(o.kind)) {
                const radius = o.owner ? (o.ref === 109 ? 7 : 2.7) : 1.8;
                mini.fillStyle = o.owner
                    ? color
                    : { 15: '#2b4b30', 8: '#e6e2d5', 32: '#fed55f', 7: '#a63c39' }[o.kind];
                mini.fillRect(
                    (s + o.x - o.y) * k - radius,
                    ((o.x + o.y) * k) / 2 - radius,
                    2 * radius,
                    2 * radius
                );
            }
            const [x, y] = this.xy(o.x, o.y);
            const margin = (Math.abs(o.kind) === 80 ? 7 : 4) * scale;
            if (x < -margin || x > w + margin || y < -margin || y > h + margin) continue;
            items.push([o, x, y, color]);
        }
        // Crops are ground cover. Draw them before people walking between the rows.
        items.sort((a, b) => Number(b[0].ref === 50) - Number(a[0].ref === 50) || a[2] - b[2]);
        for (const [o, x, y, color] of items) {
            if (o.id === this.selected) {
                g.strokeStyle = '#fff5c3';
                g.lineWidth = 2;
                g.beginPath();
                const r = scale * (Math.abs(o.kind) === 80 ? 3 : 0.8);
                g.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
                g.stroke();
                const stat =
                    o.hp == null
                        ? ''
                        : o.kind === 70 || Math.abs(o.kind) === 80
                          ? ' · ' + o.hp + ' PV'
                          : ' · ' + o.hp + ' restantes';
                detail =
                    (this.follow ? 'Siguiendo · ' : '') +
                    label(o) +
                    (o.kind < 0 ? ' en construcción' : '') +
                    (o.owner ? ' · J' + o.owner : '') +
                    stat;
            }
            if (this.art?.detailed) this.art.draw(g, o, x, y, scale, color, state, ms);
            else {
                const image = this.sprite(o, color);
                const size = (image.width * scale) / 28;
                g.drawImage(image, x - size * 0.5, y - size * 0.65, size, size);
            }
            if (o.kind !== 15) this.hits.push([o, x, y]);
        }
        if (game.orders) this.orderLayer(g, state, ms);
        else {
            for (let j = game.fights.length - 1; j >= 0; j--) {
                const [time, a, , x, y] = game.fights[j];
                if (ms < time) continue;
                if (ms > time + 1600) break;
                if (pov && !(state.mask[Math.floor(y) * s + Math.floor(x)] & (1 << pov))) continue;
                this.ring(g, x, y, this.colors[a], (ms - time) / 1600);
            }
        }
        mini.strokeStyle = '#fffbe7';
        mini.lineWidth = 2;
        const [u, v] = project(center.x, center.y);
        mini.strokeRect((s + u - w / scale / 2) * k, (v - h / scale / 2) * k, (w * k) / scale, (h * k) / scale);
        return detail;
    }

    ring(g, x, y, color, age) {
        const [a, b] = this.xy(x, y);
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.globalAlpha = 1 - age;
        g.beginPath();
        g.arc(a, b, 6 + age * this.scale * 1.6, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
    }

    orderLayer(g, state, ms) {
        const s = this.game.size;
        for (const e of state.builds) {
            const [x, y] = this.xy(e.x * s, e.y * s);
            g.strokeStyle = this.colors[e.player];
            g.lineWidth = 3;
            if (e.type === 105) {
                g.beginPath();
                g.moveTo(x, y);
                g.lineTo(...this.xy(e.x2 * s, e.y2 * s));
                g.stroke();
            } else {
                const r = Math.max(4, this.scale * 0.53);
                g.fillStyle = '#192330b0';
                g.fillRect(x - r, y - r, r * 2, r * 2);
                g.strokeRect(x - r, y - r, r * 2, r * 2);
            }
        }
        for (const e of state.targets) this.ring(g, e.x * s, e.y * s, this.colors[e.player], (ms - e.ms) / 8000);
    }
}
