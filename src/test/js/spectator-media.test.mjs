import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { spriteKey, motion, sprites, Artwork } from '../../main/resources/static/spectator/atlas.js';
import { Sound, soundEvents, cuesBetween } from '../../main/resources/static/spectator/sound.js';
import { decodeMatch } from '../../main/resources/static/spectator/state.js';

const root = new URL('../../main/resources/static/spectator/', import.meta.url);
const bytes = (name) => readFile(new URL(name, root));
const game = await decodeMatch(new Blob([await bytes('kotd4.cav2')]));

test('Artwork coordinates and binary media match the assets shipped with the viewer', async () => {
    for (const name of ['village.webp', 'figures.webp', 'arabia.webp', 'grass.webp']) {
        const data = await bytes(name);
        assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    }
    for (const [, sheet, x, y, w, h, scale, anchor] of Object.values(sprites)) {
        assert.ok(sheet >= 0 && sheet <= 2 && x >= 0 && y >= 0 && w > 0 && h > 0);
        assert.ok(x + w <= 1254 && y + h <= 1254 && scale > 0 && anchor > 0);
    }
    for (const name of ['metal-clang.wav', 'bell-ding.wav', 'book-place.wav', 'cloth-2.wav']) {
        const data = await bytes(name);
        assert.equal(data.toString('ascii', 8, 12), 'WAVE');
    }
});

test('Arabia uses the correct local forms and keeps foundations separate', () => {
    for (const [kind, ref, key] of [
        [70, 1060, 'goat'],
        [70, 1139, 'rhino'],
        [70, 1029, 'lion'],
        [15, 351, 'palms'],
        [80, 10, 'range'],
        [80, 86, 'stable'],
        [80, 18, 'blacksmith'],
        [-80, 10, 'site'],
        [80, 117, 'stonewall']
    ]) {
        assert.equal(spriteKey({ kind, ref, id: 6 }), key);
    }
    for (const [, , changes] of game.frames) {
        for (const object of changes) assert.ok(sprites[spriteKey(object)]);
    }
});

test('Walk frames are deterministic and skipped without an observed move', () => {
    const worker = { id: 1, kind: 70, ref: 83, owner: 1, x: 8, y: 4 };
    const state = { fraction: 0.4, next: new Map([[1, { ...worker, x: 7 }]]) };
    assert.deepEqual(motion(worker, state, 290), { left: true, phase: 3 });
    assert.equal(motion(worker, { ...state, fraction: 0 }, 290), null);
    state.next.set(1, { ...worker, x: 1 });
    assert.equal(motion(worker, state, 290), null);
    state.next.clear();
    assert.equal(motion(worker, state, 290), null);
});

test('Replacing a local picture clears the cache and releases the previous bitmap', () => {
    const art = new Artwork([], null);
    let count = 0;
    const bitmap = {
        close() {
            count++;
        }
    };
    art.images.set('town', 1);
    art.setImage('town', bitmap);
    assert.equal(art.frame('town', '#99cc00'), bitmap);
    assert.equal(art.images.size, 0);
    art.setImage('town', null);
    assert.equal(count, 1);
    assert.equal(art.custom.size, 0);
});

test('Audio cues fire once per crossing, never backwards or on discontinuities', () => {
    const events = soundEvents(game);
    assert.equal(events.filter((e) => e.type === 'combat').length, 88);
    assert.equal(events.filter((e) => e.type === 'age').length, 4);
    assert.equal(events.filter((e) => e.type === 'build').length, 188);
    const t = 538538;
    // An age transition and a newly completed building share this exact timestamp.
    assert.deepEqual(cuesBetween(events, t - 1, t), [
        { type: 'age', ms: t },
        { type: 'build', ms: t, x: 63.5, y: 80.5 }
    ]);
    for (const [a, b] of [
        [t, t + 1],
        [null, t],
        [t + 1, t - 1],
        [0, t],
        [t, t]
    ])
        assert.deepEqual(cuesBetween(events, a, b), []);
});

test('Orders do not generate combat or completed-building effects', () => {
    const orders = { orders: true, moments: [{ player: { id: 2 }, ms: 12500 }] };
    assert.deepEqual(soundEvents(orders), [{ ms: 12500, type: 'age' }]);
});

test('Offscreen and unseen fights stay silent, mute suppresses all playback events', () => {
    const audio = new Sound(),
        heard = [];
    audio.events = [
        { ms: 700, type: 'combat', x: 10, y: 15 },
        { ms: 720, type: 'combat', x: 26, y: 18 },
        { ms: 750, type: 'combat', x: 40, y: 18 },
        { ms: 760, type: 'age' }
    ];
    audio.previous = 500;
    audio.running = true;
    audio.ctx = {};
    audio.trigger = (name, pan) => heard.push([name, pan]);
    audio.update(800, { w: 30, h: 30, xy: (x, y) => [x, y], visible: (e) => e.x > 11 }, {});
    assert.deepEqual(
        heard.map(([key]) => key),
        ['combat', 'age']
    );
    assert.ok(heard[0][1] > 0);
    audio.previous = 500;
    audio.muted = true;
    audio.update(800, {}, {});
    assert.equal(heard.length, 2);
});
