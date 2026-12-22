// Orthographic depth renderer for the articulated figures. x points forward,
// y to the character's right, z up. Geometry stays in ground units.
import { directions } from './gait.js';

const COS = Math.sqrt(0.75);
const fillLight = 0.56;

export function shade(color, factor) {
    const channel = (n) => Math.min(255, Math.round((n & 255) * factor));
    return (channel(color >> 16) << 16) | (channel(color >> 8) << 8) | channel(color);
}

export class Miniature {
    constructor(resolution = 62) {
        this.px = resolution;
        this.side = 4 * resolution;
        this.center = this.side / 2;
        this.base = 3 * resolution;
        this.depth = new Float32Array(this.side ** 2);
        this.rgb = new Uint32Array(this.side ** 2);
    }
    start(heading) {
        const angle = (heading * 2 * Math.PI) / directions;
        this.c = Math.cos(angle);
        this.s = Math.sin(angle);
        this.depth.fill(-Infinity);
        this.l = this.t = this.side;
        this.r = this.b = 0;
    }
    project([x, y, z]) {
        const v = x * this.s + y * this.c;
        return [
            this.center + this.px * (x * this.c - y * this.s),
            this.base + this.px * (0.5 * v - COS * z),
            this.px * (COS * v + 0.5 * z)
        ];
    }
    bounds(left, top, right, bottom) {
        this.l = Math.min(this.l, left);
        this.t = Math.min(this.t, top);
        this.r = Math.max(this.r, right);
        this.b = Math.max(this.b, bottom);
    }
    pixel(i, z, nx, ny, nz, color) {
        if (z <= this.depth[i]) return;
        this.depth[i] = z;
        const light = Math.max(0, (-0.53 * nx - 0.73 * ny + 0.43 * nz) / Math.sqrt(nx * nx + ny * ny + nz * nz));
        const v = fillLight + 0.66 * light;
        const r = Math.min(255, (color >> 16) * v),
            g = Math.min(255, ((color >> 8) & 255) * v),
            b = Math.min(255, (color & 255) * (v * 0.88 + 0.12));
        this.rgb[i] = (r << 16) | (g << 8) | b;
    }
    // Project the covariance of a 3D ellipsoid, then intersect a camera
    // ray at each pixel. Depth gradients give the visible surface normal.
    oval(point, rx, ry, rz, color) {
        const [cx, cy, cz] = this.project(point);
        const x = (rx * this.px) ** 2,
            y = (ry * this.px) ** 2,
            z = (rz * this.px) ** 2;
        const c = this.c,
            s = this.s,
            V = s * s * x + c * c * y,
            D = s * c * (x - y);
        const xx = c * c * x + s * s * y,
            yy = 0.25 * V + 0.75 * z,
            xy = 0.5 * D;
        const zx = COS * D,
            zy = 0.5 * COS * (V - z);
        const det = xx * yy - xy * xy;
        const a = yy / det,
            b = -xy / det,
            d = xx / det;
        const ax = zx * a + zy * b,
            ay = zx * b + zy * d,
            depth = Math.sqrt((x * y * z) / det);
        const w = Math.sqrt(xx),
            h = Math.sqrt(yy);
        const l = Math.max(0, Math.ceil(cx - w)),
            r = Math.min(this.side - 1, Math.floor(cx + w));
        const t = Math.max(0, Math.ceil(cy - h)),
            bt = Math.min(this.side - 1, Math.floor(cy + h));
        this.bounds(l, t, r, bt);
        for (let j = t; j <= bt; j++) {
            const v = j - cy;
            for (let i = l; i <= r; i++) {
                const u = i - cx,
                    gu = a * u + b * v,
                    gv = b * u + d * v;
                const f = 1 - u * gu - v * gv;
                if (f < 0) continue;
                const k = Math.sqrt(f);
                this.pixel(
                    j * this.side + i,
                    cz + u * ax + v * ay + depth * k,
                    gu * depth - ax * k,
                    gv * depth - ay * k,
                    k,
                    color
                );
            }
        }
    }
    // Capsule between joints, with round end caps.
    link(from, to, radius, color) {
        const [x, y, z] = this.project(from),
            [ex, ey, ez] = this.project(to);
        const dx = ex - x,
            dy = ey - y,
            dz = ez - z;
        const r = Math.max(0.56, radius * this.px),
            rr = r * r;
        const span = dx * dx + dy * dy;
        const l = Math.max(0, Math.ceil(Math.min(x, ex) - r)),
            right = Math.min(this.side - 1, Math.floor(Math.max(x, ex) + r));
        const t = Math.max(0, Math.ceil(Math.min(y, ey) - r)),
            bt = Math.min(this.side - 1, Math.floor(Math.max(y, ey) + r));
        this.bounds(l, t, right, bt);
        const slope = span > 1e-8 ? dz / Math.sqrt(span * (span + dz * dz)) : 0;
        for (let j = t; j <= bt; j++)
            for (let i = l; i <= right; i++) {
                const u = i - x,
                    v = j - y;
                let f = span > 1e-8 ? (u * dx + v * dy) / span : dz > 0 ? 1 : 0;
                const q = rr - (u - dx * f) ** 2 - (v - dy * f) ** 2;
                if (q < 0) continue;
                f = Math.max(0, Math.min(1, f + slope * Math.sqrt(q)));
                const nx = u - dx * f,
                    ny = v - dy * f,
                    h = rr - nx * nx - ny * ny;
                if (h < 0) continue;
                const nz = Math.sqrt(h);
                this.pixel(j * this.side + i, z + dz * f + nz, nx, ny, nz, color);
            }
    }
    finish() {
        const width = this.r - this.l + 1,
            height = this.b - this.t + 1;
        const image = new ImageData(width, height),
            arr = image.data;
        const side = this.side,
            depth = this.depth;
        for (let j = this.t, k = 0; j <= this.b; j++)
            for (let i = this.l; i <= this.r; i++, k += 4) {
                const index = j * side + i,
                    z = depth[index];
                if (z === -Infinity) continue;
                // Small creases and a fine silhouette keep the limbs legible at map zoom.
                const shadow =
                    (depth[index - 1] > z + 3) +
                    (depth[index + 1] > z + 3) +
                    (depth[index - side] > z + 3) +
                    (depth[index + side] > z + 3);
                const edge =
                    depth[index - 1] === -Infinity ||
                    depth[index + 1] === -Infinity ||
                    depth[index - side] === -Infinity ||
                    depth[index + side] === -Infinity;
                const gain = (edge ? 0.72 : 1) - 0.116 * shadow;
                const color = this.rgb[index];
                arr[k] = (color >> 16) * gain;
                arr[k + 1] = ((color >> 8) & 255) * gain;
                arr[k + 2] = (color & 255) * gain;
                arr[k + 3] = 255;
            }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').putImageData(image, 0, 0);
        return {
            canvas,
            x: (this.l - this.center - 0.5) / this.px,
            y: (this.t - this.base - 0.5) / this.px,
            w: width / this.px,
            h: height / this.px
        };
    }
}
