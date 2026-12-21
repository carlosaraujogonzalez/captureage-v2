import {canRecord, recordWindow, videoClock} from './local-video.js';
import {followWindowClock, parseGameTime} from './game-clock.js';

// The game runs independently of the timeline. No media is sent to the server.
const el = id => document.getElementById(id);
const desktop = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).has('desktop');
const headers = {'X-CaptureAge-Desktop':'1'};
const mode = el('gameMode'), panel = el('gamePanel'), video = el('gameVideo');
const status = el('gameStatus'), fileStatus = el('fileStatus');
const picker = el('pickGame'), prepare = el('prepareReplay'), profiles = el('steamDestination');
const speed = el('replaySpeed');
const save = el('saveVideo'), open = el('openVideo'), recordStatus = el('recordStatus');
const follow = el('followClock');
const saved = new Map(); // Only files just recorded in this tab, keyed by exact replay content.
let capture, videoURL, clock, cancelFollow;
let current, previousSpeed, generation = 0;

function stopFollowing() {
    if (!cancelFollow) return;
    cancelFollow();
    cancelFollow=null;
    follow.checked=false;
    el('btnTogglePlay').hidden=speed.hidden=false;
    status.textContent='Análisis manual · Activa «Seguir reloj» para volver a la partida.';
}

function startFollowing() {
    if (!current || !video.srcObject || cancelFollow) return;
    current.pause();
    follow.checked=true;
    el('btnTogglePlay').hidden=speed.hidden=true;
    status.textContent='Buscando el reloj en la parte superior de la ventana…';
    cancelFollow=followWindowClock(video,current.end,ms => {
        if (ms===null) {
            status.textContent='Reloj sin confirmar · Análisis detenido. Muestra el reloj del juego o ajusta el tiempo a mano.';
            return;
        }
        current.adjust(ms);
        const message='Siguiendo el reloj del juego · Lectura local experimental.';
        if (status.textContent!==message) status.textContent=message;
    });
}
follow.onchange=() => follow.checked ? startFollowing() : stopFollowing();

function stopStream() {
    generation++;
    stopFollowing();
    el('followLabel').hidden=true;
    capture?.stop();
    capture = null;
    video.ontimeupdate = video.onseeked = video.onerror = null;
    video.pause();
    const stream = video.srcObject;
    video.srcObject = null;
    stream?.getTracks().forEach(track => track.stop());
    if (videoURL) {
        URL.revokeObjectURL(videoURL);
        video.removeAttribute('src');
        video.load();
        videoURL = clock = null;
    }
    video.controls = false;
    save.hidden = recordStatus.hidden = el('savedHint').hidden = el('rateLabel').hidden = true;
    el('btnTogglePlay').hidden = el('liveHint').hidden = open.hidden = false;
    speed.setAttribute('aria-label','Velocidad');
    video.hidden = el('gameAlign').hidden = el('stopGameView').hidden = el('expandGame').hidden = true;
    el('gameSetup').hidden = picker.hidden = picker.disabled = false;
    el('gameTime').value = '';
    status.textContent = '';
}

function closePanel() {
    stopStream();
    if (!panel.hidden) speed.value = previousSpeed;
    panel.hidden = true;
    mode.textContent = 'Ver con AoE2 DE';
    mode.setAttribute('aria-expanded','false');
}

export const gameView = {
    visible: () => !panel.hidden,
    seek(ms) {
        stopFollowing();
        if (!clock) return false;
        const seconds = clock.videoSeconds(ms);
        video.pause();
        if (seconds < 0 || seconds > video.duration) {
            status.textContent = 'Este momento queda fuera del vídeo con el ajuste actual.';
        } else {
            video.currentTime = seconds;
            current.adjust(ms);
            status.textContent = 'Vídeo en pausa · Posición aproximada de la orden.';
        }
        return true;
    },
    reset() {
        closePanel();
        current = null;
        mode.hidden = true;
        profiles.replaceChildren();
        el('prepareTools').hidden = true;
        el('gameFilename').textContent = fileStatus.textContent = '';
    },
    async bind({bytes,...context}) {
        if (!desktop) return;
        current = context;
        try {
            const digest = await crypto.subtle.digest('SHA-256',bytes);
            context.fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
        } catch { /* Local viewing still works without a fingerprint. */ }
        if (current !== context) return;
        mode.hidden = false;
        const earlier = saved.get(context.fingerprint);
        if (earlier) {
            mode.click();
            speed.value = earlier.rate;
            playVideo(earlier.file);
        }
    }
};

