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
  const visibilityObservers = new Map();
  const resizeCallbacks = new Map();
  let canvasResizeObserver;
  let running = 0;
  let audioCtx = null;

  function refreshVisibleCanvases() {
    if (root.document.visibilityState === 'visible') {
      for (const resize of resizeCallbacks.values()) resize();
    }
  }
  root.document?.addEventListener('visibilitychange', refreshVisibleCanvases);
  let resizeEnd;
  root.addEventListener?.('resize', () => {
    clearTimeout(resizeEnd);
    resizeEnd = setTimeout(refreshVisibleCanvases, 150);
  });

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

  async function getPeaks(url, bars, loadAudio = fetchAudio) {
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
      const buffer = await loadAudio(url);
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

  function waveformShape(peaks, w, h, o) {
    const shape = new root.Path2D();
    const count = Math.max(1, Math.floor((w + o.gap) / (o.barWidth + o.gap)));
    const total = peaks.length;
    for (let i = 0; i < count; i++) {
      const from = Math.floor((i / count) * total);
      const to = Math.min(total, Math.max(from + 1, Math.floor(((i + 1) / count) * total)));
      let value = 0;
      for (let k = from; k < to; k++) value = Math.max(value, peaks[k]);
      const barHeight = Math.max(o.minHeight, value * h * 0.92);
      shape.roundRect(i * (o.barWidth + o.gap), (h - barHeight) / 2, o.barWidth, barHeight, o.barWidth / 2);
    }
    return { shape, count };
  }

  function draw(canvas, peaks, progress, opts, size, cachedShape) {
    const o = Object.assign(
      { played: '#ffffff', idle: 'rgba(255,255,255,0.35)', barWidth: 3, gap: 2, minHeight: 2 },
      opts
    );
    const dpr = root.devicePixelRatio || 1;
    const w = size ? size.width : canvas.clientWidth;
    const h = size ? size.height : canvas.clientHeight;
    if (!w || !h) return;

    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const geometry = cachedShape || waveformShape(peaks, w, h, o);
    const boundary = Math.ceil(progress * geometry.count) * (o.barWidth + o.gap);
    g.fillStyle = boundary ? o.played : o.idle;
    if (boundary <= 0 || boundary >= w) {
      g.fill(geometry.shape);
      return;
    }
    g.save();
    g.beginPath();
    g.rect(0, 0, boundary, h);
    g.clip();
    g.fill(geometry.shape);
    g.restore();
    g.save();
    g.beginPath();
    g.rect(boundary, 0, w - boundary, h);
    g.clip();
    g.fillStyle = o.idle;
    g.fill(geometry.shape);
    g.restore();
  }

  function observeVisibility(canvas, scrollRoot, change) {
    let group = visibilityObservers.get(scrollRoot);
    if (!group) {
      const callbacks = new Map();
      const observer = new root.IntersectionObserver((entries) => {
        for (const entry of entries) callbacks.get(entry.target)?.(entry.isIntersecting);
      }, { root: scrollRoot });
      group = { observer, callbacks };
      visibilityObservers.set(scrollRoot, group);
    }
    group.callbacks.set(canvas, change);
    group.observer.observe(canvas);
    return () => {
      group.observer.unobserve(canvas);
      group.callbacks.delete(canvas);
      if (!group.callbacks.size) {
        group.observer.disconnect();
        visibilityObservers.delete(scrollRoot);
      }
    };
  }

  function observeSize(canvas, resize) {
    if (!('ResizeObserver' in root)) return;
    canvasResizeObserver ??= new root.ResizeObserver((entries) => {
      for (const entry of entries) resizeCallbacks.get(entry.target)?.();
    });
    resizeCallbacks.set(canvas, resize);
    canvasResizeObserver.observe(canvas);
  }

  function unobserveSize(canvas) {
    if (resizeCallbacks.delete(canvas)) canvasResizeObserver.unobserve(canvas);
  }

  function create(canvas, url, opts) {
    opts = { barWidth: 3, gap: 2, minHeight: 2, ...opts };
    const bars = opts.bars || DEFAULT_BARS;
    let peaks = new Array(bars).fill(0.08);
    let progress = 0;
    let loaded = false;
    let destroyed = false;
    let paintedBars = -1;
    let visible = false;
    let size;
    let geometry;
    let unobserve;

    const redraw = (force = true) => {
      if (destroyed || !visible || root.document?.visibilityState === 'hidden' || !size?.width || !size.height) return;
      geometry ??= waveformShape(peaks, size.width, size.height, opts);
      const next = Math.ceil(progress * geometry.count);
      if (!force && paintedBars === next) return;
      paintedBars = next;
      draw(canvas, peaks, progress, opts, size, geometry);
    };

    async function load() {
      if (loaded || destroyed) return;
      loaded = true;
      try {
        peaks = await getPeaks(url, bars, opts.loadAudio);
        geometry = null;
        if (!destroyed) opts.onLoad?.();
      } catch (e) {
        if (!destroyed) opts.onError?.(e);
      }
      redraw();
    }

    const resizeCanvas = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (size?.width !== width || size?.height !== height) geometry = null;
      size = { width, height };
      redraw();
    };
    const setVisible = (next) => {
      if (visible === next || destroyed) return;
      visible = next;
      if (!visible) {
        unobserveSize(canvas);
        return;
      }
      resizeCanvas();
      observeSize(canvas, resizeCanvas);
      void load();
    };

    if ('IntersectionObserver' in root) unobserve = observeVisibility(canvas, opts.root || null, setVisible);
    else setVisible(true);

    const seek = (event) => {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width) return;
      opts.onSeek(Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)));
    };
    if (opts.onSeek) canvas.addEventListener('click', seek);

    return {
      destroy() {
        destroyed = true;
        unobserve?.();
        unobserveSize(canvas);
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
