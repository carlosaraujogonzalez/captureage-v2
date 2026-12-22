// Coordinates in the three original 1254x1254 sheets. Widths are in projected map half-tiles.
// The last number is the vertical anchor of the sprite's footprint.
export const sprites = {
    goat: ['Cabra', 2, 14, 52, 280, 202, 1.04, 0.91],
    rhino: ['Rinoceronte', 2, 321, 58, 298, 199, 2.1, 0.86],
    zebra: ['Cebra', 2, 635, 55, 285, 208, 1.69, 0.9],
    lion: ['León', 2, 940, 55, 305, 202, 1.52, 0.88],
    ostrich: ['Avestruz', 2, 10, 310, 282, 277, 1.36, 0.95],
    stork: ['Cigüeña', 2, 320, 314, 300, 244, 1.13, 1.3],
    vulture: ['Buitre', 2, 628, 318, 312, 268, 1.29, 1.4],
    horse: ['Caballo salvaje', 2, 942, 334, 309, 232, 1.77, 0.91],
    range: ['Galería de tiro', 2, 11, 626, 297, 284, 5.63, 0.72],
    blacksmith: ['Herrería', 2, 317, 620, 299, 301, 5.55, 0.76],
    stable: ['Establo', 2, 628, 627, 310, 285, 5.68, 0.74],
    market: ['Mercado', 2, 945, 627, 301, 280, 6.42, 0.74],
    palm: ['Palmera', 2, 38, 927, 260, 313, 2.06, 0.96],
    palms: ['Palmeras', 2, 314, 928, 305, 314, 2.27, 0.92],
    stonewall: ['Muralla', 2, 622, 945, 303, 300, 2.12, 0.68],
    university: ['Universidad', 2, 930, 927, 323, 323, 6.28, 0.75],
    town: ['Centro urbano', 0, 0, 0, 306, 314, 6.65, 0.78],
    house: ['Casa', 0, 340, 65, 272, 244, 3.55, 0.73],
    mill: ['Molino', 0, 649, 2, 253, 309, 3.5, 0.84],
    farm: ['Granja', 0, 933, 65, 321, 228, 5.95, 0.5],
    lumber: ['Campamento maderero', 0, 0, 336, 311, 269, 3.83, 0.69],
    mine: ['Campamento minero', 0, 315, 342, 306, 257, 3.95, 0.72],
    barracks: ['Cuartel', 0, 625, 326, 308, 296, 5.62, 0.73],
    castle: ['Castillo', 0, 943, 311, 310, 315, 7.77, 0.76],
    pine: ['Pino', 0, 55, 626, 212, 305, 1.96, 0.955],
    fir: ['Abeto', 0, 355, 625, 230, 308, 2.13, 0.955],
    oak: ['Roble', 0, 624, 632, 310, 298, 2.37, 0.952],
    bush: ['Arbusto', 0, 962, 682, 278, 236, 1.8, 0.74],
    gold: ['Oro', 0, 4, 983, 307, 235, 1.97, 0.68],
    stone: ['Piedra', 0, 316, 974, 306, 244, 1.95, 0.68],
    wall: ['Empalizada', 0, 636, 951, 290, 295, 2, 0.61],
    tower: ['Torre', 0, 979, 936, 226, 317, 3.1, 0.83],
    worker: ['Aldeano', 1, 1024, 0, 139, 312, 0.6, 0.95],
    step1: [null, 1, 71, 0, 190, 309, 0.84, 0.95],
    step2: [null, 1, 397, 0, 153, 311, 0.67, 0.95],
    step3: [null, 1, 695, 0, 200, 309, 0.87, 0.95],
    scout: ['Explorador', 1, 10, 311, 285, 318, 1.82, 0.94],
    archer: ['Arquero', 1, 363, 312, 236, 318, 1.08, 0.94],
    skirmisher: ['Guerrillero', 1, 625, 316, 269, 310, 1.19, 0.94],
    spear: ['Lancero', 1, 943, 334, 309, 292, 1.45, 0.94],
    sheep: ['Ganado', 1, 40, 695, 241, 199, 0.93, 0.92],
    boar: ['Jabalí', 1, 313, 685, 303, 206, 1.55, 0.91],
    deer: ['Ciervo', 1, 634, 627, 278, 292, 1.37, 0.94],
    knight: ['Caballero', 1, 944, 629, 303, 292, 2, 0.89],
    catapult: ['Mangana', 1, 2, 940, 296, 314, 2.28, 0.84],
    ballista: ['Escorpión', 1, 317, 948, 310, 306, 2.14, 0.86],
    relic: ['Reliquia', 1, 649, 946, 260, 307, 0.85, 0.85],
    site: ['Obra', 1, 938, 935, 316, 319, 3.15, 0.76]
};
const buildings = {
    10: 'range',
    12: 'barracks',
    18: 'blacksmith',
    49: 'lumber',
    50: 'farm',
    68: 'mill',
    70: 'house',
    72: 'wall',
    79: 'tower',
    82: 'castle',
    84: 'market',
    86: 'stable',
    87: 'range',
    101: 'stable',
    103: 'blacksmith',
    104: 'university',
    109: 'town',
    117: 'stonewall',
    209: 'university',
    562: 'lumber',
    584: 'mine',
    598: 'tower',
    621: 'town'
};
const units = {
    4: 'archer',
    7: 'skirmisher',
    38: 'knight',
    48: 'boar',
    65: 'deer',
    83: 'worker',
    93: 'spear',
    279: 'ballista',
    280: 'catapult',
    285: 'relic',
    448: 'scout',
    705: 'sheep',
    884: 'horse',
    917: 'vulture',
    1019: 'zebra',
    1026: 'ostrich',
    1028: 'stork',
    1029: 'lion',
    1060: 'goat',
    1139: 'rhino'
};
const trees = ['pine', 'fir', 'pine', 'oak', 'fir', 'pine', 'pine', 'fir'];
export function spriteKey(o) {
    if (o.kind === 15) {
        if (o.ref === 351) return o.id % 3 === 0 ? 'palms' : 'palm';
        if (o.ref === 1717) return 'oak';
        return trees[o.id & 7];
    }
    if (o.kind === 70) return units[o.ref] || (o.owner ? 'spear' : 'deer');
    if (o.kind === -80) return o.ref === 50 ? 'farm' : o.ref === 72 ? 'wall' : 'site';
    if (o.kind === 80) return buildings[o.ref] || 'house';
    return { 32: 'gold', 8: 'stone', 7: 'bush' }[o.kind];
}

