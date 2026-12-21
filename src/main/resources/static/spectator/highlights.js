// All times use the same match clock. An order-only replay has no confirmed deaths.
export function highlights(game) {
    const seen = new Set();
    const clips = [];
    for (const moment of game.moments) {
        if (game.orders) {
            const key = moment.player.id + '/' + moment.age;
            if (seen.has(key)) continue;
            seen.add(key);
        } else if (!(moment.count >= 3)) {
            continue;
        }
        clips.push({
            moment,
            from: Math.max(game.start, moment.ms - 10000),
            until: Math.min(game.end, (moment.last ?? moment.ms) + 5000)
        });
    }
    return clips;
}
