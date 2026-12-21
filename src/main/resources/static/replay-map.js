export const colors = ['','#67afff','#ff8276','#6fe38b','#ffe85c','#4ee5eb','#ee83ec','#ccc','#ffac58'];

function terrainColor(id) {
    if ([1,4,15,22,23,28].includes(id)) return '#2b607a';
    if ([10,12,13,20,21].includes(id)) return '#244934';
    if ([2,14,25,32,41].includes(id)) return '#8d7b50';
    return '#5b7049';
}

function drawOpening(ctx, initial, width, step) {
    for (const o of initial) {
        const x = o.x*width, y = o.y*width;
        if (o.kind === 'tree' || o.kind === 'wall') {
            ctx.fillStyle = o.player ? colors[o.player] : '#153d2a';
            ctx.fillRect(x-step/2, y-step/2, step*.95, step*.95);
        }
    }
    const palette = {gold:'#ffce4b', stone:'#d4dde6', berries:'#dc8785'};
    for (const o of initial) {
        const x = o.x*width, y = o.y*width;
        ctx.strokeStyle = '#08131f';
        ctx.lineWidth = 2;
        if (palette[o.kind]) {
            ctx.fillStyle = palette[o.kind];
            ctx.beginPath();
            ctx.moveTo(x,y-5);
            ctx.lineTo(x+5,y);
            ctx.lineTo(x,y+5);
            ctx.lineTo(x-5,y);
            ctx.closePath();
            ctx.stroke();
            ctx.fill();
        } else if (o.kind === 'tc' || o.kind === 'relic') {
            ctx.fillStyle = o.player ? colors[o.player] : '#ffe4bb';
            ctx.font = o.player ? 'bold 22px system-ui' : 'bold 26px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 6;
            const label = o.player ? 'CU '+o.player : '✦';
            ctx.strokeText(label,x,y);
            ctx.fillText(label,x,y);
        }
    }
}

export function createMap(canvas, {tiles, size, initial}) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const step = width/size;
    const base = document.createElement('canvas');
    base.width = base.height = width;
    const g = base.getContext('2d');
    tiles.forEach((id, i) => {
        g.fillStyle = terrainColor(id);
        g.fillRect(i%size*step, Math.floor(i/size)*step, step+1, step+1);
    });
    const opening = document.createElement('canvas');
    opening.width = opening.height = width;
    const start = opening.getContext('2d');
    start.drawImage(base,0,0);
    drawOpening(start,initial,width,step);

    return function draw(frame, showStart, showCamera) {
        ctx.drawImage(showStart ? opening : base, 0,0);
        // Outlines mark cumulative build requests, never live buildings.
        for (const e of frame.builds) {
            const x = e.x*width, y = e.y*width;
            if (e.type === 105) {
                ctx.strokeStyle = colors[e.player];
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(x,y);
                ctx.lineTo(e.x2*width,e.y2*width);
                ctx.stroke();
                continue;
            }
            ctx.lineWidth = 5;
            ctx.strokeStyle = '#101925';
            ctx.strokeRect(x-6,y-6,12,12);
            ctx.lineWidth = 3;
            ctx.strokeStyle = colors[e.player];
            ctx.strokeRect(x-6,y-6,12,12);
        }
        for (const e of frame.targets) {
            const age = (frame.ms-e.ms)/8000;
            ctx.globalAlpha = 1-age;
            ctx.fillStyle = colors[e.player];
            ctx.strokeStyle = '#101925';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(e.x*width,e.y*width,6+age*12,0,Math.PI*2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (showCamera && frame.camera) {
            const x = frame.camera.x*width, y = frame.camera.y*width;
            ctx.beginPath();
            ctx.arc(x,y,21,0,Math.PI*2);
            ctx.moveTo(x-31,y); ctx.lineTo(x-12,y);
            ctx.moveTo(x+12,y); ctx.lineTo(x+31,y);
            ctx.moveTo(x,y-31); ctx.lineTo(x,y-12);
            ctx.moveTo(x,y+12); ctx.lineTo(x,y+31);
            ctx.strokeStyle = '#111c2a';
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#fff';
            ctx.stroke();
        }
    };
}
