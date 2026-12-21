import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {readCard} from '../../main/resources/static/caderec.js';

// Minimal synthetic ZIP structure with size fields only in the central directory.
function archive(method=8, extra=0) {
    const name=Buffer.from('metadata.json');
    const data=Buffer.from(JSON.stringify({gameMetadata:{
        mapName:'Arena', duration:12345, players:[{name:'Uno'},{name:'Dos'}]
    }}));
    const content=method===8 ? deflateRawSync(data) : data;
    const local=Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(method,8);
    local.writeUInt16LE(name.length,26);
    const central=Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(method,10);
    central.writeUInt32LE(content.length,20);
    central.writeUInt32LE(data.length+extra,24);
    central.writeUInt16LE(name.length,28);
    const end=Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt32LE(central.length+name.length,12);
    end.writeUInt32LE(local.length+name.length+content.length,16);
    return new Blob([local,name,content,central,name,end]);
}

test('reads stored and compressed cards without the simulation',async()=>{
    for (const method of [0,8]) {
        assert.deepEqual(await readCard(archive(method)),{map:'Arena',durationMs:12345,players:['Uno','Dos']});
    }
});
test('rejects unknown archives and incorrect or excessive lengths',async()=>{
    for (const file of [new Blob(['bad']),archive(22),archive(8,-1),archive(8,1),archive(0,262144)]) {
        await assert.rejects(readCard(file),/compatible/);
    }
});
