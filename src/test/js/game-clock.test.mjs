import test from 'node:test';
import assert from 'node:assert/strict';
import {clockTracker,parseGameTime,readClock} from '../../main/resources/static/game-clock.js';

test('Time entry accepts both HUD time and total minutes up to the exact replay duration', () => {
    const parse = str => parseGameTime(str,4143000);
    assert.equal(parse('0:00'),0);
    assert.equal(parse(' 04:48 '),288000);
    assert.equal(parse('00:04:48'),288000);
    assert.equal(parse('69:03'),4143000);
    assert.equal(parse('01:09:03'),4143000);
    for (const bad of ['','-1:00','4:8','01:09:04','00:69:03','01:08:60','69:04']) {
        assert.equal(parse(bad),null);
    }
});

test('Clock locks after confirmation, stays paused and never projects past missing frames', () => {
    const update=clockTracker(4143000);
    assert.equal(update(288,0),null);
    assert.equal(update(288,250),288000);
    assert.equal(update(288,5000),null);
    assert.equal(update(288,5250),288000);
    assert.equal(update(289,5500),289000);
    assert.equal(update(2153,5750),null);
    assert.equal(update(2153,6000),null);
    assert.equal(update(4144,6250),null);
    assert.equal(update(null,6500),null);
    assert.equal(update(290,6750),null);
    assert.equal(update(291,7000),291000);
});

test('A rewind requires a new advancing sequence and a frozen misread is ignored', () => {
    const update=clockTracker(400000);
    update(280,0);
    assert.equal(update(281,250),281000);
    assert.equal(update(20,500),null);
    assert.equal(update(20,750),null);
    assert.equal(update(21,1000),null);
    assert.equal(update(22,1250),22000);
});

// Synthetic 5 x 7 glyphs, independent of OS fonts, user files and the game.
const shapes = {
    0:[14,17,17,17,17,17,14], 4:[2,6,10,18,31,2,2], 8:[14,17,17,14,17,17,14]
};
const templates=Object.entries(shapes).map(([n,rows])=>({
    n:Number(n),vector:rows.flatMap(row=>[4,3,2,1,0].map(bit=>row>>bit & 1))
}));
function frame(digits) {
    const width=62, height=14, data=new Uint8ClampedArray(width*height*4);
    const dot=(x,y)=>data.fill(255,4*(width*y+x),4*(width*y+x+1));
    for (const x of [20,40]) {
        dot(x,4);
        dot(x,8);
    }
    for (const [i,digit] of [...digits].entries()) {
        const x0=[4,12,24,32,44,52][i];
        shapes[digit].forEach((row,y)=>{
            for (let x=0;x<5;x++) if (row & (16>>x)) dot(x0+x,y+2);
        });
    }
    return {width,height,data};
}

test('Two colons and six readable digits form a valid time', () => {
    assert.equal(readClock(frame('000448'),templates),288);
    assert.equal(readClock(frame('000000'),templates),0);
    assert.equal(readClock(frame('000488'),templates),null);
    assert.equal(readClock(frame('008800'),templates),null);
    const hidden=frame('000448');
    hidden.data.fill(0);
    assert.equal(readClock(hidden,templates),null);
});
