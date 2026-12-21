// Only write to a file chosen by the user. Keep memory bounded even for long games.
export function canRecord() {
    return typeof window.showSaveFilePicker === 'function' &&
        !!window.MediaRecorder?.isTypeSupported('video/mp4');
}

export async function recordWindow(stream, name, stillActive, browser = window) {
    const handle = await browser.showSaveFilePicker({
        suggestedName: name.replace(/\.aoe2record$/i, '') + '.mp4',
        types: [{description:'Vídeo MP4', accept:{'video/mp4':['.mp4']}}],
        excludeAcceptAllOption:true
    });
    if (!stillActive()) return;
    if ((await handle.getFile()).size) throw Error('exists');
    const recorder = new browser.MediaRecorder(stream, {mimeType:'video/mp4', videoBitsPerSecond:4_000_000});
    const writer = await handle.createWritable();
    if (!stillActive()) {
        await writer.abort();
        return;
    }

    let failed = false, pending = 0, bytes = 0, writes = Promise.resolve();
    const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop();
    };
    const fail = () => { failed = true; stop(); };
    const unload = event => { event.preventDefault(); event.returnValue = true; };
    recorder.onerror = fail;
    recorder.ondataavailable = ({data}) => {
        if (failed || !data.size) return;
        pending += data.size;
        if (pending > 64 * 1024 * 1024) return fail();
        writes = writes.then(async () => {
            if (!failed) await writer.write(data);
            pending -= data.size;
            bytes += data.size;
        }).catch(fail);
    };
    const done = new Promise((resolve, reject) => {
        recorder.onstop = async () => {
            try {
                await writes;
                if (!bytes || failed) throw Error('write');
                await writer.close();
                resolve(await handle.getFile());
            } catch (error) {
                await writer.abort().catch(() => {});
                reject(error);
            } finally {
                browser.removeEventListener('beforeunload', unload);
            }
        };
    });
    try {
        recorder.start(1000);
        browser.addEventListener('beforeunload', unload);
    } catch (error) {
        await writer.abort();
        throw error;
    }
    return {stop,done};
}

// The game may run faster than wall time. One anchor applies until a pause or rate change.
export function videoClock(startSeconds, startMs, rate) {
    return {
        gameMs: seconds => Math.round(startMs + (seconds - startSeconds)*1000*rate),
        videoSeconds: ms => startSeconds + (ms - startMs)/(1000*rate)
    };
}
