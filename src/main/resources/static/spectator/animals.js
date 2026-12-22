import { contact, joint, stride } from './gait.js';
import { rider } from './people.js';
import { shade } from './miniature.js';

const TAU = Math.PI * 2;
const hoof = 0x37261e,
    ivory = 0xffeed2,
    black = 0x291e1a;
// Half length and radii of the barrel, withers height, coat and mane.
const anatomy = {
    scout: [0.55, 0.222, 0.257, 0.834, 0xa8592c, 0x411f15],
    knight: [0.55, 0.229, 0.257, 0.834, 0xaca89e, 0x3c3934],
    horse: [0.55, 0.222, 0.257, 0.834, 0x9e5226, 0x432016],
    zebra: [0.5, 0.195, 0.232, 0.75, 0xe9ddd0, 0x26211c],
    goat: [0.303, 0.135, 0.151, 0.428, 0xede0c4, 0xba9c72],
    sheep: [0.339, 0.179, 0.187, 0.412, 0xf2e5d7, 0x523830],
    rhino: [0.625, 0.323, 0.325, 0.624, 0x988b81, 0x51443b],
    lion: [0.449, 0.173, 0.183, 0.48, 0xce9041, 0x764421],
    boar: [0.398, 0.216, 0.233, 0.458, 0x815b3a, 0x49301e],
    deer: [0.413, 0.156, 0.174, 0.67, 0xbb7840, 0x543921]
};
const equines = new Set(['scout', 'knight', 'horse', 'zebra']);

function foot(m, x, y, z, thick, phase, cycle, move, front, coat) {
    const [u, h] = move ? contact(phase, cycle, cycle * 0.117, 0.48) : [(front ? 1 : -1) * 0.025, 0];
    const ankle = [x + u, y, thick * 0.68 + h];
    const hip = [x, y, z];
    const shin = Math.hypot(z - thick * 0.68, cycle * 0.244);
    const color = shade(coat, 0.85);
    if (front) {
        const wrist = joint(hip, ankle, shin * 0.5, shin * 0.5);
        // Locked on contact, flexed on the return stroke.
        wrist[0] = x + u * 0.48 + (wrist[0] - x - u * 0.48) * Math.min(1, (h * 6) / cycle);
        m.link(hip, wrist, thick * 0.81, coat);
        m.link(wrist, ankle, thick * 0.56, color);
        m.oval(wrist, thick * 0.82, thick * 0.73, thick * 0.87, coat);
    } else {
        const hock = [x + u * 0.55 - thick * 1.52, y, ankle[2] + (z - ankle[2]) * 0.37];
        const stifle = joint(hip, hock, shin * 0.385, shin * 0.34);
        m.link(hip, stifle, thick * 1.25, coat);
        m.link(stifle, hock, thick * 0.81, coat);
        m.link(hock, ankle, thick * 0.57, color);
    }
    m.oval([ankle[0] + thick * 0.22, y, h + thick * 0.58], thick * 0.95, thick * 0.75, thick * 0.58, hoof);
}

