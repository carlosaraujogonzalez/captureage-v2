// Original schematic artwork. No graphics from the game or CaptureAge are distributed.
export const palette = ['#4f9fff', '#f36b54', '#6acc78', '#f8c64d', '#36d8d0', '#d588ee', '#d7dce5', '#ff8e46'];
export const colorOf = (p) => palette[p.color] || palette[(p.id - 1) % 8];
const names = {
    4: 'Arquero',
    7: 'Guerrillero',
    12: 'Cuartel',
    49: 'Taller de maquinaria',
    50: 'Granja',
    68: 'Molino',
    38: 'Caballero',
    70: 'Casa',
    72: 'Empalizada',
    82: 'Castillo',
    83: 'Aldeano',
    84: 'Mercado',
    87: 'Galería de tiro',
    93: 'Lancero',
    101: 'Establo',
    103: 'Herrería',
    109: 'Centro urbano',
    117: 'Muralla',
    209: 'Universidad',
    279: 'Escorpión',
    280: 'Mangana',
    285: 'Reliquia',
    448: 'Explorador',
    562: 'Campamento maderero',
    584: 'Campamento minero',
    621: 'Centro urbano',
    10: 'Galería de tiro',
    18: 'Herrería',
    86: 'Establo',
    48: 'Jabalí',
    65: 'Ciervo',
    884: 'Caballo salvaje',
    917: 'Buitre',
    1019: 'Cebra',
    1026: 'Avestruz',
    1028: 'Cigüeña',
    1029: 'León',
    1060: 'Cabra',
    1139: 'Rinoceronte'
};
export function label(o) {
    return (
        { 15: 'Árbol', 7: 'Arbusto', 8: 'Piedra', 32: 'Oro' }[o.kind] ||
        names[o.unit] ||
        names[o.ref] ||
        (o.kind === 70 ? (o.owner ? 'Unidad' : 'Fauna') : 'Edificio') + ' #' + o.ref
    );
}

