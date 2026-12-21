// Timeline v1: exact timestamps, no simulated state. Queries are independent of playback direction.
export const ages = new Map([[101,'Feudal'], [102,'Castillos'], [103,'Imperial']]);

function upperBound(entries, ms) {
    let lo = 0, hi = entries.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (entries[mid].ms <= ms) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

export function createTimeline(recording) {
    if (recording.schema !== 1) throw Error('Versión de análisis incompatible.');
    const {events, camera, durationMs} = recording;
    const players = [...new Set(events.map(e => e.player))].sort((a,b) => a-b);
    const tracks = players.map(player => {
        const orders = events.filter(e => e.player === player);
        const advances = orders.filter(e => e.type === 101 && ages.has(e.id));
        return {player, orders, advances};
    });
    const isBuild = e => e.type === 102 || e.type === 105;
    const buildings = events.filter(e => isBuild(e) && e.x != null);
    const points = events.filter(e => !isBuild(e) && e.x != null);

    function at(timeMs) {
        const ms = Math.min(durationMs, Math.max(0, Math.floor(timeMs)));
        const count = upperBound(events, ms);
        const activity = tracks.map(({orders}) => upperBound(orders, ms) - upperBound(orders, ms-60000));
        return {
            ms, count, activity,
            camera: camera[upperBound(camera, ms)-1],
            log: events.slice(Math.max(0, count-18), count).reverse(),
            builds: buildings.slice(0, upperBound(buildings, ms)),
            targets: points.slice(upperBound(points, ms-8000), upperBound(points, ms))
        };
    }
    // Only compare like-for-like first requests. Never guess a rival in a team game.
    const me = tracks.find(t => t.player === recording.own);
    const gaps = new Map();
    if (me && tracks.length === 2) {
        const rival = tracks.find(t => t !== me);
        for (const id of ages.keys()) {
            const mine = me.advances.find(e => e.id === id);
            const theirs = rival.advances.find(e => e.id === id);
            if (mine && theirs) gaps.set(id, mine.ms - theirs.ms);
        }
    }
    return {tracks, gaps, at};
}

export function clock(ms) {
    const s = Math.floor(ms / 1000);
    return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0');
}
