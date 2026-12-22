import { contact, joint, stride } from './gait.js';
import { shade } from './miniature.js';

const TAU = Math.PI * 2;
const leather = 0x66371f,
    boot = 0x502e20,
    hide = 0x9d6436,
    wood = 0xb37940,
    steel = 0xbac1c6,
    iron = 0x56545a,
    brass = 0xedb34f,
    skin = 0xe6a66f,
    hair = 0x533023,
    linen = 0xead6ac;

function between(a, b, u) {
    return a.map((v, i) => v + (b[i] - v) * u);
}

function leg(m, hip, phase, walk, length) {
    const [x, lift] = walk ? contact(phase, length, 0.145) : [Math.sign(hip[1]) * 0.062, 0];
    const ankle = [x, hip[1], 0.086 + lift];
    const knee = joint(hip, ankle, 0.39, 0.404);
    m.link(hip, knee, 0.092, 0x855235);
    m.link(knee, ankle, 0.058, 0x93603c);
    const top = between(ankle, knee, 0.65);
    m.link(ankle, top, 0.069, boot);
    m.link(top, between(ankle, knee, 0.57), 0.076, hide);
    const toe = [x + 0.109, ankle[1], 0.054 + lift];
    m.link([x - 0.02, ankle[1], 0.058 + lift], toe, 0.059, boot);
    m.oval([x + 0.065, ankle[1], 0.026 + lift], 0.128, 0.065, 0.022, 0x321f18);
}

function equipment(m, key, at, hand, team) {
    const [x, y, z] = hand;
    if (key === 'worker') {
        const cap = at(-0.26, 0.255, 0.628);
        m.link([x + 0.078, y, z - 0.086], cap, 0.023, wood);
        m.link([cap[0] - 0.043, cap[1], cap[2] + 0.055], [cap[0] + 0.06, cap[1], cap[2] - 0.064], 0.034, steel);
        m.oval([cap[0] - 0.07, cap[1], cap[2] - 0.062], 0.075, 0.026, 0.097, iron);
    } else if (key === 'archer') {
        const low = [x - 0.09, y, z - 0.57],
            high = [x - 0.07, y, z + 0.58];
        const pts = [
            low,
            [x + 0.065, y, z - 0.4],
            [x + 0.12, y, z - 0.15],
            hand,
            [x + 0.12, y, z + 0.15],
            [x + 0.065, y, z + 0.4],
            high
        ];
        for (let i = 1; i < pts.length; i++) m.link(pts[i - 1], pts[i], 0.021, wood);
        m.link(low, high, 0.007, linen);
        m.link(at(-0.159, 0.111, 0.15), at(-0.221, -0.096, 0.53), 0.08, hide);
        for (let i = 0; i < 4; i++) {
            const t = at(-0.245 + i * 0.032, -0.123, 0.76 - i * 0.023);
            m.link(at(-0.22, -0.096, 0.53), t, 0.01, wood);
            m.oval(t, 0.014, 0.028, 0.052, linen);
        }
    } else if (key === 'spear' || key === 'skirmisher') {
        const base = [x - 0.25, y, z - 0.67],
            top = [x + 0.36, y, z + 0.86];
        m.link(base, top, 0.018, wood);
        m.link(top, [x + 0.43, y, z + 1.015], 0.031, steel);
        const guard = at(0.18, -0.34, 0.2);
        m.oval(guard, 0.23, 0.041, 0.249, brass);
        m.oval([guard[0], guard[1] - 0.031, guard[2]], 0.205, 0.03, 0.225, team);
        m.oval([guard[0], guard[1] - 0.06, guard[2]], 0.074, 0.042, 0.074, steel);
    }
}

