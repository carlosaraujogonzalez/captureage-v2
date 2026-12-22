import { linkMotion } from './gait.js';
// .cav2 v1: gzip JSON, one row per sampled world time, positions in 1/32 tile.
const limit = 96 * 1024 * 1024;
const invalid = () => {
    throw Error('Archivo de estados incompleto o incompatible.');
};
const integer = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;

export async function decodeMatch(blob) {
    if (blob.size > 32 * 1024 * 1024) invalid();
    const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = [];
    let length = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > limit) {
            await reader.cancel();
            invalid();
        }
        chunks.push(value);
    }
    const data = JSON.parse(await new Blob(chunks).text());
    return new StateMatch(data);
}

// Last sample at or before t. The cursor never applies a future score or deletion.
export function indexAt(values, t, stamp) {
    let lo = 0,
        hi = values.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (stamp(values[mid]) <= t) lo = mid + 1;
        else hi = mid;
    }
    return lo - 1;
}

function apply(frame, objects, mask) {
    for (const id of frame[3]) objects.delete(id);
    for (const obj of frame[2]) objects.set(obj.id, obj);
    const changes = frame[4];
    for (let i = 0; i < changes.length; i += 2) mask[changes[i]] = changes[i + 1];
}

function unpack(row, data, prev) {
    if (!Array.isArray(row) || row.length !== 5) invalid();
    const [ms, values, changes, removed, sight] = row;
    if (
        !integer(ms, 86400000) ||
        ms <= prev ||
        !Array.isArray(values) ||
        values.length !== data.players.length ||
        !values.every(
            (s) => Array.isArray(s) && s.length === 10 && s.every((v) => v === null || Number.isFinite(v))
        )
    )
        invalid();
    if (
        ![changes, removed, sight].every((a) => Array.isArray(a) && a.every(Number.isSafeInteger)) ||
        changes.length % 8 ||
        sight.length % 2
    )
        invalid();
    for (let i = 0; i < sight.length; i += 2) {
        if (!integer(sight[i], data.size ** 2 - 1) || !integer(sight[i + 1], 511)) invalid();
    }
    const objects = [];
    for (let i = 0; i < changes.length; i += 8) {
        const [id, owner, kind, ref, x, y, hp, unit] = changes.slice(i, i + 8);
        if (
            !integer(owner, 8) ||
            !integer(x, 32 * data.size) ||
            !integer(y, 32 * data.size) ||
            ![7, 8, 15, 32, 70, 80, -80].includes(kind) ||
            (owner && !data.players.some((p) => p.id === owner))
        )
            invalid();
        objects.push({ id, owner, kind, ref, x: x / 32, y: y / 32, hp, unit });
    }
    return [ms, values, objects, removed, sight];
}

