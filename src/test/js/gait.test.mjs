import test from 'node:test';
import assert from 'node:assert/strict';
import {
    contact,
    directions,
    joint,
    linkMotion,
    poseAt,
    steps,
    stride
} from '../../main/resources/static/spectator/gait.js';
import { pedestrian } from '../../main/resources/static/spectator/people.js';
import { quadruped, bird } from '../../main/resources/static/spectator/animals.js';
import { Miniature } from '../../main/resources/static/spectator/miniature.js';
import { Locomotion } from '../../main/resources/static/spectator/locomotion.js';

function close(a, b) {
    assert.ok(Math.abs(a - b) < 1e-8, a + ' and ' + b + ' differ');
}

test('The planted foot stays fixed on the ground while the opposite foot lifts', () => {
    for (const [key, stance] of [
        ['worker', 0.55],
        ['scout', 0.48]
    ]) {
        const length = stride(key),
            foot = (t) => contact(t, length, 0.15, stance);
        for (let i = 0; i < 100; i++) {
            const t = (stance * i) / 100;
            const [x, z] = foot(t);
            close(x + t * length, foot(0)[0]);
            assert.equal(z, 0);
            close(foot(t + 1)[0], x);
        }
        assert.ok(foot(0.75)[1] > 0.13);
        assert.equal(foot(0.25)[1], 0);
        close(foot(1 - 1e-7)[0] - length * 1e-7, foot(0)[0]);
    }
});

test('Two-bone solve preserves segment lengths and places a knee forward', () => {
    const hip = [0, 0.1, 0.79],
        ankle = [-0.1, 0.1, 0.14];
    const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
    const knee = joint(hip, ankle, 0.39, 0.404);
    assert.ok(knee[0] > 0);
    close(distance(knee, hip), 0.39);
    close(distance(knee, ankle), 0.404);
    assert.ok(joint(hip, ankle, 0.39, 0.404, -1)[0] < -0.1);
});

function unit(changes = {}) {
    return { kind: 70, ref: 83, id: 301, x: 10, y: 12, owner: 1, ...changes };
}
function sample(prev, changes, dt = 1000, fraction = 0.5) {
    const next = unit(changes);
    linkMotion(next, prev, dt);
    const state = { fraction, interpolating: true, next: new Map([[prev.id, next]]) };
    return { next, pose: poseAt('worker', prev, state) };
}

test('Stride phase uses distance, including movement at the start of an interval', () => {
    const a = unit();
    linkMotion(a);
    const b = sample(a, { x: 11, y: 11 });
    close(b.next.travel, 2);
    assert.equal(b.pose.heading, 0);
    assert.equal(sample(a, { x: 9, y: 11 }).pose.heading, (directions * 3) / 4);
    assert.equal(sample(a, { x: 9, y: 13 }).pose.heading, directions / 2);
    assert.equal(sample(a, { x: 11, y: 13 }).pose.heading, directions / 4);
    assert.deepEqual(sample(a, { x: 10.5, y: 11.5 }, 500, 1).pose, b.pose);
    assert.deepEqual(sample(b.next, { x: 12, y: 10 }, 700, 0).pose, sample(a, { x: 11, y: 11 }, 2000, 1).pose);
    const idle = sample(b.next, { x: 11, y: 11 });
    close(idle.next.travel, 2);
    assert.deepEqual(idle.pose, { heading: 0, frame: -1 });
});

test('Discontinuous samples, idle units and untracked orders do not cycle', () => {
    const a = unit();
    linkMotion(a);
    for (const [changes, dt] of [
        [{ x: 10 }, 500],
        [{ x: 11 }, 2500],
        [{ x: 15 }, 900],
        [{ x: 11, id: 42 }, 900],
        [{ x: 11, owner: 2 }, 900],
        [{ x: 11, ref: 4 }, 1000],
        [{ x: 11, kind: 80 }, 1000]
    ]) {
        const { pose } = sample(a, changes, dt);
        assert.equal(pose.frame, -1);
    }
    assert.equal(poseAt('worker', unit(), {}), null);
    assert.equal(poseAt('catapult', a, {}), null);
    assert.deepEqual(poseAt('worker', a, {}), { heading: a.heading, frame: -1 });
});

test('The silhouettes of legs and hooves change below the torso in the depth buffer', () => {
    const model = new Miniature(40);
    for (const key of ['worker', 'spear', 'archer', 'skirmisher', 'scout', 'knight', 'goat', 'deer', 'ostrich']) {
        const render =
            key === 'ostrich'
                ? (m, k, color, t, active) => bird(m, k, t, active)
                : ['scout', 'knight', 'goat', 'deer'].includes(key)
                  ? quadruped
                  : pedestrian;
        const silhouette = (frame, active) => {
            model.start(0);
            render(model, key, 0x3548b8, frame / steps, active);
            const top = Math.round(model.base - 0.33 * model.px);
            return Array.from(model.depth.subarray(top * model.side), Number.isFinite);
        };
        const down = silhouette(0, true);
        const up = silhouette(6, true);
        assert.ok(up.filter((pixel, i) => pixel !== down[i]).length > 20, key);
        assert.deepEqual(silhouette(0, false), silhouette(6, false));
    }
});

test('Camera zoom shares poses within a resolution and preserves their ground anchor', () => {
    const figures = new Locomotion();
    for (const model of [figures.model, figures.distant]) {
        // Stand in for the DOM canvas without skipping the geometry or rasterizer.
        model.finish = () => ({
            canvas: { width: model.r - model.l + 1, height: model.b - model.t + 1 },
            x: (model.l - model.center - 0.5) / model.px,
            y: (model.t - model.base - 0.5) / model.px
        });
    }
    const pose = { heading: 2, frame: 4 };
    const get = (scale, frame = pose.frame) => figures.get('scout', 0xbbaaf2, { ...pose, frame }, scale);
    const near = get(72),
        far = get(5);
    assert.ok(near.canvas.height > far.canvas.height);
    assert.equal(near, get(26));
    assert.equal(far, get(8));
    assert.notEqual(near, get(72, 10));
    assert.ok(Math.abs(near.x - far.x) < 0.05);
    assert.ok(Math.abs(near.y - far.y) < 0.05);
});
