import { sprites } from './atlas.js';
import { steps, stride } from './gait.js';
import { effects } from './sound.js';
import { icon } from './icons.js';
const el = (id) => document.getElementById(id);

export function preferences(ready, sound, pause, refresh) {
    const prefs = el('preferences'),
        speaker = el('speaker'),
        style = el('style');
    const choices = el('resource'),
        input = el('replacement'),
        note = el('fileStatus');
    const preview = el('preview'),
        ctx = preview.getContext('2d');
    const group = (title, rows) => {
        const options = document.createElement('optgroup');
        options.label = title;
        for (const [id, name] of rows) if (name) options.append(new Option(name, id));
        choices.append(options);
    };
    group(
        'Gráficos',
        Object.entries(sprites).map(([id, s]) => [id, s[0]])
    );
    group('Sonidos', Object.entries(effects));
    choices.value = 'town';
    let art = null;
    function updateAudio() {
        const silent = sound.muted || !sound.volume;
        speaker.innerHTML = '<i>' + icon(silent ? 'mute' : 'sound') + '</i>';
        speaker.title = silent ? 'Activar sonido' : 'Silenciar';
        speaker.setAttribute('aria-label', speaker.title);
        el('volume').value = silent ? 0 : Math.round(sound.volume * 100);
        el('percent').textContent = el('volume').value + ' %';
        sound.setPlaying(sound.running);
    }
    speaker.onclick = () => {
        sound.muted = !sound.muted && sound.volume > 0;
        if (!sound.volume) sound.volume = 0.48;
        updateAudio();
    };
    el('volume').oninput = (e) => {
        sound.muted = false;
        sound.volume = Number(e.target.value) / 100;
        updateAudio();
    };
    let previewFrame;
    function previewWalk(key) {
        // Fixed ground anchor keeps the preview still as the limbs move.
        const scale = ['scout', 'knight', 'spear', 'skirmisher', 'stork', 'vulture'].includes(key) ? 58 : 78;
        const start = performance.now();
        function paint(now) {
            const frame = Math.floor((((now - start) / 1000) % 1) * steps);
            const f = art.figures.get(key, 0x5aa5ff, { frame, heading: 1 });
            ctx.clearRect(0, 0, preview.width, preview.height);
            ctx.drawImage(f.canvas, preview.width / 2 + f.x * scale, 138 + f.y * scale, f.w * scale, f.h * scale);
            previewFrame = requestAnimationFrame(paint);
        }
        paint(start);
    }
    function show() {
        cancelAnimationFrame(previewFrame);
        const key = choices.value;
        const audio = !!effects[key];
        const custom = audio ? sound.custom.has(key) : art?.custom.has(key);
        el('restore').disabled = !custom;
        el('listen').hidden = !audio;
        el('localAsset').disabled = !audio && !art;
        input.accept = audio ? '.wav,.mp3,.ogg' : '.png,.webp';
        ctx.clearRect(0, 0, preview.width, preview.height);
        if (audio) {
            ctx.fillStyle = '#ffcf74';
            for (let x = 14; x < 180; x += 8) {
                const h = 12 + Math.abs(Math.cos(x * 0.17) * Math.sin(x * 0.018)) * 83;
                ctx.fillRect(x, 82 - h / 2, 4, h);
            }
        } else if (art && !custom && stride(key) && prefs.open) {
            previewWalk(key);
        } else if (art) {
            const img = art.frame(key, '#5aa5ff');
            const z = Math.min(168 / img.width, 141 / img.height);
            ctx.drawImage(
                img,
                (188 - img.width * z) / 2,
                (164 - img.height * z) / 2,
                img.width * z,
                img.height * z
            );
        }
        note.textContent =
            (custom ? 'Personalizado · ' : '') +
            (audio
                ? 'WAV, MP3 u OGG · Hasta 5 s y 2 MiB'
                : stride(key)
                  ? 'Un PNG o WebP sustituye la animación por una imagen fija.'
                  : 'PNG o WebP transparente · Un elemento por imagen');
    }
    el('settings').onclick = async () => {
        pause();
        art = await ready;
        style.value = art?.detailed ? 'detailed' : 'simple';
        style.disabled = !art;
        prefs.showModal();
        show();
    };
    el('donePrefs').onclick = () => prefs.close();
    prefs.onclose = () => {
        cancelAnimationFrame(previewFrame);
        sound.reset();
    };
    style.onchange = () => {
        art.detailed = style.value === 'detailed';
        refresh();
    };
    choices.onchange = show;
    el('localAsset').onclick = () => input.click();
    el('listen').onclick = () => {
        if (sound.muted || !sound.volume) speaker.click();
        sound.init();
        const key = choices.value;
        if (sound.custom.has(key) || sound.buffers.has(key)) sound.trigger(key, 0, true);
        else
            sound.ready.then(() => {
                if (prefs.open && choices.value === key) sound.trigger(key, 0, true);
            });
    };
    el('restore').onclick = () => {
        const key = choices.value;
        if (effects[key]) sound.custom.delete(key);
        else if (art) art.setImage(key, null);
        show();
        refresh();
    };
    input.onchange = async () => {
        const file = input.files[0],
            key = choices.value;
        input.value = '';
        if (!file) return;
        choices.disabled = el('localAsset').disabled = true;
        try {
            if (effects[key]) await sound.replace(key, file);
            else {
                if (!/\.(png|webp)$/i.test(file.name) || file.size > 4 * 1024 * 1024)
                    throw Error('Usa un PNG o WebP de hasta 4 MiB.');
                const bitmap = await createImageBitmap(file);
                if (bitmap.width > 1024 || bitmap.height > 1024 || bitmap.height > bitmap.width * 5) {
                    bitmap.close();
                    throw Error('Elige una imagen de hasta 1024 × 1024 con proporciones similares al ejemplo.');
                }
                art.setImage(key, bitmap);
                art.detailed = true;
                style.value = 'detailed';
            }
            show();
            refresh();
        } catch (e) {
            note.textContent = e.name === 'Error' ? e.message : 'No se pudo leer el archivo seleccionado.';
        } finally {
            choices.disabled = el('localAsset').disabled = false;
        }
    };
}