export function quadruped(m, key, team, t, active) {
    const [len, width, radius, base, coat, mane] = anatomy[key];
    const cycle = stride(key),
        mounted = key === 'scout' || key === 'knight';
    const tall = equines.has(key) || key === 'deer';
    const thick = key === 'rhino' ? 0.102 : key === 'boar' ? 0.063 : len * 0.123;
    const wave = active ? Math.sin(TAU * t) : 0;
    const z = base + (active ? 0.052 * base * Math.cos(TAU * 2 * t) : 0);
    for (const side of [-1, 1]) {
        for (const front of [true, false]) {
            const x = (front ? 0.66 : -0.69) * len;
            const y = width * 0.65 * side;
            const phase = t + ((side === 1) === front ? 0 : 0.5);
            foot(m, x, y, base * 0.91, thick, phase, cycle, active, front, coat);
            m.oval([x, y * 0.82, z - 0.039], len * (front ? 0.277 : 0.32), width * 0.59, radius * 1.06, coat);
        }
    }
    m.oval([0, 0, z], len * 1.066, width, radius, coat);
    m.oval([-0.66 * len, 0, z], len * 0.417, width * 0.97, radius * 1.03, coat);
    const tail = [-len * 1.44, 0.073 * wave, base * (key === 'lion' ? 0.7 : 0.21)];
    m.link([-len, 0, z + 0.045], tail, key === 'lion' ? 0.018 : thick * 0.69, mane);
    m.oval(tail, thick * 0.8, thick * 0.73, thick * 1.6, mane);
    const hx = len * (tall ? 1.36 : 1.235),
        hz = z + base * (tall ? 0.552 : key === 'goat' ? 0.39 : 0.109) + wave * 0.025;
    const head = [hx, 0, hz];
    const size = len * 0.31;
    m.link([len * 0.59, 0, z + 0.06], head, width * 0.71, coat);
    m.link([len * 0.45, 0, z + radius * 0.8], [hx - size * 0.51, 0, hz + size * 0.36], width * 0.32, mane);
    if (key === 'lion') m.oval([len, 0, hz], 0.245, 0.23, 0.262, mane);
    const face = key === 'sheep' ? mane : coat;
    m.oval(head, size * 1.08, size * 0.8, size * 0.954, face);
    const nose = [hx + size * 1.23, 0, hz - size * (tall ? 0.76 : 0.36)];
    m.link(head, nose, size * 0.667, face);
    m.oval(nose, size * 0.681, size * 0.69, size * 0.545, shade(face, 0.62));
    for (const side of [-1, 1]) {
        m.oval([hx + size * 0.54, side * size * 0.702, hz + size * 0.15], 0.023, 0.014, 0.026, black);
        m.link(
            [hx - size * 0.14, side * size * 0.43, hz + size * 0.57],
            [hx - size * 0.27, side * size * 0.58, hz + size * 1.26],
            size * 0.202,
            face
        );
        if (key === 'deer' || key === 'goat') {
            const horn = [hx - size, side * size * 0.71, hz + size * 1.78];
            m.link([hx, side * size * 0.39, hz + size * 0.72], horn, 0.019, hoof);
            if (key === 'deer') m.link(horn, [hx - size * 1.1, side * size, hz + size * 2.35], 0.015, ivory);
        }
    }
    if (key === 'rhino') m.link(nose, [nose[0] + 0.087, 0, nose[2] + 0.298], 0.049, ivory);
    if (key === 'zebra') {
        for (let i = -4; i <= 4; i++) {
            const x = i * 0.108;
            for (const side of [-1, 1]) {
                const a = [x, 0, z + radius * Math.sqrt(1 - (x / len) ** 2)];
                const b = [x - 0.036, side * width * Math.sqrt(1 - (x / len) ** 2), z];
                const mid = [x - 0.02, b[1] * 0.75, z + (a[2] - z) * 0.74];
                m.link(a, mid, 0.029, black);
                m.link(mid, b, 0.028, black);
            }
        }
    }
    if (mounted) {
        for (const side of [-1, 1]) {
            m.link([hx, 0.127 * side, hz + 0.09], [nose[0], 0.118 * side, nose[2]], 0.019, hoof);
            m.link(
                [hx - 0.025, 0.129 * side, hz - 0.047],
                [hx + 0.059, 0.129 * side, hz + 0.13],
                0.017,
                0xdda456
            );
            m.oval([-0.085, 0.204 * side, z + 0.069], 0.255, 0.049, 0.18, team);
            m.link([-0.08, 0.237 * side, z - 0.1], [-0.08, 0.215 * side, z + 0.19], 0.029, hoof);
        }
        m.oval([-0.062, 0, z + 0.222], 0.263, 0.265, 0.083, hoof);
        rider(m, key, team, z + 0.32, t, active);
    }
}

export function bird(m, key, t, active) {
    const wave = active ? Math.sin(t * TAU) : 0;
    if (key === 'ostrich') {
        const z = 0.64 + wave * wave * 0.042;
        for (const side of [-1, 1]) {
            const [x, h] = active ? contact(t + (side === 1 ? 0.5 : 0), stride(key), 0.172) : [0, 0];
            const hip = [0, 0.075 * side, z],
                foot = [x, 0.075 * side, h + 0.024];
            const knee = joint(hip, foot, 0.361, 0.358, -1);
            m.link(hip, knee, 0.038, 0x93644b);
            m.link(knee, foot, 0.022, 0xd18c66);
            m.link(foot, [x + 0.122, foot[1], foot[2]], 0.021, 0x72533e);
        }
        m.oval([0, 0, z], 0.325, 0.154, 0.196, black);
        m.oval([-0.29, 0, z + 0.045], 0.126, 0.133, 0.085, ivory);
        m.link([0.242, 0, z], [0.325, 0, z + 0.484], 0.049, 0xb98562);
        m.oval([0.341, 0, z + 0.47], 0.091, 0.066, 0.079, 0xcf9977);
        m.link([0.36, 0, z + 0.47], [0.499, 0, z + 0.45], 0.028, 0xdfab6d);
    } else {
        const white = key === 'stork',
            plumage = white ? ivory : 0x654b3e;
        const height = 1.13 + wave * 0.039;
        m.oval([0, 0, height], 0.282, 0.086, 0.092, plumage);
        m.link([0.18, 0, height], [0.36, 0, height + 0.075], 0.052, plumage);
        m.link([0.36, 0, height + 0.075], [0.52, 0, height + 0.035], 0.02, white ? 0xda6526 : ivory);
        for (const side of [-1, 1])
            for (let i = 0; i < 6; i++) {
                const x = 0.114 - i * 0.046;
                m.link([x, 0, height], [x - 0.048, side * 0.37, height + wave * 0.18], 0.054, plumage);
                m.link(
                    [x - 0.048, side * 0.37, height + wave * 0.18],
                    [x - 0.106 - i * 0.025, side * (0.694 - i * 0.03), height + wave * 0.411 - 0.031 * i],
                    0.033,
                    black
                );
            }
    }
}
