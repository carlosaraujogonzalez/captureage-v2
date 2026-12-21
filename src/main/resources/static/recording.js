// Adaptador de .aoe2record para DE. Los tiempos se conservan en ms de juego.
// No inferimos movimiento a partir de destinos ni resultados a partir de órdenes.
const LIMIT = 64 * 1024 * 1024;
const VERIFIED_BUILD = 188329;
const incomplete = () => Error('Grabación incompleta o dañada.');
const unsupported = () => Error('Formato de grabación no compatible con este lector.');

async function inflateHeader(buffer, end) {
    const reader = new Blob([buffer.slice(8, end)]).stream()
        .pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks = [];
    let bytes = 0;
    for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > LIMIT) {
            await reader.cancel();
            throw Error('Cabecera demasiado grande.');
        }
        chunks.push(value);
    }
    const header = new DataView(await new Blob(chunks).arrayBuffer());
    if (header.byteLength < 20 || header.getUint32(0) !== 0x56455220) throw unsupported(); // "VER "
    return header;
}

function readMap(header, profileId) {
    const word = p => header.getUint32(p, true);
    const build = word(16);
    let own;
    // Las secciones de jugadores y mods tienen longitud variable. Validar todas
    // las zonas antes de aceptar una cuadrícula, no solo el par ancho/alto.
    candidates: for (let i = 20; i < Math.min(header.byteLength - 12, 262144); i++) {
        const size = word(i);
        if (profileId > 0 && size === profileId && word(i+8) >= 1 && word(i+8) <= 8) own = word(i+8);
        if (size < 36 || size > 512 || size !== word(i+4)) continue;
        const zones = word(i+8);
        if (!zones || zones > 16) continue;
        let pos = i + 12;
        for (let z = 0; z < zones; z++) {
            pos += 2048 + 2 * size * size;
            if (pos + 8 > header.byteLength) continue candidates;
            pos += 8 + 4 * word(pos);
        }
        pos += 2;
        const afterTiles = pos + size * size * 10;
        if (afterTiles > header.byteLength) continue;
        const tiles = Uint8Array.from({length: size * size}, (_, k) => header.getUint8(pos + k*10));
        const initial = build === VERIFIED_BUILD ? readInitial(header, afterTiles, size) : [];
        return {size, tiles, own, build, initial};
    }
    throw Error('No se reconoce el mapa de esta versión.');
}

// Solo objetos con clase, propietario, tipo, marca, instancia y posición coherentes.
// Son referencias de la apertura. Una orden posterior no confirma una baja o un edificio terminado.
const trees = [348,349,350,351,411,413,414,1051,1052,1063,1144,1146,1248,1249,1250,1347,1348,1349,1350];
const resources = new Map([[59,'berries'], [66,'gold'], [102,'stone'], ...trees.map(id => [id,'tree'])]);
function readInitial(header, from, size) {
    const objects = [];
    const seen = new Set();
    for (let i = from; i+31 <= header.byteLength; i++) {
        const category = header.getUint8(i);
        if (category !== 10 && category !== 70 && category !== 80) continue;
        const player = header.getUint8(i+1);
        if (player > 8 || header.getUint32(i+6) !== 0xffffffff) continue;
        const id = header.getUint16(i+2, true);
        let kind;
        if (!player && category === 10) kind = resources.get(id);
        if (!player && category === 70 && id === 285) kind = 'relic';
        if (player && category === 80 && id === 109) kind = 'tc';
        if (player && category === 80 && id === 117) kind = 'wall';
        if (!kind) continue;
        const instance = header.getUint32(i+18, true);
        const x = header.getFloat32(i+23, true) / size;
        const y = header.getFloat32(i+27, true) / size;
        if (!instance || instance === 0xffffffff || seen.has(instance) ||
            !(x >= 0 && x < 1 && y >= 0 && y < 1)) continue;
        seen.add(instance);
        objects.push({kind, player, instance, x, y});
        if (objects.length > size * size * 2) throw unsupported();
        i += 30;
    }
    return objects;
}

// Only label types for which the command itself is identifiable. Unmapped records
// still contribute to actionRecords, never to the activity counter.
export const actions = new Map([
    [0,'Orden'], [1,'Detener'], [3,'Mover'], [11,'Rendirse'], [18,'Actitud'],
    [20,'Seguir'], [21,'Patrullar'], [23,'Formación'], [33,'Atacar en marcha'],
    [38,'Exploración automática'], [101,'Investigar'], [102,'Construir'],
    [105,'Amurallar'], [106,'Eliminar'], [110,'Reparar'], [111,'Desguarnecer'],
    [120,'Punto de reunión'], [122,'Vender'], [123,'Comprar'], [127,'Campana'],
    [128,'Volver al trabajo'], [129,'Encolar']
]);