async function describe(ctx) {
    const {file,matchUuid,approximate,signal} = ctx;
    if (file) {
        fileStatus.textContent = file.steamName
            ? 'Este archivo ya está en la carpeta de Steam. No hace falta copiarlo.'
            : 'Si el archivo está fuera de savegame, cópialo allí antes de abrir el juego.';
        el('gameFilename').textContent = file.steamName || file.name;
        return;
    }
    if (approximate || !/^[1-9][0-9]*$/.test(matchUuid)) {
        fileStatus.textContent = 'La coincidencia no es exacta. Abre el archivo correcto desde Play local.';
        return;
    }
    fileStatus.textContent = 'Buscando perfiles de Steam…';
    try {
        const response = await fetch('/api/desktop/destinations',{headers,signal,cache:'no-store'});
        if (!response.ok) throw Error();
        const folders = await response.json();
        if (current !== ctx) return;
        if (!folders.length) {
            fileStatus.textContent = 'No se encontró la carpeta de Steam. Copia el archivo en la carpeta de partidas guardadas de AoE2 DE.';
            return;
        }
        if (!ctx.fingerprint) throw Error();
        profiles.replaceChildren();
        if (folders.length > 1) profiles.add(new Option('Selecciona tu perfil',''));
        for (const folder of folders) profiles.add(new Option('Steam · …'+folder.profile,folder.id));
        prepare.disabled = !profiles.value;
        el('gameFilename').textContent = 'CaptureAgeV2-'+matchUuid+'.aoe2record';
        fileStatus.textContent = 'Guarda el archivo del historial en el perfil que utilizarás en el juego.';
        el('prepareTools').hidden = false;
    } catch {
        if (current === ctx) fileStatus.textContent = 'No se pudo preparar la copia. Vuelve a abrir la partida.';
    }
}

profiles.onchange = () => { prepare.disabled = !profiles.value; };
prepare.onclick = async () => {
    const ctx = current;
    if (!ctx || !profiles.value || !ctx.fingerprint) return;
    prepare.disabled = profiles.disabled = true;
    fileStatus.textContent = 'Guardando copia…';
    try {
        const res = await fetch('/api/desktop/destinations/'+encodeURIComponent(profiles.value)+'/recordings/'+ctx.matchUuid,{
            method:'POST',signal:ctx.signal,headers:{...headers,'X-Recording-SHA256':ctx.fingerprint}
        });
        if (current !== ctx) return;
        if (res.status === 409) {
            fileStatus.textContent = 'Ya existe otro archivo con ese nombre. Se ha conservado intacto.';
            return;
        }
        if (!res.ok) throw Error();
        const result = await res.json();
        if (current !== ctx) return;
        fileStatus.textContent = result.created ? 'Copia guardada. Busca este nombre en Repeticiones.' : 'Ya está guardada esa misma partida.';
        el('gameFilename').textContent = result.name;
        el('prepareTools').hidden = true;
    } catch {
        if (current === ctx) fileStatus.textContent = 'No se pudo guardar. Comprueba el perfil y vuelve a abrir la grabación.';
    } finally {
        if (current === ctx) prepare.disabled = profiles.disabled = false;
    }
};

mode.onclick = () => {
    if (!current) return;
    current.pause();
    if (!panel.hidden) {
        closePanel();
        current.render();
        return;
    }
    previousSpeed = speed.value;
    speed.value = '1';
    panel.hidden = false;
    mode.textContent = 'Volver al mapa';
    mode.setAttribute('aria-expanded','true');
    if (!current.described) {
        current.described = true;
        profiles.disabled = false;
        describe(current);
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
        picker.disabled = true;
        status.textContent = 'Este navegador no admite la vista de ventana. Prueba con Chrome o Edge en el PC.';
    }
};

