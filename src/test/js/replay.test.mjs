import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {parseRecording} from '../../main/resources/static/recording.js';
import {clock,createTimeline} from '../../main/resources/static/timeline.js';

// Synthetic fixture: no user files, network access or game installation.
function fixture({build=188329, syncMs=500, footerMs=750, op=6}={}) {
    const n=40;
    const grid=64+12+2048+2*n*n+8+2;
    const header=Buffer.alloc(grid+10*n*n+31);
    header.write('VER 9.4');
    header.writeUInt32LE(build,16);
    header.writeUInt32LE(123456,24);
    header.writeUInt32LE(2,32);
    header.writeUInt32LE(n,64);
    header.writeUInt32LE(n,68);
    header.writeUInt32LE(1,72);
    header[grid]=12;
    const town=grid+10*n*n;
    header[town]=80;
    header[town+1]=2;
    header.writeUInt16LE(109,town+2);
    header.writeUInt32LE(0xffffffff,town+6);
    header.writeUInt32LE(9712,town+18);
    header.writeFloatLE(10,town+23);
    header.writeFloatLE(30,town+27);

    const zip=deflateRawSync(header);
    const prefix=Buffer.alloc(8);
    prefix.writeUInt32LE(zip.length+8);
    const meta=Buffer.alloc(32);
    meta.writeUInt32LE(2,16);
    const words=(...values)=>{
        const bytes=Buffer.alloc(4*values.length);
        values.forEach((v,i)=>bytes.writeUInt32LE(v,4*i));
        return bytes;
    };
    const sync=Buffer.alloc(360);
    sync.writeUInt32LE(1,16);
    sync.writeUInt32LE(syncMs,356);
    const camera=words(3,0,0,2);
    camera.writeFloatLE(10,4);
    camera.writeFloatLE(30,8);
    const research=Buffer.alloc(21);
    research[0]=101;
    research[1]=2;
    research.writeUInt16LE(research.length-4,2);
    research.writeUInt16LE(102,10);
    const order=Buffer.concat([words(1,research.length),research,words(0)]);
    const bytes=Buffer.concat([prefix,zip,meta,words(2,500),sync,camera,camera,order,
        words(4,0,3),Buffer.from('abc'),words(2,250),order,
        words(1,4),Buffer.from([254,2,0,0]),words(0),words(op,footerMs,4,1)]);
    return Uint8Array.from(bytes).buffer;
}

test('DE: opening, perspective, repeated research, sync and clock', async () => {
    const r=await parseRecording(fixture(),123456);
    assert.equal(r.durationMs,750);
    assert.equal(r.checks,1);
    assert.equal(r.perspective,2);
    assert.equal(r.own,2);
    assert.equal(r.tiles[0],12);
    assert.deepEqual(r.initial,[{kind:'tc',player:2,instance:9712,x:0.25,y:0.75}]);
    assert.deepEqual(r.camera,[{ms:500,x:0.25,y:0.75}]);
    assert.equal(r.actionRecords,3);
    const timeline=createTimeline(r);
    assert.deepEqual(timeline.tracks[0].advances.map(e=>[e.id,e.ms]),[[102,500],[102,750]]);
    assert.equal(timeline.at(499).camera,undefined);
    assert.equal(timeline.at(500).camera.x,0.25);
    assert.equal(timeline.at(749).count,1);
    assert.equal(timeline.at(750).count,2);
});

test('Unknown build or profile: no inferred opening or personal slot', async () => {
    const r=await parseRecording(fixture({build:999999}),234567);
    assert.deepEqual(r.initial,[]);
    assert.equal(r.own,undefined);
    assert.equal(r.events.length,2);
});

test('Reject truncated files, unknown operations and inconsistent game clocks', async () => {
    const bytes=fixture();
    for (const cut of [3,48,bytes.byteLength-85,bytes.byteLength-1]) {
        await assert.rejects(parseRecording(bytes.slice(0,cut),1), /incompleta/);
    }
    await assert.rejects(parseRecording(fixture({op:81}),1), /compatible/);
    await assert.rejects(parseRecording(fixture({syncMs:501}),1), /reloj/);
    await assert.rejects(parseRecording(fixture({footerMs:751}),1), /dañada/);
});

test('Time windows are left-open and seeking has no memory or future leakage', () => {
    const timeline=createTimeline({schema:1,durationMs:120000,
        camera:[{ms:100,x:0.1,y:0.2},{ms:80000,x:0.9,y:0.2}],
        events:[
            {ms:1,player:1,type:102,id:70,x:0.1,y:0.1},
            {ms:2,player:2,type:3,x:0.5,y:0.5},
            {ms:60001,player:1,type:101,id:101},
            {ms:60001,player:2,type:129,id:83}
        ]});
    const frame=timeline.at(60001);
    assert.deepEqual(frame.activity,[1,2]);
    assert.equal(frame.camera.x,0.1);
    assert.equal(frame.builds.length,1);
    assert.equal(timeline.at(8001).targets.length,1);
    assert.equal(timeline.at(8002).targets.length,0);
    assert.deepEqual(timeline.at(60002).activity,[1,1]);
    assert.equal(timeline.at(150000).ms,120000);
    assert.equal(timeline.at(-1).builds.length,0);
    assert.deepEqual(timeline.at(60001),frame);
    assert.equal(clock(669475),'11:09');
});

test('First order gap respects the local slot, duplicate requests and missing data', () => {
    const data={schema:1,own:2,events:[
        {ms:100,player:2,type:101,id:101},
        {ms:200,player:1,type:101,id:101},
        {ms:300,player:2,type:101,id:101},
        {ms:400,player:2,type:101,id:102}
    ]};
    assert.deepEqual([...createTimeline(data).gaps],[[101,-100]]);
    assert.deepEqual([...createTimeline({...data,own:1}).gaps],[[101,100]]);
    assert.equal(createTimeline({...data,own:undefined}).gaps.size,0);
    data.events.push({ms:500,player:3,type:11});
    assert.equal(createTimeline(data).gaps.size,0);
});

test('Tactical viewer keeps orders separate from world state and restores camera and chart', async () => {
    const {orderMatch} = await import('../../main/resources/static/spectator/orders.js');
    const match = await orderMatch(new Blob([fixture()]), 'sample.aoe2record', 123456);
    assert.equal(match.orders, true);
    assert.equal(match.players[0].name, 'Jugador 2 · Tú');
    assert.equal(match.moments[0].ms, 500);
    assert.deepEqual(match.at(750).stats, [[2,2]]);
    assert.deepEqual(match.at(500).stats, [[1,1]]);
    assert.equal(match.at(500).camera.x, 0.25);
    assert.equal(match.at(499).camera, undefined);
    assert.deepEqual(match.at(499).stats, [[0,0]]);
    assert.deepEqual(match.frames.at(-1), [750, [[2,2]]]);
    assert.equal(match.at(750).objects.size, 1);
});
