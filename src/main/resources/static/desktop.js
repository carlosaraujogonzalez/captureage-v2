import {readCard} from './caderec.js';
import {configureEngine} from './replay-engine.js';
import {clock} from './timeline.js';

const headers = {'X-CaptureAge-Desktop':'1'};
const byId = id => document.getElementById(id);
const read = byId('sampleReplay');
const report = byId('observationStatus');
const messages = {
    disabled: 'La prueba de estados está desactivada. No se necesita para reproducir archivos.',
    unavailable: 'El servicio local no ha respondido. La biblioteca sigue disponible.',
    denied: 'Acceso rechazado por el servicio de reproducción.',
    incompatible: 'La interfaz no es compatible o la respuesta supera el límite.',
    busy: 'Ya hay una comprobación en curso.',
    no_frames: 'El servicio ha respondido sin fotogramas. Comprueba que la repetición está en marcha.'
};

export async function steamFiles() {
    const result = await fetch('/api/desktop/recordings',{headers,cache:'no-store'});
    if (!result.ok) throw Error('Biblioteca no disponible');
    const {recordings,observationEnabled} = await result.json();
    configureEngine(observationEnabled);
    read.hidden = !observationEnabled;
    if (!observationEnabled) report.textContent = messages.disabled;
    else if (!report.textContent) report.textContent = 'Solo para una repetición terminada y abierta en el juego.';
    return recordings.map(entry => ({
        id:entry.id,
        steamName:entry.name,
        name:'Steam · '+entry.profile+' · '+entry.name,
        lastModified:entry.modified,
        size:entry.size,
        async arrayBuffer() {
            const response = await fetch('/api/desktop/recordings/'+encodeURIComponent(entry.id),
                {headers,cache:'no-store'});
            if (!response.ok) throw Error('El archivo ha cambiado o ya no está disponible. Pulsa Actualizar.');
            return response.arrayBuffer();
        }
    }));
}

export function desktopControls() {
    byId('desktopTools').hidden = false;
    byId('steam').hidden = false;
    const input = byId('cadeFile');
    const card = byId('cadeCard');
    byId('openCard').onclick = () => input.click();
    input.onchange = async () => {
        const file = input.files[0];
        if (!file) return;
        input.value = '';
        byId('openCard').disabled = true;
        try {
            const info = await readCard(file);
            card.textContent = [info.map,info.durationMs && clock(info.durationMs),info.players.join(' · ')]
                .filter(Boolean).join(' — ');
        } catch {
            card.textContent = 'No se pudo leer la ficha. Para reproducir un .caderec, ábrelo con CaptureAge.';
        } finally {
            byId('openCard').disabled = false;
        }
    };
    read.onclick = async () => {
        read.disabled = true;
        report.textContent = 'Leyendo una muestra del servicio de repetición…';
        try {
            const result = await fetch('/api/desktop/observation',{method:'POST',headers});
            if (!result.ok) throw Error();
            const r = await result.json();
            const version = r.gameBuild ? 'Juego '+r.gameBuild+' · API '+r.apiVersion+' · ' : '';
            report.textContent = version + (r.status === 'sampled'
                ? r.frames+' fotogramas · Reloj '+r.firstClock+' → '+r.lastClock+
                  ' · Eventos de la muestra ('+r.entityKilled+' eliminaciones, '+r.trades+' operaciones de mercado, '+r.tributes+' tributos)'
                : messages[r.status] || messages.unavailable);
        } catch {
            report.textContent = messages.unavailable;
        } finally {
            read.disabled = false;
        }
    };
}