// The same articulated upper body is used on foot and in the saddle.
function torso(m, key, team, at, armSwing, riding) {
    const worker = key === 'worker',
        archer = key === 'archer';
    const dark = shade(team, 0.63),
        bright = shade(team, 1.22);
    const shirt = worker ? linen : archer ? leather : steel;
    const accent = worker ? hide : brass;
    m.oval(at(0, 0, 0.022), 0.165, 0.227, riding ? 0.139 : 0.2, dark);
    if (!riding) {
        m.oval(at(0, 0, -0.073), 0.171, 0.229, 0.077, accent);
        m.oval(at(0, 0, -0.047), 0.179, 0.233, 0.088, team);
    }
    m.oval(at(0.02, 0, 0.276), 0.175, 0.247, 0.251, team);
    m.oval(at(0.003, 0, 0.14), 0.176, 0.214, 0.066, boot);
    m.oval(at(0.175, 0, 0.14), 0.02, 0.049, 0.043, brass);
    m.oval(at(-0.031, 0.216, 0.102), 0.087, 0.052, 0.086, hide);
    m.link(at(0.14, -0.146, 0.453), at(0.16, 0.11, 0.191), 0.021, leather);
    m.link(at(-0.074, -0.171, 0.437), at(-0.118, 0.155, 0.184), 0.024, leather);
    for (const side of [-1, 1]) {
        const swing = side * armSwing;
        const shoulder = at(0.035 + swing * 0.19, side * 0.207, 0.421);
        let elbow = at(-0.015 + swing * 0.56, side * 0.265, 0.186);
        let hand = at(0.13 + swing, side * 0.269, -0.019 + Math.abs(swing) * 0.47);
        if (riding) {
            elbow = at(0.088, side * 0.286, 0.167);
            hand = at(0.34, side * 0.11, 0.23);
        } else if (side === 1) {
            if (worker) {
                elbow = at(0.237 + swing * 0.32, 0.276, 0.214);
                hand = at(0.218 + swing * 0.24, 0.24, 0.427 + swing * 0.1);
            } else {
                elbow = at(0.035 + swing * 0.23, 0.293, 0.165);
                hand = at(0.304 + swing * 0.32, 0.282, 0.242 + swing * 0.1);
            }
            equipment(m, key, at, hand, team);
        }
        m.link(shoulder, elbow, 0.081, shirt);
        m.oval(shoulder, 0.102, 0.091, 0.102, worker ? linen : bright);
        m.link(elbow, hand, 0.055, skin);
        m.link(between(elbow, hand, 0.38), between(elbow, hand, 0.78), 0.061, leather);
        m.oval(hand, 0.056, 0.055, 0.064, skin);
    }
    m.oval(at(0.044, 0, 0.497), 0.105, 0.125, 0.11, dark);
    m.oval(at(0.067, 0, 0.637), 0.139, 0.14, 0.166, hair);
    m.oval(at(0.117, 0, 0.612), 0.113, 0.123, 0.144, skin);
    m.oval(at(0.227, 0, 0.6), 0.027, 0.023, 0.032, skin);
    m.oval(at(0.153, 0, 0.536), 0.083, 0.112, 0.065, hair);
    for (const side of [-1, 1]) {
        m.oval(at(0.123, 0.117 * side, 0.61), 0.033, 0.026, 0.045, skin);
        m.oval(at(0.209, 0.065 * side, 0.633), 0.014, 0.016, 0.012, 0x291e1a);
    }
    if (worker) {
        m.oval(at(0.055, 0, 0.72), 0.247, 0.233, 0.036, 0xe9b560);
        m.oval(at(0.055, 0, 0.751), 0.141, 0.135, 0.108, 0xd39844);
        m.oval(at(0.055, 0, 0.763), 0.144, 0.137, 0.025, leather);
    } else if (archer) {
        m.oval(at(0.012, 0, 0.695), 0.18, 0.164, 0.174, dark);
        m.oval(at(0.083, 0, 0.751), 0.155, 0.162, 0.09, team);
        m.oval(at(-0.107, 0, 0.655), 0.09, 0.135, 0.149, team);
    } else {
        m.oval(at(0.064, 0, 0.708), 0.16, 0.155, 0.152, steel);
        m.oval(at(0.066, 0, 0.693), 0.174, 0.17, 0.035, iron);
        m.oval(at(0.066, 0, 0.717), 0.167, 0.165, 0.025, brass);
        m.oval(at(0.056, 0, 0.844), 0.043, 0.044, 0.036, iron);
        if (riding) m.link(at(0.04, 0, 0.86), at(-0.161, 0, 0.928), 0.044, bright);
    }
}

export function pedestrian(m, key, team, t, active) {
    const wave = active ? Math.cos(TAU * (t - 0.027)) : 0;
    const pelvis = 0.835 - (active ? 0.029 * Math.cos(TAU * 2 * t) : 0);
    const sway = active ? 0.027 * Math.sin(TAU * t) : 0;
    for (const side of [-1, 1]) {
        const hip = [side * 0.038 * wave, side * 0.107, pelvis];
        leg(m, hip, t + (side === 1 ? 0 : 0.5), active, stride(key));
    }
    const at = (x, y, z) => [x + z * (active ? 0.113 : 0.047), y + sway, z + pelvis];
    torso(m, key, team, at, -wave * 0.239, false);
}

export function rider(m, key, team, seat, t, active) {
    const lift = active ? 0.041 * Math.sin(2 * TAU * (t - 0.08)) : 0;
    const at = (x, y, z) => [x + z * 0.17 - 0.055, y, seat + lift + z];
    for (const side of [-1, 1]) {
        const knee = at(0.223, 0.247 * side, -0.267),
            heel = at(0.111, 0.274 * side, -0.563);
        m.link(at(0, side * 0.143, 0), knee, 0.092, leather);
        m.link(knee, heel, 0.077, boot);
        m.link(heel, at(0.229, 0.274 * side, -0.568), 0.055, boot);
        m.link(at(0.015, 0.254 * side, -0.121), at(0.167, 0.301 * side, -0.61), 0.013, hide);
        m.link(at(0.112, 0.301 * side, -0.61), at(0.23, 0.301 * side, -0.61), 0.018, steel);
        m.link(at(0.34, 0.11 * side, 0.23), at(0.92, 0.1 * side, -0.046), 0.011, leather);
    }
    torso(m, key, team, at, 0, true);
    if (key === 'scout') {
        m.link(at(-0.21, 0.12, -0.15), at(-0.29, 0.12, 1.11), 0.017, wood);
        for (let i = 0; i < 9; i++) {
            const d = i / 8;
            const y = 0.12 + 0.05 * Math.sin(8 * d - TAU * t);
            m.link(
                at(-0.29 - d * 0.401, y, 1.07 - d * 0.1),
                at(-0.29 - d * 0.401, y, 0.86 + d * 0.08),
                0.032,
                team
            );
        }
    }
}
