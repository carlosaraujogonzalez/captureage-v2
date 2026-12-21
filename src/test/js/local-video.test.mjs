import test from 'node:test';
import assert from 'node:assert/strict';
import {recordWindow,videoClock} from '../../main/resources/static/local-video.js';

test('Video time and order timestamps round trip after alignment', () => {
    const clock = videoClock(22.5, 669000, 1.7);
    assert.equal(clock.gameMs(32.5), 686000);
    assert.equal(clock.videoSeconds(652000), 12.5);
    assert.equal(clock.gameMs(clock.videoSeconds(669475)), 669475);
    assert.ok(clock.videoSeconds(0) < 0);
});

function fixture({size=0,broken=false}={}) {
    const events = [];
    const writer = {
        async write(data) {
            if (broken) throw Error('disk');
            events.push(await data.text());
        },
        async close() { events.push('close'); size = 10; },
        async abort() { events.push('abort'); }
    };
    const browser = {
        async showSaveFilePicker({suggestedName}) {
            events.push(suggestedName);
            return {
                async getFile() { return {size}; },
                async createWritable() { events.push('create'); return writer; }
            };
        },
        MediaRecorder:class {
            start() {
                this.state = 'recording';
                this.ondataavailable({data:new Blob(['first'])});
            }
            stop() {
                this.state = 'inactive';
                this.ondataavailable({data:new Blob(['last'])});
                this.onstop();
            }
        },
        addEventListener() { events.push('protect'); },
        removeEventListener() { events.push('release'); }
    };
    const record = (active=()=>true) => recordWindow({},'Arena.aoe2record',active,browser);
    return {events,record};
}

test('Local video writes the final chunk before closing exactly once', async () => {
    const {events,record} = fixture();
    const job = await record();
    job.stop();
    job.stop();
    assert.equal((await job.done).size,10);
    assert.deepEqual(events,['Arena.mp4','create','protect','first','last','close','release']);
});

test('Closed preview and existing files do not start a recording', async () => {
    const {events,record} = fixture({size:13});
    assert.equal(await record(() => false),undefined);
    await assert.rejects(record(), /exists/);
    assert.deepEqual(events,['Arena.mp4','Arena.mp4']);
});

test('Failed local writes stop the recorder and abort the output', async () => {
    const {events,record} = fixture({broken:true});
    const job = await record();
    await assert.rejects(job.done, /write/);
    assert.deepEqual(events,['Arena.mp4','create','protect','abort','release']);
});