function readOrder(data, a, len, ms, size) {
    const type = data.getUint8(a);
    const player = data.getUint8(a+1);
    if (player < 1 || player > 8 || !actions.has(type)) return;
    if (data.getUint16(a+2, true) !== len-4) return;
    const event = {ms, player, type};
    if ([0, 3, 102, 120].includes(type)) {
        if (len < (type === 102 ? 20 : 16)) throw incomplete();
        const x = data.getFloat32(a+8, true) / size;
        const y = data.getFloat32(a+12, true) / size;
        // Some contextual orders have a target object but no map coordinates.
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) Object.assign(event, {x,y});
        if (type === 102) event.id = data.getUint32(a+16, true);
    } else if (type === 101 || type === 129) {
        const offset = type === 101 ? 10 : 12;
        if (len < offset+2) throw incomplete();
        event.id = data.getUint16(a+offset, true);
    } else if (type === 21 || type === 33) {
        if (len < 56) throw incomplete();
        const x = data.getFloat32(a+12, true) / size;
        const y = data.getFloat32(a+52, true) / size;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) Object.assign(event, {x,y});
    } else if (type === 105) {
        if (len < 20) throw incomplete();
        event.id = data.getUint32(a+16, true);
        const [x,y,x2,y2] = [8,10,12,14].map(offset => data.getUint16(a+offset, true)/size);
        if (Math.max(x,y,x2,y2) <= 1) Object.assign(event, {x,y,x2,y2});
    } else if (type === 122 || type === 123) {
        if (len < 12) throw incomplete();
        event.id = data.getUint16(a+4, true);
    }
    return event;
}

function readBody(data, end, size) {
    const word = p => data.getUint32(p, true);
    const requireBytes = endOffset => {
        if (endOffset > data.byteLength) throw incomplete();
    };
    const events = [], camera = [];
    let ms = 0, checks = 0, actionRecords = 0;
    let p = end + 32;
    const perspective = word(end+16);
    for (;;) {
        requireBytes(p+8);
        const op = word(p);
        if (op === 2) {
            ms += word(p+4);
            p += 8;
            requireBytes(p+4);
            if (word(p) !== 0) continue;
            requireBytes(p+20);
            const extended = word(p+16) !== 0;
            requireBytes(p + (extended ? 360 : 28));
            if (extended) {
                if (word(p+356) !== ms) throw Error('El reloj de la grabación no coincide con la sincronización.');
                checks++;
            }
            p += extended ? 360 : 28;
        } else if (op === 3) {
            requireBytes(p+16);
            const x = data.getFloat32(p+4, true) / size;
            const y = data.getFloat32(p+8, true) / size;
            const prev = camera.at(-1);
            if (Number.isFinite(x) && Number.isFinite(y) && (prev?.x !== x || prev?.y !== y)) {
                camera.push({ms, x, y});
            }
            p += 16;
        } else if (op === 4) {
            requireBytes(p+12);
            p += 12 + word(p+8); // Skip chat entirely.
        } else if (op === 1) {
            const len = word(p+4), a = p+8;
            p += len+12;
            requireBytes(p);
            if (len < 4) throw incomplete();
            if (data.getUint8(a) === 255) break;
            actionRecords++;
            const event = readOrder(data, a, len, ms, size);
            if (event) events.push(event);
        } else if (op === 6) {
            // In the DE v1 footer a 4-byte world-time block has id 1.
            requireBytes(p+16);
            if (word(p+8) === 4 && word(p+12) === 1 && word(p+4) !== ms) throw incomplete();
            break;
        } else throw unsupported();
        if (camera.length + events.length > 500000) throw Error('Demasiadas muestras en la grabación.');
    }
    if (!events.length || !ms) throw Error('No hay órdenes compatibles.');
    return {durationMs:ms, events, camera, checks, actionRecords, perspective};
}

export async function parseRecording(buffer, profileId) {
    if (buffer.byteLength > LIMIT) throw Error('Archivo demasiado grande.');
    if (buffer.byteLength < 48) throw incomplete();
    const data = new DataView(buffer);
    const end = data.getUint32(0, true);
    if (end < 16 || end + 40 > data.byteLength) throw incomplete();
    const header = await inflateHeader(buffer, end);
    const map = readMap(header, profileId);
    return {schema:1, ...map, ...readBody(data, end, map.size)};
}
