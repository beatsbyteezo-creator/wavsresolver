/*
  waveform.js — waveform real, calculada do áudio da prévia.
  Serve para WavsResolver e Better Splice (só muda a cor).

  Uso básico:
    const wf = RealWaveform.create(canvas, urlDoAudio, {
      played: '#7F77DD',   // cor da parte já tocada
      idle:   '#888780',   // cor da parte que falta
      onSeek: (p) => audio.currentTime = p * audio.duration   // opcional
    });
    wf.setProgress(0.35);  // 0 a 1, chame enquanto o áudio toca
*/
(function (root) {
  const DEFAULT_BARS = 150;
  const MAX_PARALLEL = 3;
  const CACHE_PREFIX = 'wf2:';

  const memory = new Map();
  const queue = [];
  let running = 0;
  let audioCtx = null;

  let fetchAudio = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.arrayBuffer();
  };

  function setFetcher(fn) {
    fetchAudio = fn;
  }

  function getCtx() {
    if (!audioCtx) audioCtx = new (root.AudioContext || root.webkitAudioContext)();
    return audioCtx;
  }

  function schedule(task) {
    return new Promise((resolve, reject) => {
      queue.push({ task, resolve, reject });
      next();
    });
  }

  function next() {
    while (running < MAX_PARALLEL && queue.length) {
      const job = queue.shift();
      running++;
      Promise.resolve().then(job.task).then(job.resolve, job.reject).finally(() => {
        running--;
        next();
      });
    }
  }

  function readCache(key) {
    try {
      const raw = root.localStorage.getItem(CACHE_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(key, peaks) {
    try {
      root.localStorage.setItem(
        CACHE_PREFIX + key,
        JSON.stringify(peaks.map((p) => Math.round(p * 100) / 100))
      );
    } catch (e) {}
  }

  function computePeaks(audio, bars) {
    const len = audio.length;
    const peaks = new Array(bars).fill(0);

    for (let c = 0; c < audio.numberOfChannels; c++) {
      const data = audio.getChannelData(c);
      for (let i = 0; i < bars; i++) {
        const start = Math.floor(i * len / bars);
        const end = Math.max(start + 1, Math.floor((i + 1) * len / bars));
        let max = 0;
        for (let j = start; j < end; j += 1) {
          const v = Math.abs(data[j]);
          if (v > max) max = v;
        }
        if (max > peaks[i]) peaks[i] = max;
      }
    }

    const top = Math.max(...peaks) || 1;
    return peaks.map((p) => Math.pow(p / top, 0.75));
  }

  async function getPeaks(url, bars) {
    bars = bars || DEFAULT_BARS;
    const key = url + '|' + bars;
    if (memory.has(key)) return memory.get(key);

    const persistent = !url.startsWith('blob:');
    const cached = persistent ? readCache(key) : null;
    if (cached && cached.length === bars) {
      memory.set(key, cached);
      return cached;
    }

    const promise = schedule(async () => {
      const buffer = await fetchAudio(url);
      const audio = await getCtx().decodeAudioData(buffer);
      const peaks = computePeaks(audio, bars);
      if (persistent) writeCache(key, peaks);
      return peaks;
    });

    memory.set(key, promise);
    try {
      const peaks = await promise;
      memory.set(key, peaks);
      if (memory.size > 300) {
        const oldest = [...memory].find(([, value]) => Array.isArray(value));
        if (oldest) memory.delete(oldest[0]);
      }
      return peaks;
    } catch (err) {
      memory.delete(key);
      throw err;
    }
  }

  function draw(canvas, peaks, progress, opts) {
    const o = Object.assign(
      { played: '#ffffff', idle: 'rgba(255,255,255,0.35)', barWidth: 3, gap: 2, minHeight: 2 },
      opts
    );
    const dpr = root.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const count = Math.max(1, Math.floor((w + o.gap) / (o.barWidth + o.gap)));
    const total = peaks.length;

    for (let i = 0; i < count; i++) {
      const from = Math.floor((i / count) * total);
      const to = Math.max(from + 1, Math.floor(((i + 1) / count) * total));
      let v = 0;
      for (let k = from; k < to && k < total; k++) if (peaks[k] > v) v = peaks[k];

      const barH = Math.max(o.minHeight, v * h * 0.92);
      const x = i * (o.barWidth + o.gap);
      const y = (h - barH) / 2;
      g.fillStyle = i / count < progress ? o.played : o.idle;

      if (g.roundRect) {
        g.beginPath();
        g.roundRect(x, y, o.barWidth, barH, o.barWidth / 2);
        g.fill();
      } else {
        g.fillRect(x, y, o.barWidth, barH);
      }
    }
  }

  function create(canvas, url, opts) {
    opts = opts || {};
    const bars = opts.bars || DEFAULT_BARS;
    let peaks = new Array(bars).fill(0.08);
    let progress = 0;
    let loaded = false;
    let destroyed = false;
    let paintedBars = -1;
    let intersection;
    let resize;

    const redraw = (force = true) => {
      if (destroyed || !canvas.clientWidth || !canvas.clientHeight) return;
      const count = Math.max(1, Math.floor((canvas.clientWidth + (opts.gap ?? 2)) / ((opts.barWidth ?? 3) + (opts.gap ?? 2))));
      const next = Math.ceil(progress * count);
      if (!force && paintedBars === next) return;
      paintedBars = next;
      draw(canvas, peaks, progress, opts);
    };

    async function load() {
      if (loaded || destroyed) return;
      loaded = true;
      try {
        peaks = await getPeaks(url, bars);
        if (!destroyed) opts.onLoad?.();
      } catch (e) {
        if (!destroyed) opts.onError?.(e);
      }
      redraw();
    }

    if ('IntersectionObserver' in root) {
      intersection = new root.IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          intersection.disconnect();
          load();
        }
      }, { root: opts.root || null });
      intersection.observe(canvas);
    } else {
      load();
    }

    if ('ResizeObserver' in root) {
      resize = new root.ResizeObserver(() => redraw());
      resize.observe(canvas);
    }

    const seek = (event) => {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width) return;
      opts.onSeek(Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)));
    };
    if (opts.onSeek) canvas.addEventListener('click', seek);
    redraw();

    return {
      destroy() {
        destroyed = true;
        intersection?.disconnect();
        resize?.disconnect();
        canvas.removeEventListener('click', seek);
      },
      setColors(colors) {
        Object.assign(opts, colors);
        redraw();
      },
      setProgress(p) {
        progress = Math.min(1, Math.max(0, p || 0));
        redraw(false);
      },
      redraw,
    };
  }

  const api = { create, getPeaks, setFetcher, draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RealWaveform = api;
})(typeof window !== 'undefined' ? window : globalThis);
