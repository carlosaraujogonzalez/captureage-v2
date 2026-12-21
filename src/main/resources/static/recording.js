// Modern DE recordings: little-endian lengths, game clock in milliseconds.
async function parseRecording(buffer, profileId) {
    const data = new DataView(buffer);
    const int = p => data.getUint32(p, true);
    const end = int(0);
    if (end < 16 || end >= buffer.byteLength) throw Error('Cabecera de partida inválida.');
    const stream = new Blob([buffer.slice(8, end)]).stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
    const chunks = [];
    let bytes = 0;
    const reader = stream.getReader();
    for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 64 * 1024 * 1024) throw Error('Cabecera demasiado grande.');
        chunks.push(value);
    }
    const header = new DataView(await new Blob(chunks).arrayBuffer());
    const word = p => header.getUint32(p, true);
    let size, tiles, own;
    // Locate the square terrain grid after the variable player and mod sections.
    for (let i = 16; i < Math.min(header.byteLength - 12, 262144); i++) {
        const n = word(i);
        if (n === profileId && word(i+8) >= 1 && word(i+8) <= 8) own = word(i+8);
        if (n < 36 || n > 512 || n !== word(i+4)) continue;
        const zones = word(i+8);
        if (!zones || zones > 16) continue;
        let pos = i + 12;
        for (let z = 0; z < zones; z++) {
            pos += 2048 + 2*n*n;
            if (pos+4 > header.byteLength) break;
            pos += 8 + 4*word(pos);
        }
        pos += 2;
        if (pos + n*n*10 > header.byteLength) continue;
        size = n;
        tiles = Uint8Array.from({length:n*n}, (_,k) => header.getUint8(pos+k*10));
        break;
    }
    if (!tiles) throw Error('No se reconoce el mapa de esta versión.');
    const events = [];
    let ms = 0, p = end + 32;
    while (p+8 <= data.byteLength) {
        const op = int(p), len = int(p+4);
        if (op === 2) {
            ms += len;
            p += 8;
            if (p+20 <= data.byteLength && int(p) === 0) p += int(p+16) ? 360 : 28;
        } else if (op === 3) p += 16;
        else if (op === 4) p += 12 + int(p+8);
        else if (op === 1) {
            const a = p+8;
            p += len+12;
            const type = data.getUint8(a);
            if (type === 255) break;
            if (len < 4 || p > data.byteLength) throw Error('Grabación incompleta.');
            const player = data.getUint8(a+1);
            if (player < 1 || player > 8) continue;
            const ev = {t:ms/1000, player, type};
            if ([0,3,102].includes(type) && len >= 16) {
                ev.x = data.getFloat32(a+8,true)/size;
                ev.y = data.getFloat32(a+12,true)/size;
                if (!(ev.x>=0 && ev.x<=1 && ev.y>=0 && ev.y<=1)) continue;
                if (type===102 && len>=20) ev.id = int(a+16);
            } else if (type===101 && len>=12) ev.id = data.getUint16(a+10,true);
            else if (type===129 && len>=14) ev.id = data.getUint16(a+12,true);
            else if (type!==11) continue;
            events.push(ev);
        } else if (op === 6) break;
        else throw Error('Formato desconocido en '+(p-end)+' op '+op+' ms '+ms);
    }
    if (!events.length || !ms) throw Error('No hay órdenes compatibles.');
    return {events, size, tiles, own, durationSeconds:ms/1000};
}
