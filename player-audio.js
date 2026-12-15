'use strict';

// Render effects into a temporary buffer so the existing media player handles seeking and looping.
window.PreviewAudio = (() => {
  const sampleRate = 48000;
  const decoder = new OfflineAudioContext(2, 1, sampleRate);

  async function decode(url) {
    const data = url.startsWith('blob:')
      ? await fetch(url).then(response => response.arrayBuffer())
      : await window.wavsResolver.loadWaveformAudio(url);
    return decoder.decodeAudioData(data);
  }

  function bufferLike(input, length = input.length, channels = input.numberOfChannels) {
    return new AudioBuffer({ numberOfChannels: channels, length, sampleRate });
  }

  function reverse(input) {
    const output = bufferLike(input);
    for (let channel = 0; channel < input.numberOfChannels; channel++) {
      output.copyToChannel(input.getChannelData(channel).slice().reverse(), channel);
    }
    return output;
  }

  function chop(input, order) {
    const output = bufferLike(input);
    const edge = Math.round(sampleRate * 0.002);
    for (let channel = 0; channel < input.numberOfChannels; channel++) {
      const source = input.getChannelData(channel);
      const target = output.getChannelData(channel);
      order.forEach((slice, position) => {
        const start = Math.floor((slice - 1) * source.length / order.length);
        const end = Math.floor(slice * source.length / order.length);
        const destination = Math.floor(position * source.length / order.length);
        const length = Math.floor((position + 1) * source.length / order.length) - destination;
        for (let index = 0; index < length; index++) {
          const fade = Math.min(1, (index + 1) / edge, (length - index) / edge);
          target[destination + index] = source[Math.min(start + index, end - 1)] * fade;
        }
      });
    }
    return output;
  }

  async function stretch(input, rate, semitones) {
    if (rate === 1 && semitones === 0) return input;
    const moduleUrl = new URL('./node_modules/signalsmith-stretch/SignalsmithStretch.mjs', document.baseURI);
    const { default: createStretch } = await import(moduleUrl.href);
    createStretch.moduleUrl = moduleUrl.href;
    const channels = input.numberOfChannels;
    const length = Math.max(1, Math.round(input.length / rate));
    const context = new OfflineAudioContext(channels, length, sampleRate);
    const processor = await createStretch(context, {
      numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [channels]
    });
    processor.connect(context.destination);
    await processor.addBuffers(Array.from({ length: channels }, (_, channel) => input.getChannelData(channel).slice()));
    await processor.schedule({ active: true, input: 0, output: 0, rate, semitones });
    return context.startRendering();
  }

  function halfOnGrid(input, length, bpm) {
    const output = bufferLike(input, length);
    const bar = 4 * 60 / bpm * sampleRate;
    for (let channel = 0; channel < output.numberOfChannels; channel++) {
      const source = input.getChannelData(channel);
      const target = output.getChannelData(channel);
      for (let offset = 0; Math.round(offset * bar) < length; offset++) {
        const start = Math.round(offset * bar);
        const end = Math.min(length, Math.round((offset + 1) * bar));
        const slowStart = Math.round(offset * bar * 2);
        const count = Math.min(end - start, source.length - slowStart);
        for (let index = 0; index < count; index++) {
          const fade = Math.min(1, (index + 1) / 96, (count - index) / 96);
          target[start + index] = source[slowStart + index] * fade;
        }
      }
    }
    return output;
  }

  function mix(input, tempo, duck, drum, drumLevel) {
    if (!duck && !drum) return input;
    const output = bufferLike(input, input.length, Math.max(input.numberOfChannels, drum?.numberOfChannels || 0));
    const beat = tempo ? 60 / tempo * sampleRate : 1;
    for (let channel = 0; channel < output.numberOfChannels; channel++) {
      const source = input.getChannelData(Math.min(channel, input.numberOfChannels - 1));
      const drums = drum?.getChannelData(Math.min(channel, drum.numberOfChannels - 1));
      const target = output.getChannelData(channel);
      for (let index = 0; index < source.length; index++) {
        const phase = index % beat / beat;
        const envelope = phase < 0.025 ? phase / 0.025 : Math.max(0, 1 - (phase - 0.025) / 0.5) ** 2;
        const drumSample = drums?.[index % drum.length] || 0;
        target[index] = source[index] * (1 - duck * envelope) + drumSample * drumLevel;
      }
    }
    return output;
  }

  function wav(buffer) {
    const channels = buffer.numberOfChannels;
    const size = buffer.length * channels * 2;
    const data = new ArrayBuffer(44 + size);
    const view = new DataView(data);
    const label = (offset, value) => [...value].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
    label(0, 'RIFF'); view.setUint32(4, size + 36, true); label(8, 'WAVE');
    label(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, channels, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * 2, true);
    view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
    label(36, 'data'); view.setUint32(40, size, true);
    const tracks = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
    let peak = 1;
    for (const track of tracks) for (const sample of track) peak = Math.max(peak, Math.abs(sample));
    for (let frame = 0, offset = 44; frame < buffer.length; frame++) {
      for (const track of tracks) {
        view.setInt16(offset, Math.round(track[frame] / peak * 32767), true);
        offset += 2;
      }
    }
    return new Blob([data], { type: 'audio/wav' });
  }

  async function render(input, settings, loadDrum) {
    if (settings.order) input = chop(input, settings.order);
    if (settings.reverse) input = reverse(input);
    const rate = settings.tempo / settings.originalTempo || 1;
    const half = settings.half !== 'off';
    const slowed = await stretch(input, half ? rate / 2 : rate, settings.semitones - (half ? 7 : 0));
    const output = settings.half === 'grid'
      ? halfOnGrid(slowed, Math.max(1, Math.round(input.length / rate)), settings.tempo) : slowed;
    const mixTempo = settings.half === 'whole' ? settings.tempo / 2 : settings.tempo;
    const drum = settings.drum;
    const drumAudio = drum ? await loadDrum(drum.url) : null;
    let drumLoop = null;
    if (drumAudio) {
      const start = Math.min(drumAudio.length - 1, Math.round(drum.start * sampleRate));
      const markedEnd = Math.round(drum.end * sampleRate);
      const end = markedEnd > start ? Math.min(drumAudio.length, markedEnd) : drumAudio.length;
      const framesPerBeat = sampleRate * 60 / drum.matchedTempo;
      const beats = Math.max(1, Math.round((end - start) / framesPerBeat));
      const loop = bufferLike(drumAudio, Math.round(beats * framesPerBeat));
      for (let channel = 0; channel < loop.numberOfChannels; channel++) {
        loop.copyToChannel(drumAudio.getChannelData(channel).subarray(start, Math.min(end, start + loop.length)), channel);
      }
      drumLoop = await stretch(loop, mixTempo / drum.matchedTempo, 0);
    }
    return wav(mix(output, mixTempo, settings.duck, drumLoop, settings.drumLevel));
  }

  return { decode, render };
})();