picker.onclick = async () => {
    const attempt = ++generation;
    picker.disabled = true;
    status.textContent = 'En el selector del navegador elige Ventana y después AoE2 DE.';
    let stream;
    try {
        stream = await navigator.mediaDevices.getDisplayMedia({
            video:{displaySurface:'window'}, audio:false, monitorTypeSurfaces:'exclude',
            selfBrowserSurface:'exclude', surfaceSwitching:'exclude'
        });
        const track = stream.getVideoTracks()[0];
        if (attempt !== generation || !track || track.getSettings().displaySurface !== 'window') {
            stream.getTracks().forEach(t => t.stop());
            if (attempt === generation) status.textContent = 'Solo se admite una ventana, no una pantalla o pestaña.';
            return;
        }
        track.onended = () => { if (attempt === generation) stopStream(); };
        video.srcObject = stream;
        await video.play();
        if (attempt !== generation) return;
        el('gameSetup').hidden = picker.hidden = open.hidden = true;
        video.hidden = el('stopGameView').hidden = el('gameAlign').hidden = false;
        el('expandGame').hidden = !document.fullscreenEnabled;
        speed.value='1.7';
        el('followLabel').hidden=false;
        startFollowing();
        save.hidden = !canRecord();
        save.disabled = false;
        save.textContent = 'Grabar vídeo local';
        recordStatus.hidden = false;
        recordStatus.textContent = save.hidden ? 'Para guardar vídeo, usa Chrome o Edge actualizado en el PC.'
            : 'Grabar guarda solo esta ventana en un MP4 sin audio. Reserva unos 2 GB por hora.';
    } catch (error) {
        stream?.getTracks().forEach(t => t.stop());
        if (attempt !== generation) return;
        stopStream();
        status.textContent = error.name === 'NotAllowedError' ? 'No se ha compartido ninguna ventana.'
            : 'No se pudo mostrar la ventana. Prueba con el juego en modo ventana.';
    } finally {
        if (attempt === generation) picker.disabled = false;
    }
};
save.onclick = async () => {
    save.disabled = true;
    if (capture) {
        recordStatus.textContent = 'Finalizando el MP4…';
        capture.stop();
        return;
    }
    const attempt = generation, ctx = current, rate = speed.value;
    const name = ctx.file?.steamName || ctx.file?.name || 'CaptureAgeV2-'+ctx.matchUuid;
    try {
        const job = await recordWindow(video.srcObject,name,() => attempt === generation);
        if (!job) return;
        capture = job;
        save.disabled = false;
        save.textContent = '■ Detener y guardar';
        recordStatus.textContent = '● Grabando la ventana seleccionada sin audio. Detén la grabación antes de cerrar la pestaña.';
        const file = await job.done;
        if (ctx.fingerprint) saved.set(ctx.fingerprint,{file,rate});
        if (attempt === generation) recordStatus.textContent = 'Guardado en tu PC · '+file.name+
            (ctx.fingerprint ? '. Al volver a abrir esta partida en la misma pestaña verás el vídeo.' : '');
    } catch (error) {
        if (attempt !== generation) return;
        recordStatus.textContent = error.name === 'AbortError' ? 'Grabación cancelada.'
            : error.message === 'exists' ? 'Elige un nombre de archivo nuevo para conservar el vídeo anterior.'
            : 'No se pudo guardar el vídeo. Comprueba los permisos y el espacio disponible.';
    } finally {
        if (attempt === generation) {
            capture = null;
            save.disabled = false;
            save.textContent = 'Grabar vídeo local';
        }
    }
};

function playVideo(file) {
    current.pause();
    stopStream();
    const attempt = generation;
    videoURL = URL.createObjectURL(file);
    el('gameSetup').hidden = picker.hidden = open.hidden = true;
    el('btnTogglePlay').hidden = el('liveHint').hidden = true;
    el('savedHint').hidden = el('rateLabel').hidden = false;
    speed.setAttribute('aria-label','Ritmo al grabar');
    video.hidden = el('stopGameView').hidden = el('gameAlign').hidden = false;
    video.controls = true;
    clock = videoClock(0,0,Number(speed.value));
    current.adjust(0);
    video.ontimeupdate = video.onseeked = () => {
        current.adjust(Math.max(0,Math.min(current.end,clock.gameMs(video.currentTime))));
    };
    status.textContent = 'Vídeo local · '+file.name;
    video.onerror = () => {
        if (attempt !== generation) return;
        if (saved.get(current.fingerprint)?.file === file) saved.delete(current.fingerprint);
        stopStream();
        status.textContent = 'No se pudo abrir el vídeo. Selecciona de nuevo un archivo compatible.';
    };
    video.src = videoURL;
    video.play().catch(() => {
        if (attempt === generation) status.textContent = 'Pulsa Play en el vídeo para empezar.';
    });
}
open.onclick = () => el('videoFile').click();
el('videoFile').onchange = event => {
    const file = event.target.files[0];
    if (file && current && !panel.hidden) playVideo(file);
    event.target.value = '';
};
speed.onchange = () => {
    if (clock) {
        clock = videoClock(0,0,Number(speed.value));
        video.ontimeupdate();
        status.textContent = 'Ritmo cambiado. Ajusta el análisis al reloj visible del vídeo.';
    }
};
el('stopGameView').onclick = stopStream;
el('expandGame').onclick = () => video.requestFullscreen().catch(() => {
    status.textContent = 'No se pudo activar la pantalla completa.';
});
el('alignTime').onclick = () => {
    const ms = parseGameTime(el('gameTime').value,current.end);
    if (ms===null) {
        status.textContent = 'Indica un tiempo válido de esta partida en mm:ss o hh:mm:ss.';
        return;
    }
    stopFollowing();
    current.adjust(ms);
    if (clock) clock = videoClock(video.currentTime,ms,Number(speed.value));
    status.textContent = clock ? 'Análisis ajustado al vídeo.' : 'Análisis ajustado. Revisa la velocidad y pulsa Play si está en pausa.';
};
window.addEventListener('pagehide',stopStream);
