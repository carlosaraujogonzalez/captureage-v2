// The game HUD draws HH:MM:SS in white on a dark strip. Look for its four
// punctuation dots before comparing the six digits. Only the top strip is read.
const COLS = 5, ROWS = 7;

function brightness({data,width,height}) {
    const pixels = new Uint8Array(width*height);
    for (let i=0; i<pixels.length; i++) {
        const j = i*4;
        pixels[i] = (data[j]+2*data[j+1]+data[j+2])/4;
    }
    return {pixels,width,height};
}

// Fit the ink bounds into a small grid. Integrate the area of each source
// pixel so the same comparison works at different HUD and capture scales.
function glyph({pixels,width,height}, x0,y0,x1,y1, threshold) {
    if (x0 < 0 || x1 > width || y1 > height) return;
    let left=x1, top=y1, right=x0, bottom=y0, peak=0;
    for (let y=Math.max(0,y0); y<y1; y++) for (let x=x0; x<x1; x++) {
        const value = pixels[y*width+x];
        if (value < threshold) continue;
        left=Math.min(x,left); top=Math.min(y,top);
        right=Math.max(x+1,right); bottom=Math.max(y+1,bottom);
        peak=Math.max(peak,value);
    }
    if (right-left<2 || bottom-top<4) return;
    const dx = COLS/(right-left), dy = ROWS/(bottom-top);
    const vector = new Float32Array(COLS*ROWS);
    const floor = threshold*.63;
    for (let y=top; y<bottom; y++) for (let x=left; x<right; x++) {
        const ink = (pixels[y*width+x]-floor)/(peak-floor);
        if (ink<=0) continue;
        const u=(x-left)*dx, v=(y-top)*dy;
        for (let j=Math.floor(v); j<Math.min(ROWS,v+dy); j++)
            for (let i=Math.floor(u); i<Math.min(COLS,u+dx); i++)
                vector[j*COLS+i] += ink*(Math.min(i+1,u+dx)-Math.max(i,u))*(Math.min(j+1,v+dy)-Math.max(j,v));
    }
    return {vector,top,bottom};
}

export function digitTemplates() {
    const canvas = document.createElement('canvas');
    canvas.width=320; canvas.height=36;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    const templates=[];
    for (const font of ['"Times New Roman"', 'Georgia', 'Arial', 'serif']) {
        for (const size of [8,9,10,11,12,13,15,16,18,20]) for (const weight of [400,700]) {
            ctx.fillStyle = '#303030';
            ctx.fillRect(0,0,320,36);
            ctx.fillStyle='white';
            ctx.font=weight+' '+size+'px '+font;
            for (let n=0; n<10; n++) ctx.fillText(String(n),32*n+4,26);
            const img = brightness(ctx.getImageData(0,0,320,36));
            for (let n=0; n<10; n++) {
                const sample = glyph(img,32*n,0,32*n+32,36,148);
                if (sample) templates.push({n,vector:sample.vector});
            }
        }
    }
    return templates;
}

function classify(vector,templates) {
    let n, loss=Infinity;
    for (const sample of templates) {
        let d=0;
        for (let i=0; i<vector.length; i++) d+=(sample.vector[i]-vector[i])**2;
        if (d<loss) { n=sample.n; loss=d; }
    }
    return {n,loss:loss/vector.length};
}

function findDots({pixels,width,height}, threshold) {
    const seen = new Uint8Array(pixels.length);
    const dots = [];
    for (let p=0; p<pixels.length; p++) {
        if (seen[p] || pixels[p]<threshold) continue;
        const queue = [p];
        seen[p]=1;
        let left=width, right=0, bottom=0;
        const top = Math.floor(p/width);
        while (queue.length) {
            const point = queue.pop(), x=point%width, y=Math.floor(point/width);
            left=Math.min(x,left); right=Math.max(x,right); bottom=Math.max(y,bottom);
            for (const q of [x ? point-1 : -1,x+1<width ? point+1 : -1,point-width,point+width]) {
                if (!seen[q] && pixels[q]>=threshold) { seen[q]=1; queue.push(q); }
            }
        }
        const w=right-left+1, h=bottom-top+1;
        if (w<=6 && h<=6 && w<=2*h && h<=2*w) dots.push({x:(left+right+1)/2,y:(top+bottom+1)/2,w,h,bottom:bottom+1});
    }
    return dots;
}

