import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { decodeMatch, StateMatch, position } from '../../main/resources/static/spectator/state.js';
import { Scene, project, unproject } from '../../main/resources/static/spectator/scene.js';

const path = new URL('../../main/resources/static/spectator/kotd4.cav2', import.meta.url);
const match = await decodeMatch(new Blob([await readFile(path)]));

test('SAGE match: absolute timestamps, original resources, town centers, current sight and end stats', () => {
    assert.deepEqual([match.size, match.frames.length, match.start, match.end], [120, 1893, 4946, 1909997]);
    const start = match.at(0);
    assert.deepEqual(start.stats, [
        [0, 150, 100, 200, 4, 3, 1, 0, 171, 0, 0, 0],
        [100, 150, 100, 200, 4, 3, 1, 0, 181, 0, 0, 0]
    ]);
    const towns = [...start.objects.values()].filter((o) => o.ref === 109);
    assert.deepEqual(
        towns.map((o) => [o.owner, o.x, o.y, start.mask[o.y * 120 + o.x]]),
        [
            [1, 87, 30, 2],
            [2, 74, 97, 4]
        ]
    );
    assert.equal([...start.objects.values()].filter((o) => o.kind === 32).length, 36);
    assert.deepEqual(match.at(Infinity).stats, [
        [30, 406, 395, 255, 74, 62, 12, 2, 3946, 0, 37, 51],
        [883, 246, 1902, 207, 121, 97, 24, 2, 5141, 0, 51, 37]
    ]);
});

test('Seeking in both directions restores object changes, removals and visibility exactly', () => {
    function capture(ms) {
        const { mask, objects, tick, stats } = match.at(ms);
        return { mask: mask.slice(), objects: new Map(objects), tick, stats };
    }
    const stamps = [0, 5, 23, 24, 25, 130, 418, 1000, 1117, 1354, 1871, 1892].map((i) => match.frames[i][0]);
    const states = stamps.map(capture);
    for (const n of [10, 4, 6, 0, 1, 9, 11, 7, 5, 3, 2, 8, 7, 8, 0]) {
        assert.deepEqual(capture(stamps[n]), states[n]);
    }
});

test('Age and death counts never arrive early, combat markers use the event time', () => {
    assert.equal(match.fights.length, 88);
    assert.deepEqual(
        match.moments.filter((m) => m.age).map((m) => m.ms),
        [538538, 580924, 1255740, 1339429]
    );
    assert.equal(match.at(538537).stats[0][7], 0);
    assert.equal(match.at(538538).stats[0][7], 1);
    assert.equal(match.at(538537).stats[0][7], 0);
    assert.equal(match.moments.find((m) => m.count === 11).ms, 1722857);
    const first = match.fights[0][0];
    assert.equal(match.at(first - 1).stats[0][10], 0);
    assert.equal(match.at(first + 2000).stats[0][10], 1);
});

test('Only short observed moves interpolate, never a new unit, building or teleport', () => {
    const a = { kind: 70, owner: 1, x: 4, y: 9, id: 9 };
    const next = { ...a, x: 5 };
    const st = { next: new Map([[9, next]]), fraction: 0.5 };
    assert.equal(position(a, st).x, 4.5);
    for (const update of [{ x: 13 }, { owner: 2 }, { kind: 80 }, { id: 12 }]) {
        const changed = { ...a, ...update };
        assert.equal(position(changed, st), changed);
    }
    st.next.clear();
    assert.equal(position(a, st), a);
});

test('Camera zoom preserves cursor coordinates and fog hides units of the other player', () => {
    const scene = Object.assign(Object.create(Scene.prototype), {
        w: 1050,
        h: 720,
        scale: 20,
        minimum: 3,
        center: { x: 50, y: 45 },
        game: match,
        pov: 1
    });
    const stamp = match.at(match.start);
    assert.equal(scene.visible(stamp.objects.get(1827), stamp), true);
    assert.equal(scene.visible(stamp.objects.get(1834), stamp), false);
    assert.deepEqual(unproject(...project(28, 20)), [28, 20]);
    const before = scene.xy(49, 43);
    scene.zoom(2, ...before);
    assert.deepEqual(scene.xy(49, 43), before);
    scene.mapClick(0.5, 0.5);
    assert.deepEqual(scene.center, { x: 60, y: 60 });
});

function fixture() {
    return {
        version: 1,
        title: 'Prueba',
        size: 8,
        map: 'A',
        terrain: Array(64).fill(0),
        elevation: Array(64).fill(0),
        players: [{ id: 1, civ: 2, name: 'A', x: 3, y: 2, color: 0 }],
        visibility: false,
        fights: [],
        frames: [0, 1000, 5000].map((t, i) => [
            t,
            [Array(10).fill(0)],
            [1, 1, 70, 83, 32 * i, 32, 20, 83],
            [],
            []
        ])
    };
}

test('Long sampling gaps freeze movement until the next real sample', () => {
    const m = new StateMatch(fixture());
    assert.equal(m.at(500).fraction, 0.5);
    assert.equal(m.at(3400).fraction, 0);
    assert.equal(m.at(3400).objects.get(1).x, 1);
    assert.equal(m.at(5000).objects.get(1).x, 2);
});

test('Malformed, unordered or oversized inputs cannot replace a match', async () => {
    for (const damage of [
        (d) => d.version++,
        (d) => d.terrain.pop(),
        (d) => (d.players[0].x = -1),
        (d) => (d.frames[1][0] = 0),
        (d) => d.frames[2][1][0].pop(),
        (d) => (d.frames[2][2][1] = 2),
        (d) => d.frames[1][2].push(1),
        (d) => d.frames[1][4].push(64, 2),
        (d) => d.fights.push([1, 1, 1, 0, 0])
    ]) {
        const d = fixture();
        damage(d);
        assert.throws(() => new StateMatch(d), /incompatible/);
    }
    await assert.rejects(decodeMatch({ size: 33 * 1024 * 1024 }), /incompatible/);
    await assert.rejects(decodeMatch(new Blob(['bad gzip'])));
});

test('Highlight clips include the lead-in, use real death clusters and stop within the match', async () => {
    const { highlights } = await import('../../main/resources/static/spectator/highlights.js');
    const clips = highlights(match);
    assert.ok(clips.every((c) => c.moment.count >= 3 && c.from >= match.start && c.until <= match.end));
    const big = clips.find((c) => c.moment.count === 11);
    assert.equal(big.from, 1712857);
    assert.equal(big.until, 1750716);
    const order = { player: { id: 2 }, age: 2, ms: 7000 };
    const orders = highlights({ orders: true, start: 0, end: 8000, moments: [order, { ...order, ms: 7300 }] });
    assert.deepEqual(orders, [{ from: 0, until: 8000, moment: order }]);
});