export function motion(o, state, ms) {
    const n = state.next?.get(o.id);
    if (!n || o.kind !== 70 || n.kind !== 70 || n.owner !== o.owner || !state.fraction) return null;
    const dx = n.x - o.x,
        dy = n.y - o.y,
        distance = Math.hypot(dx, dy);
    if (distance < 0.025 || distance > 3) return null;
    return { left: dx < dy, phase: (Math.floor(ms / 145) + o.id) & 3 };
}

function tint(ctx, color) {
    const { width: w, height: h } = ctx.canvas;
    const img = ctx.getImageData(0, 0, w, h),
        a = img.data;
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    // Replace the blue team cloth, preserving folds and highlights.
    for (let i = 0; i < a.length; i += 4) {
        if (!a[i + 3]) continue;
        const blue = a[i + 2],
            delta = blue - Math.max(a[i], a[i + 1]);
        if (delta < 8) continue;
        const amount = Math.min(1, (delta - 8) / 17);
        const light = 0.23 + blue / 155;
        for (let j = 0; j < 3; j++) a[i + j] = a[i + j] * (1 - amount) + amount * light * rgb[j];
    }
    ctx.putImageData(img, 0, 0);
}

async function picture(file) {
    const img = new Image();
    img.src = document.getElementById(file)?.src || file;
    await img.decode();
    return img;
}
export async function loadArt() {
    const [village, figures, arabia, grass] = await Promise.all(
        ['village.webp', 'figures.webp', 'arabia.webp', 'grass.webp'].map(picture)
    );
    return new Artwork([village, figures, arabia], grass);
}

export class Artwork {
    constructor(sheets, grass) {
        this.sheets = sheets;
        this.grass = grass;
        this.images = new Map();
        this.custom = new Map();
        this.detailed = true;
    }
    setImage(key, bitmap) {
        this.custom.get(key)?.close();
        if (bitmap) this.custom.set(key, bitmap);
        else this.custom.delete(key);
        this.images.clear();
    }
    frame(key, color) {
        const custom = this.custom.get(key);
        if (custom) return custom;
        const id = key + (color || '');
        if (!this.images.has(id)) {
            const [, sheet, x, y, w, h] = sprites[key];
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d');
            ctx.drawImage(this.sheets[sheet], x, y, w, h, 0, 0, w, h);
            if (color) tint(ctx, color);
            this.images.set(id, c);
        }
        return this.images.get(id);
    }
    draw(g, o, x, y, k, color, state, ms) {
        let key = spriteKey(o);
        if (!key) return;
        const move = motion(o, state, ms);
        if (key === 'worker' && move && !this.custom.has(key))
            key = ['step1', 'step2', 'step3', 'step2'][move.phase];
        const player = o.owner > 0 && (o.kind === 70 || Math.abs(o.kind) === 80);
        const frame = this.frame(key, player ? color : null);
        const spec = sprites[key],
            tree = o.kind === 15,
            farm = key === 'farm';
        const scale = tree ? 0.83 + ((o.id * 31) % 17) * 0.018 : 1;
        const w = k * spec[6] * scale;
        const h = farm ? k * 3.03 : (w * frame.height) / frame.width;
        const left = move?.left ?? ((o.kind === 70 || tree) && (o.id & 1) !== 0);
        const anchor = spec[7];
        if (!farm && key !== 'stork' && key !== 'vulture') {
            const r = tree ? w * 0.65 : o.kind === 70 ? Math.max(0.35 * k, w * 0.43) : w * 0.49;
            g.fillStyle = tree ? '#16231264' : '#301c0e67';
            g.beginPath();
            g.ellipse(x + r * 0.16, y, r, r * 0.44, 0, 0, Math.PI * 2);
            g.fill();
        }
        if (player && o.kind === 70 && key !== 'sheep' && key !== 'goat') {
            g.fillStyle = color;
            g.beginPath();
            g.ellipse(x, y, k * 0.36, k * 0.135, 0, 0, Math.PI * 2);
            g.fill();
        }
        if (left) {
            g.save();
            g.translate(x, y);
            g.scale(-1, 1);
            g.drawImage(frame, -w / 2, -h * anchor, w, h);
            g.restore();
        } else g.drawImage(frame, x - w / 2, y - h * anchor, w, h);
        if (key === 'site' && player) {
            g.fillStyle = color;
            g.fillRect(x - k * 0.48, y - k * 1.67, k * 0.96, Math.max(2, k * 0.11));
        }
    }
}