function readPair(img,a,b,templates,threshold) {
    // Colons are separated by two tabular digits plus the width of one colon.
    const d=b.x-a.x, bottom=Math.round((a.bottom+b.bottom)/2);
    const digits=[];
    let error=0;
    for (const offset of [-.7,-.3,.3,.7,1.3,1.7]) {
        const left=Math.round(a.x+(offset-.19)*d);
        const right=Math.round(a.x+(offset+.19)*d);
        const sample=glyph(img,left,bottom-Math.round(d*.7),right,bottom+1,threshold);
        if (!sample || Math.abs(sample.bottom-bottom)>2 || sample.bottom-sample.top<d*.32) return;
        const {n,loss}=classify(sample.vector,templates);
        if (loss>.16) return;
        digits.push(n);
        error+=loss;
    }
    const [h1,h2,m1,m2,s1,s2]=digits;
    if (m1>5 || s1>5) return;
    return {seconds:((10*h1+h2)*60+10*m1+m2)*60+10*s1+s2, error:error/6};
}

export function readClock(image,templates) {
    const img=brightness(image);
    let best;
    for (const threshold of [165,205,138]) {
        const dots=findDots(img,threshold);
        if (dots.length>250) continue;
        const colons=[];
        for (const low of dots) for (const high of dots) {
            const gap=low.y-high.y;
            if (gap>=2 && gap<=18 && gap>=1.5*Math.max(low.h,high.h) && Math.abs(high.x-low.x)<=1)
                colons.push({...low,gap});
        }
        // A very busy frame isn't a sufficiently clear clock. Bound the work
        // even when a window with an unrelated grid of dots is selected.
        if (colons.length>64) continue;
        let attempts=0;
        for (const a of colons) for (const b of colons) {
            const d=b.x-a.x;
            if (d<9 || d>64 || Math.abs(a.y-b.y)>1 || Math.abs(a.gap-b.gap)>1 ||
                a.gap<d*.15 || a.gap>d*.45 || Math.max(a.w,b.w)>.23*d) continue;
            if (++attempts>12) return null;
            const candidate=readPair(img,a,b,templates,threshold);
            if (candidate && (!best || candidate.error<best.error)) best=candidate;
        }
    }
    return best?.error<.105 ? best.seconds : null;
}

export function parseGameTime(text,endMs) {
    const parts = /^(?:(\d{1,2}):([0-5]\d)|(\d{1,4})):([0-5]\d)$/.exec(text.trim());
    if (!parts) return null;
    const minutes = parts[3] == null ? Number(parts[1])*60+Number(parts[2]) : Number(parts[3]);
    const ms = (minutes*60+Number(parts[4]))*1000;
    return ms<=endMs ? ms : null;
}

// Require consecutive compatible observations. Never extrapolate when pixels
// disappear. After a jump, wait for a moving sequence or an explicit restart.
export function clockTracker(endMs) {
    let last, candidate, changes=0;
    const consistent = (from,sec,now) => from && now>=from.time &&
        sec>=from.sec && sec-from.sec<=Math.ceil((now-from.time)*4/1000);
    return (sec,now) => {
        if (!Number.isInteger(sec) || sec<0 || sec*1000>endMs) {
            candidate=null;
            return null;
        }
        const next={sec,time:now};
        if (!consistent(candidate,sec,now) || now-candidate.time>1500) {
            candidate=next;
            changes=0;
            return null;
        }
        if (candidate.sec!==sec) changes++;
        candidate=next;
        if (last && !consistent(last,sec,now) && changes<2) return null;
        last=next;
        changes=0;
        return sec*1000;
    };
}

let templates;
export function followWindowClock(video,endMs,update) {
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const observe=clockTracker(endMs);
    let previous, observedAt=performance.now();
    const timer=setInterval(() => {
        if (document.hidden) return;
        const now=performance.now();
        let sec=null;
        try {
            const width=Math.floor(video.videoWidth*.4), height=Math.floor(video.videoHeight*.1);
            if (video.readyState>=2 && width>0 && height>0) {
                templates ??= digitTemplates();
                if (canvas.width!==width) canvas.width=width;
                if (canvas.height!==height) canvas.height=height;
                ctx.drawImage(video,Math.floor(video.videoWidth*.3),0,width,height,0,0,width,height);
                sec=readClock(ctx.getImageData(0,0,width,height),templates);
            }
        } catch { /* An unreadable frame is handled the same as a hidden clock. */ }
        const ms=observe(sec,now);
        if (ms!==null) observedAt=now;
        if (ms===previous || (ms===null && now-observedAt<1500)) return;
        previous=ms;
        update(ms);
    },250);
    return () => clearInterval(timer);
}
