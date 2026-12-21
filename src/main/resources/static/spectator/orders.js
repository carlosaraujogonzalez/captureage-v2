import { parseRecording } from '../recording.js';
import { createTimeline } from '../timeline.js';
import { indexAt } from './state.js';

const opening = {
    tree: [15, 351],
    berries: [7, 59],
    stone: [8, 102],
    gold: [32, 66],
    relic: [70, 285],
    tc: [80, 109],
    wall: [80, 117]
};

// Native DE records contain orders. Keep this layer distinct from measured states.
export async function orderMatch(blob, name, profileId) {
    if (blob.size > 64 * 1024 * 1024) throw Error('Grabación demasiado grande.');
    const data = await parseRecording(await blob.arrayBuffer(), profileId);
    const timeline = createTimeline(data);
    const { size, initial } = data;
    const objects = new Map();
    for (const { kind, player, x, y, instance } of initial) {
        const [type, ref] = opening[kind];
        objects.set(instance, { id: instance, owner: player, kind: type, ref, x: x * size, y: y * size });
    }
    const players = timeline.tracks.map(({ player: id }) => {
        const tc = initial.find((o) => o.kind === 'tc' && o.player === id);
        return {
            id,
            name: 'Jugador ' + id + (id === data.own ? ' · Tú' : ''),
            color: id - 1,
            x: (tc?.x ?? 0.5) * size,
            y: (tc?.y ?? 0.5) * size
        };
    });
    const moments = timeline.tracks
        .flatMap(({ advances }, i) =>
            advances.map((e) => ({
                ms: e.ms,
                player: players[i],
                age: e.id - 100
            }))
        )
        .sort((a, b) => a.ms - b.ms);
    function counts(ms) {
        return timeline.tracks.map(({ orders }) => {
            const n = indexAt(orders, ms, (e) => e.ms) + 1;
            return [n - indexAt(orders, ms - 60000, (e) => e.ms) - 1, n];
        });
    }
    // A bounded chart preview. HUD values are recomputed at the exact playback time.
    const steps = Math.min(4096, Math.ceil(data.durationMs / 1000));
    const frames = Array.from({ length: steps + 1 }, (_, i) => {
        const ms = Math.round((data.durationMs * i) / steps);
        return [ms, counts(ms)];
    });
    return {
        frames,
        orders: true,
        players,
        moments,
        objects,
        size,
        terrain: data.tiles,
        elevation: new Uint8Array(size * size),
        start: 0,
        end: data.durationMs,
        title: name,
        map: 'Mapa inicial',
        camera: data.camera.length > 0,
        at(ms) {
            const frame = timeline.at(ms);
            const stats = timeline.tracks.map(({ orders }, i) => [
                frame.activity[i],
                indexAt(orders, ms, (e) => e.ms) + 1
            ]);
            return { ...frame, objects, stats, tick: Math.floor(ms) };
        }
    };
}
