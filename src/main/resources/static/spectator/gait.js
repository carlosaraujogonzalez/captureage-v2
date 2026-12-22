// Map x,y axes are at 45 degrees to the horizontal. Measure a cycle on the
// ground plane, before the camera shortens the depth direction by one half.
export const directions = 16;
export const steps = 24;
const TAU = Math.PI * 2;
const strideLengths = {
    worker: 1.26,
    archer: 1.26,
    skirmisher: 1.26,
    spear: 1.26,
    horse: 1.82,
    scout: 1.82,
    knight: 1.82,
    zebra: 1.55,
    goat: 0.82,
    sheep: 0.82,
    boar: 1.06,
    deer: 1.26,
    rhino: 1.4,
    lion: 1.22,
    ostrich: 1.22,
    stork: 1.86,
    vulture: 2.24
};
export function stride(key) {
    return strideLengths[key];
}

export function linkMotion(obj, prev, dt) {
    if (obj.kind !== 70) return;
    const same = prev?.kind === 70 && prev.id === obj.id && prev.owner === obj.owner && prev.ref === obj.ref;
    obj.travel = same ? prev.travel : 0;
    obj.heading = same ? prev.heading : obj.id & 1 ? 7 : 1;
    obj.segment = 0;
    if (!same || dt <= 0 || dt >= 2500) return;
    const dx = obj.x - prev.x,
        dy = obj.y - prev.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || distance > 3) return;
    obj.segment = distance * Math.SQRT2;
    obj.travel += obj.segment;
    const direction = (Math.atan2(dx + dy, dx - dy) * directions) / TAU;
    const turn = ((direction - obj.heading + directions * 1.5) % directions) - directions / 2;
    // Avoid flicker at sector edges due to quantized map coordinates.
    if (!prev.travel || Math.abs(turn) > 0.63) obj.heading = (Math.round(direction) + directions) % directions;
}

// A pose is a pure query: no animation timer or mutable playback history.
export function poseAt(key, o, state) {
    const cycle = stride(key);
    if (!cycle || o.travel === undefined) return null;
    const next = state.next?.get(o.id);
    if (!next?.segment || !state.interpolating) return { heading: o.heading, frame: -1 };
    const distance = o.travel + state.fraction * next.segment;
    const progress = distance / cycle + (o.id >>> 0) * 0.61803398875;
    return { heading: next.heading, frame: Math.floor((progress % 1) * steps) };
}

// The supporting foot moves back in body space at ground speed. During the
// swing, a smooth curve brings it forward, with zero impact speed on landing.
export function contact(phase, length, lift, stance = 0.55) {
    const t = phase - Math.floor(phase);
    if (t < stance) return [(stance / 2 - t) * length, 0];
    const u = (t - stance) / (1 - stance);
    return [length * (stance / 2 - t + u * u * (3 - 2 * u)), lift * Math.sin(Math.PI * u) ** 2];
}

// Two-bone inverse kinematics in a vertical plane. Positive bend points
// a knee forward. A negative bend is used for a backward-facing hock.
export function joint(hip, foot, upper, lower, bend = 1) {
    const dx = foot[0] - hip[0],
        dz = foot[2] - hip[2];
    const d = Math.hypot(dx, dz) || 0.00001;
    const along = (upper * upper - lower * lower + d * d) / (2 * d);
    const height = bend * Math.sqrt(Math.max(0, upper * upper - along * along));
    return [
        hip[0] + (along * dx - height * dz) / d,
        (hip[1] + foot[1]) / 2,
        hip[2] + (along * dz + height * dx) / d
    ];
}