function random(seed) {
    let v = seed;
    return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function terrain(match, grass) {
    const { size, terrain, elevation } = match;
    const c = document.createElement('canvas'),
        g = c.getContext('2d');
    const scale = Math.min(19, Math.floor(2304 / size));
    c.width = c.height = size * scale;
    const img = g.createImageData(c.width, c.height),
        pixels = img.data,
        rand = random(442);
    const colors = Array.from(terrain, (t) => {
        if ([1, 4, 15, 22, 23, 28].includes(t)) return [60, 119, 131];
        if ([10, 12, 13, 20, 21, 48, 110].includes(t)) return [85, 107, 58];
        if ([2, 25, 32, 41].includes(t)) return [179, 150, 87];
        return [135, 159, 78];
    });
    // Retain the match grid, blending the open grass texture into land tiles only.
    let texture;
    if (grass) {
        const sample = document.createElement('canvas');
        sample.width = sample.height = 512;
        const ctx = sample.getContext('2d');
        ctx.drawImage(grass, 0, 0, 512, 512);
        texture = ctx.getImageData(0, 0, 512, 512).data;
    }
    const grain = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
    function noise(x, y) {
        const i = Math.floor(x),
            j = Math.floor(y),
            k = i + 256 * j;
        x -= i;
        y -= j;
        return (
            ((1 - x) * grain[k & 65535] + x * grain[(k + 1) & 65535]) * (1 - y) +
            ((1 - x) * grain[(k + 256) & 65535] + x * grain[(k + 257) & 65535]) * y
        );
    }
    for (let y = 0, d = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++, d += 4) {
            const i = Math.floor(y / scale) * size + Math.floor(x / scale),
                rgb = colors[i];
            let shade =
                17 * noise(x / 7, y / 7) +
                52 * noise(x / 76, y / 76) +
                20 * noise(x / 26, y / 26) +
                (rand() - 0.5) * 25 +
                elevation[i] * 4;
            let dust = Math.max(0, noise(x / 42 + 37, y / 50)) * 80;
            if (texture && rgb[2] < 100) {
                const t = ((y & 511) * 512 + (x & 511)) * 4;
                const m = (((y * 2 + 71) & 511) * 512 + ((x * 2 + 10) & 511)) * 4;
                shade += (texture[t + 1] - 120) * 0.75 + (texture[m + 1] - 125) * 0.34;
                dust += Math.max(0, noise(x / 109, y / 114) - 0.13) * 76;
            }
            pixels[d] = rgb[0] + shade + dust;
            pixels[d + 1] = rgb[1] + shade + dust * 0.25;
            pixels[d + 2] = rgb[2] + shade * 0.6 + dust * 0.37;
            pixels[d + 3] = 255;
        }
    g.putImageData(img, 0, 0);
    return c;
}

function drawSprite(o, color, variant) {
    const c = document.createElement('canvas'),
        g = c.getContext('2d'),
        r = random(variant + 56);
    const { kind, ref } = o;
    const building = Math.abs(kind) === 80,
        tc = [109, 82, 621].includes(ref);
    const span = building ? 288 : 112;
    c.width = span;
    c.height = span;
    g.translate(span / 2, span * 0.65);
    const ink = '#302a23';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    function poly(fill, pts, stroke = ink, line = 1.3) {
        g.beginPath();
        g.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        if (stroke) {
            g.strokeStyle = stroke;
            g.lineWidth = line;
            g.stroke();
        }
    }
    function oval(fill, x, y, a, b) {
        g.fillStyle = fill;
        g.beginPath();
        g.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
        g.fill();
    }
    function stroke(fill, x, y, a, b, n = 1.6) {
        g.strokeStyle = fill;
        g.lineWidth = n;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(a, b);
        g.stroke();
    }
    function diamond(fill, x, y, w, stroke = null) {
        poly(fill, [x - w, y, x, y - w * 0.5, x + w, y, x, y + w * 0.5], stroke);
    }
    const shadow = '#1c271c60';
    if (kind === 15) {
        const height = 35 + 20 * r(),
            w = 13 + 6 * r();
        oval(shadow, 6, 1, w + 5, 7);
        stroke('#392817', 0, 1, 1, -17, 5);
        for (let i = 0; i < 5; i++) {
            const size = w * (1 - 0.15 * i),
                y = -8 - (i * (height - 20)) / 4;
            poly(
                ['#172f20', '#1e4429', '#2b5330', '#416636', '#63833c'][i],
                [
                    -size,
                    y,
                    -size * 0.5,
                    y - 7,
                    0,
                    y - 18,
                    size,
                    y - 1,
                    size * 0.32,
                    y - 2,
                    0,
                    y + 3,
                    -size * 0.5,
                    y
                ],
                '#173622',
                0.8
            );
            poly('#172c267a', [1, y - 15, size, y - 1, 2, y + 2], null);
            for (let j = 0; j < 12; j++) {
                const x = (r() * 2 - 1) * size * 0.83;
                stroke(x < 0 ? '#abbe5848' : '#092e2770', x, y - r() * 6, x - 1, y + 1, 1.3);
            }
        }
    } else if ([32, 8, 7].includes(kind)) {
        oval(shadow, 1, 1, 22, 9);
        const gold = kind === 32;
        for (let j = 0; j < 9; j++) {
            const x = r() * 28 - 14,
                y = j - 6;
            if (kind === 7) {
                oval('#385321', x, y - 4, 9, 7);
                oval('#698636', x - 3, y - 6, 5, 4);
                oval('#e27751', x, y - 5, 2, 2);
            } else {
                poly(
                    gold ? '#c08327' : '#827c71',
                    [x - 9, y, x - 5, y - 8, x + 4, y - 11, x + 10, y - 2, x + 3, y + 3],
                    '#4a4234'
                );
                poly(
                    gold ? '#ffdb64' : '#d6d1bc',
                    [x - 8, y - 2, x - 4, y - 8, x + 4, y - 10, x + 6, y - 6, x - 1, y - 2],
                    null
                );
            }
        }
    } else if (building) {
        const w = tc ? 105 : [72, 117].includes(ref) ? 25 : [70, 562, 584].includes(ref) ? 47 : 74;
        diamond(shadow, 4, 3, w + 4);
        diamond('#967a4b', 0, 0, w, '#5b472e');
        if (kind < 0 || ref === 50) {
            for (let i = -0.89; i < 0.96; i += 0.15) {
                const y = ((1 - Math.abs(i)) * w) / 2;
                stroke(ref === 50 ? '#d4ba57' : '#634626', i * w, -y, i * w, y, 3);
            }
            if (kind < 0)
                for (const [x, y] of [
                    [-w, 0],
                    [w, 0],
                    [0, w / 2],
                    [0, -w / 2]
                ])
                    stroke('#493827', x, y, x, y - 18, 3);
        } else {
            function house(x, y, w, h, tower = false) {
                const b = y - h,
                    top = b - w * 0.6;
                poly('#d5b986', [x - w, y, x, y + w * 0.5, x, b + w * 0.5, x - w, b]);
                poly('#887053', [x + w, y, x, y + w * 0.5, x, b + w * 0.5, x + w, b]);
                for (const i of [-0.8, -0.25, 0.25, 0.8]) {
                    const a = x + i * w,
                        k = y + (1 - Math.abs(i)) * w * 0.5;
                    stroke('#685135', a, k, a, k - h, 2);
                    stroke('#393024', a + 3, k - h * 0.65, a + 3, k - h * 0.43, 3);
                }
                stroke(ink, x - w * 0.5, y + w * 0.25, x - w * 0.5, y + w * 0.25 - h * 0.35, w * 0.24);
                const side = tower ? 0.9 : 0.58,
                    peak = top - (tower ? w * 0.4 : 0);
                poly('#b56038', [x - w - 3, b, x, b + w * side, x + w + 3, b, x, peak]);
                poly('#6a352d', [x, b + w * side, x + w + 3, b, x, peak]);
                for (let i = 1; i <= 5; i++) {
                    const u = i / 6;
                    stroke(
                        '#eb985b99',
                        x - w * u,
                        peak + (b - peak) * u,
                        x,
                        peak + (b + w * side - peak) * u,
                        1.6
                    );
                }
                stroke(color, x - w - 1, b, x, b + w * side, 4);
                stroke(color, x, b + w * side, x + w + 1, b, 4);
                return peak;
            }
            if (tc) {
                house(-39, -6, 32, 37);
                house(39, -6, 32, 37);
                house(0, -12, 40, 55, true);
                house(0, 18, 35, 32);
                if (ref === 82) for (const x of [-55, 55]) house(x, 7, 18, 50, true);
            } else if ([72, 117].includes(ref)) {
                for (let i = -3; i <= 3; i++)
                    stroke(i % 2 ? '#634732' : '#956a40', i * 6, 7 - Math.abs(i) * 2, i * 6, -25, 6);
                stroke(color, -17, -15, 17, -15, 3);
            } else {
                house(0, 3, w * 0.73, w * 0.5);
                if (ref === 68) {
                    stroke('#f6dea4', -29, -66, 31, -13, 5);
                    stroke('#f6dea4', -29, -13, 31, -66, 5);
                }
            }
        }
        if (![72, 117, 50].includes(ref)) {
            const y = kind < 0 ? -28 : tc ? -130 : -w * 1.13;
            stroke(ink, 0, y, 0, y + 39, 2.4);
            poly(color, [0, y, 25, y + 3, 19, y + 10, 25, y + 15, 0, y + 12]);
        }
    } else if (ref === 285) {
        diamond('#ffcb58', 0, -8, 14, ink);
        stroke('#fff3bc', 0, -7, 0, -31, 5);
        stroke('#fff3bc', -5, -24, 5, -24, 4);
    } else if (!o.owner || [705, 1060].includes(ref)) {
        oval(shadow, 0, 1, 11, 5);
        oval(ref === 884 ? '#634335' : '#eee1b9', 0, -6, 9, 6);
        oval('#563e28', 8, -7, 4, 4);
    } else if (ref === 280 || ref === 279) {
        oval(shadow, 0, 1, 24, 8);
        poly('#a2743c', [-21, -8, 3, -14, 20, -7, 0, 1], ink);
        for (const x of [-12, 11]) {
            oval(ink, x, -3, 6, 6);
            oval('#b48b56', x, -3, 4, 4);
        }
        stroke(ink, -6, -9, -2, -24, 5);
        stroke(color, -17, -10, 11, -31, 5);
        if (ref === 280) oval('#544f4a', 12, -32, 7, 5);
        else stroke(ink, 3, -32, 21, -24, 3);
    } else {
        const vill = ref === 83;
        oval(shadow, 0, 0, 15, 6);
        oval(ink, 0, -2, 13, 6);
        oval(color, 0, -2, 11, 4);
        if ([448, 38].includes(ref)) {
            oval('#593827', 1, -10, 17, 8);
            oval('#855636', 13, -16, 6, 6);
            g.translate(0, -9);
        }
        stroke(ink, -3, -5, -3, -11, 4);
        stroke(ink, 3, -5, 3, -11, 4);
        poly(color, [-7, -9, -5, -20, 5, -20, 8, -9, 0, -7], ink, 2);
        stroke('#fce9c7', -3, -19, -4, -12, 2);
        oval(ink, 0, -23, 6, 6);
        oval('#edbd86', 0, -22, 4, 4);
        oval(vill ? '#cb964a' : '#d7e3de', 0, -26, vill ? 8 : 5, 3);
        if (ref === 4) {
            g.strokeStyle = ink;
            g.lineWidth = 2.5;
            g.beginPath();
            g.moveTo(9, -31);
            g.quadraticCurveTo(25, -17, 9, -4);
            g.closePath();
            g.stroke();
            stroke('#f6dea4', 5, -16, 23, -16, 2);
            poly(ink, [25, -16, 19, -19, 19, -13], null);
        } else if (!vill) {
            stroke(ink, 10, -8, 13, -33, 3);
            stroke('#fff2bc', 13, -29, 14, -37, 2);
            oval(ink, -7, -13, 6, 7);
            oval(color, -7, -13, 4, 5);
        }
    }
    return c;
}

export function spriteCache() {
    const cache = new Map();
    return (obj, color) => {
        const variant = obj.kind === 15 ? obj.id % 8 : 0;
        const key = [obj.kind, obj.kind === 70 || Math.abs(obj.kind) === 80 ? obj.ref : 0, color, variant].join(
            '/'
        );
        if (!cache.has(key)) {
            if (cache.size > 330) cache.clear();
            cache.set(key, drawSprite(obj, color, variant));
        }
        return cache.get(key);
    };
}