export class StateMatch {
    constructor(data) {
        const { version, players, title, map, size, terrain, elevation, visibility, frames, fights } = data;
        if (
            typeof visibility !== 'boolean' ||
            version !== 1 ||
            !integer(size, 512) ||
            size < 8 ||
            typeof title !== 'string' ||
            typeof map !== 'string' ||
            ![terrain, elevation].every(
                (a) => Array.isArray(a) && a.length === size * size && a.every(Number.isInteger)
            ) ||
            !Array.isArray(players) ||
            !players.length ||
            players.length > 8 ||
            new Set(players.map((p) => p?.id)).size !== players.length ||
            !players.every(
                (p) =>
                    p &&
                    integer(p.id, 8) &&
                    integer(p.color, 7) &&
                    p.id &&
                    typeof p.name === 'string' &&
                    p.name.length <= 100 &&
                    p.x >= 0 &&
                    p.x <= size &&
                    p.y >= 0 &&
                    p.y <= size &&
                    Number.isFinite(p.x) &&
                    Number.isFinite(p.y) &&
                    integer(p.civ, 65535)
            ) ||
            !Array.isArray(frames) ||
            frames.length < 2 ||
            frames.length > 90000 ||
            !Array.isArray(fights) ||
            fights.length > 100000 ||
            !fights.every(
                (f, i) =>
                    Array.isArray(f) &&
                    f.length === 5 &&
                    f.every(Number.isFinite) &&
                    integer(f[0], 86400000) &&
                    (!i || f[0] >= fights[i - 1][0]) &&
                    players.some((p) => p.id === f[1]) &&
                    players.some((p) => p.id === f[2]) &&
                    f[1] !== f[2] &&
                    f[3] >= 0 &&
                    f[3] <= size &&
                    f[4] >= 0 &&
                    f[4] <= size
            )
        )
            invalid();
        Object.assign(this, { players, title, map, size, terrain, elevation, visibility, fights });
        this.frames = [];
        this.moments = [];
        this.snapshots = new Map();
        const objects = new Map(),
            mask = new Uint16Array(visibility ? size * size : 0);
        // Space checkpoints according to map size and duration, capping retained state.
        this.interval = Math.max(
            24,
            Math.ceil(frames.length / 80),
            Math.ceil((frames.length * mask.byteLength) / 12000000)
        );
        const kills = new Uint32Array(9),
            losses = new Uint32Array(9);
        let previous = -1,
            entries = 0,
            eventIndex = 0;
        for (const row of frames) {
            const frame = unpack(row, data, previous);
            // Extend the ten recorded values with inter-player death counts as of this sample.
            while (eventIndex < fights.length && fights[eventIndex][0] <= frame[0]) {
                const [, attacker, victim] = fights[eventIndex++];
                kills[attacker]++;
                losses[victim]++;
            }
            frame[1] = frame[1].map((v, j) => [...v, kills[players[j].id], losses[players[j].id]]);
            const i = this.frames.length;
            // Compute once before indexing so forward play and random seeks
            // use the same cumulative distance, including after a long stop.
            const removed = new Set(frame[3]);
            for (const obj of frame[2]) {
                const prev = removed.has(obj.id) ? undefined : objects.get(obj.id);
                linkMotion(obj, prev, frame[0] - previous);
            }
            apply(frame, objects, mask);
            if (objects.size > 100000 || (entries += frame[2].length) > 900000) invalid();
            if (!(i % this.interval)) this.snapshots.set(i, { objects: new Map(objects), mask: mask.slice() });
            if (i)
                frame[1].forEach((v, j) => {
                    if (v[7] != null && this.frames[i - 1][1][j][7] != null && v[7] > this.frames[i - 1][1][j][7])
                        this.moments.push({ ms: frame[0], player: players[j], age: v[7] });
                });
            this.frames.push(frame);
            previous = frame[0];
        }
        this.start = this.frames[0][0];
        this.end = previous;
        this.index = -1;
        // Nearby hostile death events are one navigable encounter.
        let group;
        for (const [ms, , , x, y] of fights) {
            if (ms < this.start || ms > this.end) continue;
            if (group && ms - group.last < 15000 && Math.hypot(group.x - x, group.y - y) < 14) {
                group.count++;
                group.last = ms;
            } else {
                group = { ms, last: ms, x, y, count: 1 };
                this.moments.push(group);
            }
        }
        this.moments.sort((a, b) => a.ms - b.ms);
    }

    at(ms) {
        const i = Math.max(
            0,
            indexAt(this.frames, ms, (f) => f[0])
        );
        if (i !== this.index) {
            const key = i - (i % this.interval);
            if (i < this.index || this.index < key) {
                const state = this.snapshots.get(key);
                this.objects = new Map(state.objects);
                this.mask = state.mask.slice();
                this.index = key;
            }
            while (this.index < i) apply(this.frames[++this.index], this.objects, this.mask);
            this.next = new Map((this.frames[i + 1]?.[2] || []).map((o) => [o.id, o]));
        }
        const [tick, stats] = this.frames[i],
            until = this.frames[i + 1]?.[0];
        const interpolating = until !== undefined && until - tick < 2500 && ms >= tick;
        const fraction = interpolating ? (ms - tick) / (until - tick) : 0;
        return { tick, stats, objects: this.objects, mask: this.mask, next: this.next, fraction, interpolating };
    }
}

export function position(obj, state) {
    const n = state.next?.get(obj.id);
    // Interpolate only short, observed moves. Never bridge teleports or long gaps.
    if (
        !n ||
        obj.kind !== 70 ||
        n.kind !== 70 ||
        n.owner !== obj.owner ||
        n.ref !== obj.ref ||
        n.segment === 0 ||
        Math.hypot(n.x - obj.x, n.y - obj.y) > 3
    )
        return obj;
    return { ...obj, x: obj.x + (n.x - obj.x) * state.fraction, y: obj.y + (n.y - obj.y) * state.fraction };
}
