// Optional differential test. Only use completed, standard DE 1v1 games with a starting TC.
import {strict as assert} from 'node:assert';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseRecording, actions} from '../src/main/resources/static/recording.js';

const dir = process.argv[2];
if (!dir) throw Error('Indica la carpeta con las grabaciones de prueba.');
const files = readdirSync(dir).filter(name => name.toLowerCase().endsWith('.aoe2record'));
assert(files.length > 0, 'No hay grabaciones');
const reference = fileURLToPath(new URL('./recording_reference.py',import.meta.url));
for (const name of files) {
    const file = join(dir,name);
    const ref = JSON.parse(execFileSync(process.env.PYTHON || 'python', [reference,file],
        {encoding:'utf8', maxBuffer:32*1024*1024}));
    const r = await parseRecording(Uint8Array.from(readFileSync(file)).buffer);
    assert.equal(r.durationMs,ref.duration);
    assert.equal(r.checks,ref.checks);
    assert.equal(r.actionRecords,ref.orders.length);
    assert.equal(r.camera.length,ref.camera.length);
    ref.camera.forEach(([ms,x,y],i) =>
        assert.deepEqual(r.camera[i], {ms,x:x/r.size,y:y/r.size}));
    const expected = ref.orders.filter(([,player,type]) => player >= 1 && player <= 8 && actions.has(type));
    assert.equal(r.events.length,expected.length);
    expected.forEach(([ms,player,type,id,x,y],i) => {
        const e = r.events[i];
        assert.deepEqual([e.ms,e.player,e.type,e.id ?? null],[ms,player,type,id]);
        if (e.x != null) assert.deepEqual([e.x,e.y],[x/r.size,y/r.size]);
    });
    const towns = r.initial.filter(o => o.kind === 'tc');
    assert.equal(towns.length,2);
    for (const [player,id] of Object.entries(ref.firstTCs)) {
        assert.equal(towns.find(o => o.player === Number(player))?.instance,id);
    }
    const home = towns.find(o => o.player === r.perspective);
    assert.deepEqual([home.x,home.y],[r.camera[0].x,r.camera[0].y]);
    console.log(name, r.durationMs, 'ms,', r.events.length, 'órdenes,', r.camera.length, 'posiciones');
}
