// Read just metadata.json from a local, ordinary ZIP. Never decode the simulation payload.
const limit = 256 * 1024;
const invalid = () => Error('No se encontró una ficha compatible en el archivo .caderec.');
async function part(file, offset, length) {
    if (offset < 0 || length < 0 || offset + length > file.size) throw invalid();
    return new DataView(await file.slice(offset,offset+length).arrayBuffer());
}

export async function readCard(file) {
    const tailLength = Math.min(file.size, 65557);
    const tail = await part(file, file.size-tailLength, tailLength);
    let footer = tailLength-22;
    while (footer >= 0 && (tail.getUint32(footer,true) !== 0x06054b50 ||
            footer + 22 + tail.getUint16(footer+20,true) !== tailLength)) footer--;
    if (footer < 0) throw invalid();
    const length = tail.getUint32(footer+12,true);
    if (length > limit) throw invalid();
    const directory = await part(file,tail.getUint32(footer+16,true),length);
    const decoder = new TextDecoder();
    for (let at=0; at+46<=length;) {
        if (directory.getUint32(at,true) !== 0x02014b50) throw invalid();
        const n = directory.getUint16(at+28,true);
        const next = at + 46 + n + directory.getUint16(at+30,true) + directory.getUint16(at+32,true);
        if (next > length) throw invalid();
        const name = decoder.decode(new Uint8Array(directory.buffer, at+46, n));
        if (name === 'metadata.json') {
            const start = directory.getUint32(at+42,true);
            const size = directory.getUint32(at+20,true);
            const expanded = directory.getUint32(at+24,true);
            const method = directory.getUint16(at+10,true);
            if ((directory.getUint16(at+8,true) & 1) || ![0,8].includes(method) ||
                    size > limit || expanded > limit) throw invalid();
            const header = await part(file,start,30);
            if (header.getUint32(0,true) !== 0x04034b50) throw invalid();
            const from = start + 30 + header.getUint16(26,true) + header.getUint16(28,true);
            let input = file.slice(from,from+size).stream();
            if (method === 8) input = input.pipeThrough(new DecompressionStream('deflate-raw'));
            const reader = input.getReader();
            const bytes = new Uint8Array(expanded);
            let total = 0;
            for (;;) {
                const {done,value} = await reader.read();
                if (done) break;
                if (total + value.length > expanded) {
                    await reader.cancel();
                    throw invalid();
                }
                bytes.set(value,total);
                total += value.length;
            }
            if (total !== expanded) throw invalid();
            const game = JSON.parse(decoder.decode(bytes))?.gameMetadata;
            if (typeof game?.mapName !== 'string' || !Array.isArray(game.players)) throw invalid();
            return {
                map:game.mapName.slice(0,120),
                players:game.players.slice(0,8).map(p=>String(p?.name || 'Jugador').slice(0,64)),
                durationMs:Number.isSafeInteger(game.duration) && game.duration>0 ? game.duration : null
            };
        }
        at = next;
    }
    throw invalid();
}
