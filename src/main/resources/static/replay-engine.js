import {clock} from './timeline.js';

const el = id => document.getElementById(id);
const connect=el('engineConnect'), stop=el('engineStop'), player=el('enginePlayer');
const status=el('engineStatus'), reply=el('engineReply');
const buttons=[...document.querySelectorAll('button[data-engine]')];
const endpoint='/api/desktop/engine';
const errors = {
    disabled: 'Servicio sin configurar.',
    unavailable: 'El servicio local no responde. Comprueba que admite esta conexión.',
    denied: 'El servicio ha rechazado el acceso.',
    incompatible: 'El servicio no admite esta operación.',
    timeout: 'Tiempo de espera agotado. Comprueba el estado en el juego.',
    busy: 'Ya hay una sesión conectada en otra pestaña.',
    waiting: 'Esperando datos de una repetición. Los controles se habilitan al recibirlos.',
    no_frames: 'No se recibieron datos de la partida. Inicia la repetición antes de conectar.',
    ended: 'El servicio ha terminado de enviar datos.',
    closed: 'Sesión cerrada.',
    clock_reset: 'El reloj retrocedió. Vuelve a conectar para iniciar un recuento nuevo.',
    rejected: 'El motor no confirmó el cambio solicitado.',
    not_ready: 'Se necesita una repetición activa.',
    invalid: 'Elige un jugador del 1 al 8.'
};

let configured=false, session, timer, ready=false, sending=false, generation=0, lastRows;
function refreshButtons() {
    for (const button of buttons) button.disabled=!ready || sending;
    player.disabled=!ready || sending;
}
function reset() {
    clearTimeout(timer);
    generation++;
    ready=sending=false;
    session=null;
    lastRows=null;
    connect.hidden=false;
    connect.disabled=false;
    stop.hidden=true;
    refreshButtons();
}
async function request(path,method='GET') {
    const res=await fetch(endpoint+path,{
        method,cache:'no-store',headers:{'X-CaptureAge-Desktop':'1'},
        signal:AbortSignal.timeout(6000), keepalive:method==='DELETE'
    });
    if (!res.ok) throw Error();
    if (method!=='DELETE') return res.json();
}

function showData(r) {
    el('engineData').hidden=false;
    el('engineTick').textContent=clock(r.tick);
    el('engineTotals').textContent='Operaciones de mercado '+r.market+' · Tributos '+r.tributes+
        ' · Entidades eliminadas '+r.removals;
    el('engineStream').textContent='Motor '+r.build+' · API '+r.api+' · Reloj recibido '+r.tick+
        ' (interpretado en ms) · '+r.frames+' fotogramas · '+r.patches+' con cambios · '+
        r.reversePatches+' con cambios inversos · '+r.skippedSteps+' pasos omitidos';
    const rows=JSON.stringify(r.players);
    if (rows===lastRows) return;
    lastRows=rows;
    const table=el('enginePlayers');
    table.replaceChildren();
    for (const p of r.players) {
        const row=table.insertRow();
        for (const value of ['J'+p.id,p.market,p.sent,p.received]) row.insertCell().textContent=value;
    }
    if (!r.players.length) {
        const cell=table.insertRow().insertCell();
        cell.colSpan=4;
        cell.textContent='Todavía no hay operaciones de mercado ni tributos identificados por jugador.';
    }
}

function update(r) {
    ready=r.status==='streaming' && r.frames>0;
    refreshButtons();
    if (r.frames>0) showData(r);
    const message=ready ? 'Conectado al motor. Los controles actúan sobre la repetición abierta en el juego.'
        : errors[r.status] || errors.unavailable;
    if (status.textContent!==message) status.textContent=message;
    if (!r.id || (!ready && r.status!=='waiting')) {
        reset();
        return;
    }
    session=r.id;
    connect.hidden=true;
    stop.hidden=false;
    const attempt=generation;
    timer=setTimeout(async () => {
        try {
            const next=await request('/'+session);
            if (generation===attempt) update(next);
        } catch {
            if (generation===attempt) disconnect(errors.unavailable);
        }
    },500);
}

function disconnect(message) {
    if (session) request('/'+session,'DELETE').catch(()=>{});
    reset();
    status.textContent=message;
    reply.textContent='';
}

export function configureEngine(enabled) {
    el('engine').hidden=false;
    if (!enabled || configured) return;
    configured=true;
    for (let i=1;i<=8;i++) player.add(new Option('Jugador '+i,String(i)));
    player.disabled=true;
    connect.hidden=false;
    status.textContent='Abre una partida terminada en el servicio local autorizado. Esta prueba controla la repetición activa, sin asociarla a un archivo del historial.';
    connect.onclick=async () => {
        const attempt=++generation;
        connect.disabled=true;
        el('engineData').hidden=true;
        reply.textContent='';
        status.textContent='Conectando al motor de repeticiones…';
        try {
            const result=await request('','POST');
            if (attempt===generation) update(result);
            else if (result.id) request('/'+result.id,'DELETE').catch(()=>{});
        } catch {
            if (attempt===generation) disconnect(errors.unavailable);
        }
    };
    stop.onclick=()=>disconnect('Desconectado. La reproducción conserva su estado en el juego.');
    window.addEventListener('pagehide',()=>disconnect(errors.closed));
    for (const button of buttons) button.onclick=async () => {
        if (!session || !ready || sending) return;
        const attempt=generation, action=button.dataset.engine;
        const query=action==='PERSPECTIVE' ? '?player='+player.value : '';
        sending=true;
        refreshButtons();
        reply.textContent='Esperando respuesta del motor…';
        try {
            const r=await request('/'+session+'/'+action+query,'POST');
            if (attempt!==generation) return;
            if (!r.accepted) reply.textContent=errors[r.status] || errors.rejected;
            else if (action==='PERSPECTIVE') reply.textContent='Perspectiva confirmada por el motor · J'+r.perspective;
            else {
                const state=action==='PAUSE' ? 'Pausa' : 'Reproducción';
                reply.textContent=state+' confirmada por el motor.'+(r.changed ? '' : ' Ya estaba en ese estado.');
            }
        } catch {
            if (attempt===generation) reply.textContent='Sin confirmación. Comprueba el estado en el juego.';
        } finally {
            if (attempt===generation) {
                sending=false;
                refreshButtons();
            }
        }
    };
}
