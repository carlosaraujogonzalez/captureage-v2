import { steps, poseAt } from './gait.js';
import { Miniature } from './miniature.js';
import { quadruped, bird } from './animals.js';
import { pedestrian } from './people.js';

const infantry = new Set(['worker', 'archer', 'spear', 'skirmisher']);
const birds = new Set(['ostrich', 'vulture', 'stork']);
const memoryLimit = 24 * 1024 * 1024;
const entryLimit = 2200;

// Both resolutions use the exact same geometry and phase. Avoid computing
// full-size rasters for the hundreds of tiny figures in the map overview.
export class Locomotion {
    constructor() {
        this.model = new Miniature();
        this.distant = new Miniature(22);
        this.cache = new Map();
        this.memory = 0;
    }
    get(key, team, pose, scale = Infinity) {
        const model = scale < 14 ? this.distant : this.model;
        const id = [key, team, pose.heading, pose.frame, model.px].join('/');
        let result = this.cache.get(id);
        if (result) {
            this.cache.delete(id);
            this.cache.set(id, result);
            return result;
        }
        const t = pose.frame < 0 ? 0 : pose.frame / steps;
        model.start(pose.heading);
        if (infantry.has(key)) pedestrian(model, key, team, t, pose.frame >= 0);
        else if (birds.has(key)) bird(model, key, t, pose.frame >= 0);
        else quadruped(model, key, team, t, pose.frame >= 0);
        result = model.finish();
        result.bytes = result.canvas.width * result.canvas.height * 4;
        this.cache.set(id, result);
        this.memory += result.bytes;
        while (this.memory > memoryLimit || this.cache.size > entryLimit) {
            const oldest = this.cache.keys().next().value;
            const entry = this.cache.get(oldest);
            this.memory -= entry.bytes;
            this.cache.delete(oldest);
        }
        return result;
    }
    draw(g, o, key, state, x, y, k, color) {
        const pose = poseAt(key, o, state);
        if (!pose) return false;
        const team = o.owner ? parseInt(color.slice(1), 16) : 0;
        const sprite = this.get(key, team, pose, k);
        const human = infantry.has(key);
        const r = k * (human ? 0.337 : key === 'goat' ? 0.315 : 0.622);
        if (key !== 'stork' && key !== 'vulture') {
            g.fillStyle = '#1f180e66';
            g.beginPath();
            g.ellipse(x + r * 0.16, y, r, r * 0.44, 0, 0, Math.PI * 2);
            g.fill();
        }
        if (team && key !== 'goat' && key !== 'sheep') {
            g.strokeStyle = color;
            g.lineWidth = Math.max(1, k * 0.039);
            g.beginPath();
            g.ellipse(x, y, r, r * 0.41, 0, 0, Math.PI * 2);
            g.stroke();
        }
        g.drawImage(sprite.canvas, x + sprite.x * k, y + sprite.y * k, sprite.w * k, sprite.h * k);
        return true;
    }
}
