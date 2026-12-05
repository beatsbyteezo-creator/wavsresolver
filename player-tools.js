'use strict';

window.PreviewTools = (() => {
  const audio = document.querySelector('#bottom-player-audio');
  const bar = document.querySelector('.player-tools-bar');
  const panel = document.querySelector('#player-tool-options');
  const status = document.querySelector('#player-tool-status');
  const buttons = new Map([...bar.querySelectorAll('button')].map((button) => [button.dataset.playerTool, button]));
  const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const noteValues = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let track;
  let settings;
  let openTool = '';
  let renderedUrl = '';
  let revision = 0;
  let busy = false;
  let transport;
  let drums = [];
  let tempoLock = null;
  let keyLock = null;
  const buffers = new Map();

  function announce(message = '') {
    status.textContent = message;
    status.hidden = !message;
  }

  function initial(tempo) {
    return { originalTempo: tempo, tempo, semitones: 0, half: 'off', reverse: false, duck: 0, order: null, drum: null, drumLevel: 0.45 };
  }

  function note() {
    const match = String(track?.key_value || '').match(/^([A-G])([#♯b♭]?)/i);
    if (!match) return null;
    return noteValues[match[1].toUpperCase()] + ('#♯'.includes(match[2]) && match[2] ? 1 : match[2] ? -1 : 0);
  }

  function pitchTo(target, base) {
    return ((target - base + 18) % 12) - 6;
  }

  function lockedTempo(original) {
    const alternatives = [tempoLock, tempoLock / 2, tempoLock * 2];
    const best = alternatives.reduce((left, right) => Math.abs(Math.log2(right / original))
      < Math.abs(Math.log2(left / original)) ? right : left);
    return Math.max(original / 2, Math.min(original * 1.5, best));
  }

  function refresh() {
    const current = settings || initial(0);
    const baseNote = note();
    const pitch = current.semitones - (current.half === 'off' ? 0 : 7);
    buttons.get('tempo').textContent = current.tempo ? `${Number((current.half === 'whole' ? current.tempo / 2 : current.tempo).toFixed(1))} BPM` : 'BPM';
    buttons.get('key').textContent = baseNote === null
      ? pitch ? `${pitch > 0 ? '+' : ''}${pitch} st` : 'Key'
      : `${noteNames[((baseNote + pitch) % 12 + 12) % 12]} ${track.key_is_minor ? 'minor' : 'major'}`;
    const active = {
      tempo: current.tempo !== current.originalTempo, key: Boolean(current.semitones),
      half: current.half !== 'off', reverse: current.reverse,
      duck: Boolean(current.duck), chop: Boolean(current.order), drums: Boolean(current.drum)
    };
    for (const [name, button] of buttons) {
      const needsTempo = ['tempo', 'half', 'duck', 'drums'].includes(name);
      const needsLoop = name === 'half' || name === 'drums';
      const loop = !track?.sample_type || ['loop', 'composition'].includes(track.sample_type);
      button.disabled = !track || busy || (needsTempo && !current.tempo) || (needsLoop && !loop);
      button.classList.toggle('is-active', active[name]);
      if (name === 'reverse') button.setAttribute('aria-pressed', String(current.reverse));
      else button.setAttribute('aria-expanded', String(openTool === name));
    }
  }

  function closePanel(restoreFocus = false) {
    const previous = buttons.get(openTool);
    openTool = '';
    panel.hidden = true;
    panel.replaceChildren();
    refresh();
    if (restoreFocus) previous?.focus();
  }

  function setTrack(next, url = next?.mp3) {
    if (track?.mp3 === url) return;
    revision++;
    transport?.abort();
    transport = null;
    const oldUrl = renderedUrl;
    track = url ? { ...next, mp3: url } : null;
    settings = track ? initial(Number(track.tempo) > 0 ? Number(track.tempo) : 0) : null;
    renderedUrl = '';
    busy = false;
    drums = [];
    buffers.clear();
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    announce();
    closePanel();
    if (track) {
      const base = note();
      const tempo = tempoLock && settings.originalTempo ? lockedTempo(settings.originalTempo) : settings.tempo;
      const semitones = keyLock !== null && base !== null ? pitchTo(keyLock, base) : 0;
      const activeTrack = track;
      if (tempo !== settings.tempo || semitones) queueMicrotask(() => {
        if (track === activeTrack) void apply({ tempo, semitones });
      });
    }
  }

  function load(url) {
    if (!buffers.has(url)) {
      if (buffers.size >= 4) {
        const other = [...buffers.keys()].find((key) => key !== track.mp3);
        buffers.delete(other);
      }
      const pending = window.PreviewAudio.decode(url).catch((error) => {
        if (buffers.get(url) === pending) buffers.delete(url);
        throw error;
      });
      buffers.set(url, pending);
    }
    return buffers.get(url);
  }

  function swapSource(next, nextBlob) {
    const previous = renderedUrl;
    const duration = audio.duration;
    const progress = duration > 0 && Number.isFinite(duration) ? audio.currentTime / duration : 0;
    const resume = !audio.paused && !audio.ended;
    transport?.abort();
    transport = new AbortController();
    audio.pause();
    audio.src = next;
    renderedUrl = nextBlob;
    audio.addEventListener('loadedmetadata', () => {
      if (audio.src !== next) return;
      audio.currentTime = Math.min(progress * audio.duration, Math.max(0, audio.duration - 0.01));
    }, { once: true, signal: transport.signal });
    audio.load();
    if (resume) audio.play().catch((error) => {
      if (error.name !== 'AbortError' && audio.src === next) announce('Could not resume the preview.');
    });
    if (previous) URL.revokeObjectURL(previous);
    document.dispatchEvent(new CustomEvent('preview-effects-source', { detail: next }));
  }

  async function apply(change) {
    if (!track || busy) return;
    const next = { ...settings, ...change };
    const processed = next.tempo !== next.originalTempo || next.semitones !== 0 || next.half !== 'off'
      || next.reverse || next.duck || next.order || next.drum;
    const id = ++revision;
    const source = track.mp3;
    busy = true;
    closePanel();
    announce(processed ? 'Preparing preview…' : '');
    try {
      const blob = processed ? await window.PreviewAudio.render(await load(source), next, load) : null;
      if (id !== revision) return;
      const objectUrl = blob ? URL.createObjectURL(blob) : '';
      if (audio.src !== (objectUrl || source)) swapSource(objectUrl || source, objectUrl);
      settings = next;
      announce();
    } catch {
      if (id === revision) announce('Could not apply this effect. Try again.');
    } finally {
      if (id === revision) {
        busy = false;
        refresh();
      }
    }
  }

  function appendButton(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = action;
    panel.append(button);
    return button;
  }

  function field(labelText, input) {
    const label = document.createElement('label');
    if (input.type === 'checkbox') {
      label.className = 'player-tool-lock';
      label.append(input, labelText);
    } else label.append(labelText, input);
    panel.append(label);
    return input;
  }

  function input(type, value, options = {}) {
    return Object.assign(document.createElement('input'), { type, value }, options);
  }

  function boundedNumber(control, name) {
    const value = control.valueAsNumber;
    if (control.checkValidity() && Number.isFinite(value)) void apply({ [name]: value });
    else control.reportValidity();
  }

  function select(values, selected) {
    const control = document.createElement('select');
    for (const [value, label] of values) control.add(new Option(label, value));
    control.value = selected;
    return control;
  }

  async function showDrums() {
    const chosenTrack = track;
    const loading = document.createElement('span');
    loading.textContent = 'Finding matched drums…';
    panel.append(loading);
    try {
      const genres = (track.genres || []).map((entry) => typeof entry === 'string' ? entry : entry?.genre?.title || entry?.title).filter(Boolean);
      const result = await window.wavsResolver.findPreviewDrums(settings.tempo, genres, track.mp3);
      if (openTool !== 'drums' || track !== chosenTrack || !loading.isConnected) return;
      if (!result.ok) throw new Error(result.message);
      drums = result.drums;
      if (!drums.length) {
        loading.textContent = 'No matching drum loops found.';
        return;
      }
      loading.remove();
      const choice = field('Matched drums', select(
        drums.map((drum, index) => [index, `${drum.title} · ${drum.bpm} BPM`]),
        Math.max(0, drums.findIndex((drum) => drum.url === settings.drum?.url))
      ));
      const level = field('Drum volume', input('range', settings.drumLevel, { min: 0, max: 1, step: 0.05 }));
      appendButton('Apply', () => apply({ drum: drums[Number(choice.value)], drumLevel: level.valueAsNumber }));
    } catch {
      if (loading.isConnected) loading.textContent = 'Could not load matched drums. Try again.';
    }
  }

  function showPanel(tool) {
    if (!settings || busy) return;
    const toggle = openTool === tool;
    closePanel();
    if (toggle) return;
    openTool = tool;
    panel.hidden = false;
    refresh();
    if (tool === 'tempo') {
      const value = field(`Original BPM: ${settings.originalTempo}`, input('number', settings.tempo, {
        required: true, min: settings.originalTempo / 2, max: settings.originalTempo * 1.5, step: 'any'
      }));
      const lock = field('Lock tempo', input('checkbox', '', { checked: tempoLock !== null }));
      appendButton('Apply', () => {
        if (value.checkValidity() && Number.isFinite(value.valueAsNumber)) tempoLock = lock.checked ? value.valueAsNumber : null;
        boundedNumber(value, 'tempo');
      });
      appendButton('Reset tempo', () => { tempoLock = null; void apply({ tempo: settings.originalTempo }); });
    } else if (tool === 'key') {
      const value = field('Semitones', input('number', settings.semitones, { required: true, min: -12, max: 12, step: 1 }));
      const currentNote = note();
      let lock;
      if (currentNote !== null) {
        const target = field('Target key', select(noteNames.map((name, i) => [i, name]), (currentNote + settings.semitones + 24) % 12));
        target.onchange = () => { value.value = pitchTo(Number(target.value), currentNote); };
        value.oninput = () => { if (value.checkValidity()) target.value = (currentNote + value.valueAsNumber + 24) % 12; };
        lock = field('Lock key', input('checkbox', '', { checked: keyLock !== null }));
      }
      appendButton('Apply', () => {
        if (value.checkValidity() && Number.isFinite(value.valueAsNumber) && lock) {
          keyLock = lock.checked ? (currentNote + value.valueAsNumber + 24) % 12 : null;
        }
        boundedNumber(value, 'semitones');
      });
      appendButton('Reset key', () => { keyLock = null; void apply({ semitones: 0 }); });
    } else if (tool === 'half') {
      const mode = field('Half Time mode', select([['grid', 'On beat'], ['whole', 'Whole sample'], ['off', 'Off']],
        settings.half === 'off' ? 'grid' : settings.half));
      appendButton('Apply', () => apply({ half: mode.value }));
      if (settings.half !== 'off') appendButton('Turn off', () => apply({ half: 'off' }));
    } else if (tool === 'duck') {
      const depth = field('Ducking amount', input('range', settings.duck || 0.55, { min: 0, max: 1, step: 0.05 }));
      appendButton('Apply', () => apply({ duck: depth.valueAsNumber }));
      if (settings.duck) appendButton('Turn off', () => apply({ duck: 0 }));
    } else if (tool === 'chop') {
      const count = field('Slices', select([[4, '4 slices'], [8, '8 slices'], [16, '16 slices']], settings.order?.length || 8));
      const pattern = (length) => Array.from({ length }, (_, index) => index + 1).join(' ');
      const order = field('Slice order', input('text', settings.order?.join(' ') || pattern(8)));
      count.onchange = () => { order.value = pattern(Number(count.value)); };
      appendButton('Apply', () => {
        const slices = order.value.trim().split(/[\s,]+/).map(Number);
        if (slices.length === Number(count.value) && slices.every((slice) => Number.isInteger(slice) && slice >= 1 && slice <= slices.length)) void apply({ order: slices });
        else announce(`Enter ${count.value} slice numbers between 1 and ${count.value}.`);
      });
      if (settings.order) appendButton('Reset chops', () => apply({ order: null }));
    } else if (tool === 'drums') {
      if (settings.drum) appendButton('Remove drums', () => apply({ drum: null }));
      void showDrums();
    }
    appendButton('Close', () => closePanel(true));
    panel.querySelector('input, select, button')?.focus();
  }

  bar.addEventListener('click', (event) => {
    const tool = event.target.closest('button')?.dataset.playerTool;
    if (tool === 'reverse' && settings) void apply({ reverse: !settings.reverse });
    else if (tool) showPanel(tool);
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closePanel(true);
    }
  });
  refresh();
  return { setTrack, isTrack: (url) => track?.mp3 === url };
})();
