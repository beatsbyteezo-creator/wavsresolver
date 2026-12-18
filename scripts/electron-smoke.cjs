const assert = require('node:assert/strict');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, nativeImage } = require('electron');

const root = process.env.WAVS_SMOKE_APP || path.resolve(__dirname, '..');
const creator = { id: '3', username: 'creator', display: 'Criador' };
const sampleUrl = 'https://cdn.wavs.com/sample.mp3';
const fixtureReleaseDate = new Date().toISOString();
const pack = (id) => ({ id: String(id), title: 'Pack ' + id, released_at: fixtureReleaseDate, genres: ['R&B'], user: creator });
const rows = (first) => Array.from({ length: 30 }, (_, index) => pack(first + index));
const catalog = (first, page) => ({ ok: true, packs: rows(first), page, lastPage: 8, total: 240 });

function waveformFixture() {
  const frames = 8000;
  const wav = Buffer.alloc(44 + frames * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(frames * 2, 40);
  for (let frame = 0; frame < frames; frame += 1) {
    const amplitude = frame < 4000 ? 2500 : 16000;
    wav.writeInt16LE(Math.round(amplitude * Math.sin(frame / 7)), 44 + frame * 2);
  }
  return wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength);
}

async function checkApp() {
  let snapshot = 1;
  let failCatalog = false;
  const win = new BrowserWindow({
    show: false, width: 1440, height: 900,
    webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'wavs-smoke', preload: path.join(root, 'preload.cjs') }
  });
  const run = (code) => win.webContents.executeJavaScript(code);
  async function until(condition) {
    for (let attempt = 0; attempt < 160; attempt += 1) {
      if (await run(condition)) return;
      await new Promise((resolve) => setTimeout(resolve, 35));
    }
    assert.fail('Estado esperado não apareceu: ' + condition);
  }

  const fixed = {
    'load-catalog-genres': [], 'get-downloaded-samples': [
      { url: 'https://cdn.wavs.com/old.mp3', title: 'HOSPITAL 84', filename: 'HOSPITAL 84.mp3', size: 1024, downloadedAt: Date.UTC(2026, 0, 1, 12) },
      { url: 'https://cdn.wavs.com/new.mp3', title: 'Faixa longa de demonstração 142bpm_v3', filename: 'Faixa 142bpm_v3.mp3', size: 1048576, downloadedAt: Date.UTC(2026, 0, 2, 12) }
    ], 'get-app-preferences': { downloadMode: 'producer' }, 'get-app-version': '2.0.0', 'get-favorite-packs': [],
    'get-sample-download-directory': 'C:/Samples',
    'choose-sample-download-directory': { path: 'C:/Nova pasta', cancelled: false },
    'acknowledge-app-update': { ok: true }
  };
  for (const [channel, value] of Object.entries(fixed)) ipcMain.handle(channel, () => value);
  let previewRequests = 0;
  ipcMain.handle('load-pack-preview', () => {
    previewRequests++;
    return { ok: false, message: 'Falha de rede simulada' };
  });
  let waveformRequests = 0;
  ipcMain.handle('load-waveform-audio', () => { waveformRequests += 1; return waveformFixture(); });
  ipcMain.handle('read-downloaded-preview', () => waveformFixture());
  let draggedDownload;
  ipcMain.on('drag-downloaded-sample', (_event, url) => { draggedDownload = url; });
  ipcMain.handle('find-preview-drums', () => ({
    ok: true, drums: [{ url: 'https://cdn.wavs.com/drums.mp3', title: 'Bateria de teste', bpm: 120, matchedTempo: 120, start: 0, end: 1 }]
  }));
  ipcMain.handle('load-explore-feed', () => ({
    slides: [{ title: 'Destaque', href: '/packs/400' }],
    shelves: [{ title: 'In demand', packs: rows(400) }],
    creators: [], collections: ['Vintage']
  }));
  let releaseCatalog;
  const initialLoad = new Promise(resolve => { releaseCatalog = resolve; });
  ipcMain.handle('load-new-packs', async () => {
    await initialLoad;
    return catalog(snapshot, 1);
  });
  ipcMain.handle('load-genre-packs', (_event, _genre, page) => failCatalog
    ? { ok: false, message: 'Sem conexão no catálogo' }
    : catalog(page === 1 ? snapshot : 100 * page, page));
  let simulateFailure = true;
  ipcMain.handle('creator-samples', (_event, id, page, order) => {
    if (order === 'trending' && simulateFailure) {
      simulateFailure = false;
      return { ok: false };
    }
    const samples = Array.from({ length: 30 }, (_, i) => ({
      id: String(30 * page + i), title: order === 'trending' ? 'Popular' : 'Recente',
      pack_id: '400', pack: pack(400), tempo: i % 2 ? 130 : 100, mp3: sampleUrl,
      key_value: 'C', key_is_minor: i % 4 === 1, genres: ['R&B']
    }));
    return { ok: true, page, lastPage: 2, total: 60, samples };
  });
  ipcMain.handle('load-creator-profile', (_event, _id, _name, _display, page) => page === 2
    ? { ok: false, message: 'Falha na página do criador' }
    : { ok: true, creator, packs: rows(400), page: 1, lastPage: 3, totalPacks: 90 });
  ipcMain.handle('load-pack', (_event, url) => {
    const id = Number(url.split('/').pop());
    return id === 999 ? { ok: false, message: 'Pack indisponível' }
      : { ok: true, packId: id, pack: pack(id), samples: [{ id: 'sample', title: 'Sample', user_display: 'Colaborador', mp3: sampleUrl }] };
  });
  let updateAttempts = 0;
  ipcMain.handle('download-app-update', async () => {
    updateAttempts++;
    if (updateAttempts === 1) {
      await new Promise((resolve) => setTimeout(resolve, 220));
      return { ok: false };
    }
    win.webContents.send('app-update-status', { state: 'progress', percent: 40 });
    return { ok: true };
  });
  let downloadAttempts = 0;
  const destinations = [];
  ipcMain.handle('download-sample-preview', (_event, url, title, tempo, author, details) => {
    destinations.push(details);
    if (destinations.length === 1) return { status: 'error', message: 'Teste de pack' };
    downloadAttempts += 1;
    return downloadAttempts === 1 ? { status: 'error', message: 'Falha simulada' }
      : { status: 'started', downloadId: sampleUrl, filename: 'Sample.mp3' };
  });
  win.webContents.session.webRequest.onBeforeRequest({ urls: [sampleUrl] }, (_details, done) => done({ cancel: true }));
  await win.loadFile(path.join(root, 'index.html'));
  await until("document.querySelector('#startup:not([hidden]) .startup-sleeve')?.offsetWidth > 0");
  await until("matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.startup-record').getAnimations().some(a => a.currentTime > 100)");
  if (!await run("matchMedia('(prefers-reduced-motion: reduce)').matches")) {
    await until("document.querySelector('#startup small')?.textContent === 'Carregando packs'");
  }
  await until("appVersionLabel.textContent === 'v2.0'");
  assert.equal(await run("formatDisplayVersion('2.1.0')"), '2.1');
  await run("localStorage.setItem(startupPackSnapshotKey, JSON.stringify({ version: 1, ids: [] }))");
  releaseCatalog();
  if (!await run("matchMedia('(prefers-reduced-motion: reduce)').matches")) {
    await until("document.querySelector('#startup small')?.textContent === 'Bem-vindo ao WavsResolver'");
    assert.ok(await run("Boolean(pendingPackNotice) && downloadStatus.classList.contains('hidden')"));
  }
  await until("!document.getElementById('startup')");
  await until("!downloadStatus.classList.contains('hidden') && downloadMessage.textContent.includes('postou')");
  assert.ok(await run("!pendingPackNotice && JSON.parse(localStorage.getItem(startupPackSnapshotKey)).ids.length === 30"));
  assert.equal(nativeImage.createFromPath(path.join(root, 'wavs.png')).isEmpty(), false);
  const logos = await run(`(async () => {
    const logos = [...document.querySelectorAll('.window-title-mark, .brand-mark, .app-update-brand-mark')];
    await Promise.all(logos.map(logo => logo.decode()));
    return logos.map(logo => [logo.getAttribute('src'), logo.naturalWidth]);
  })()`);
  assert.deepEqual(logos, Array.from({ length: 4 }, () => ['wavs.png', 256]));
  await until("catalogPacks[0]?.id === '1' && discoveryPacks[0]?.id === '1' && !catalogRefreshInFlight && !genreFilterLoading");
  const audioEffects = await run(`(async () => {
    const input = await PreviewAudio.decode('https://cdn.wavs.com/effects-fixture.mp3');
    const defaults = { originalTempo: 120, tempo: 120, semitones: 0, half: 'off', reverse: false, duck: 0, drum: null };
    const render = async (settings) => new DataView(await (await PreviewAudio.render(input, { ...defaults, ...settings }, async () => input)).arrayBuffer());
    const original = await render({});
    const reverse = await render({ reverse: true });
    const tempo = await render({ tempo: 90 });
    const pitch = await render({ semitones: 5 });
    const half = await render({ half: 'whole' });
    const grid = await render({ half: 'grid' });
    const duck = await render({ duck: 0.8 });
    const chop = await render({ order: [4, 3, 2, 1] });
    const drums = await render({ drum: { url: 'test', start: 0, end: 1, matchedTempo: 120 }, drumLevel: 0.4 });
    const frames = (wav) => wav.getUint32(40, true) / 2;
    const values = (wav) => Array.from({ length: frames(wav) }, (_, i) => wav.getInt16(44 + i * 2, true));
    const dry = values(original);
    const changed = (wav) => values(wav).some((value, i) => value !== dry[i]);
    const crossings = (wav) => {
      const pcm = values(wav);
      let count = 0;
      for (let i = 12000; i < 21600; i++) if (pcm[i - 1] < 0 && pcm[i] >= 0) count++;
      return count;
    };
    const originalFrequency = crossings(original);
    return {
      tempo: frames(tempo), pitch: frames(pitch), half: frames(half), grid: frames(grid),
      nonSilent: [tempo, pitch, half, grid].every((wav) => values(wav).some((value) => Math.abs(value) > 1000)),
      tempoKeepsPitch: Math.abs(crossings(tempo) / originalFrequency - 1) < 0.08,
      transposed: Math.abs(crossings(pitch) / originalFrequency - 2 ** (5 / 12)) < 0.08,
      reversed: values(reverse).every((value, i) => value === dry[dry.length - 1 - i]),
      altered: [pitch, grid, duck, chop, drums].every(changed)
    };
  })()`);
  assert.deepEqual(audioEffects, {
    tempo: 64000, pitch: 48000, half: 96000, grid: 48000, nonSilent: true, tempoKeepsPitch: true,
    transposed: true, reversed: true, altered: true
  });
  const drumMix = await run(`(async () => {
    const sample = new AudioBuffer({ numberOfChannels: 1, length: 480000, sampleRate: 48000 });
    const drum = new AudioBuffer({ numberOfChannels: 2, length: 196800, sampleRate: 48000 });
    drum.getChannelData(0)[0] = 0.8;
    drum.getChannelData(1)[100] = 0.6;
    const settings = { originalTempo: 120, tempo: 120, semitones: 0, half: 'off', duck: 0,
      drum: { url: 'test', start: 0, end: 0, matchedTempo: 120 }, drumLevel: 1 };
    const wav = new DataView(await (await PreviewAudio.render(sample, settings, async () => drum)).arrayBuffer());
    const hits = [[], []];
    for (let frame = 0; frame < wav.getUint32(40, true) / 4; frame++) {
      for (let channel = 0; channel < 2; channel++) {
        if (wav.getInt16(44 + frame * 4 + channel * 2, true) > 10000) hits[channel].push(frame);
      }
    }
    return { channels: wav.getUint16(22, true), hits };
  })()`);
  assert.deepEqual(drumMix, { channels: 2, hits: [[0, 192000, 384000], [100, 192100, 384100]] });
  waveformRequests = 0;
  if (process.env.WAVS_SMOKE_APP) {
    console.log('Electron: as imagens e o catálogo inicial carregaram do app.asar.');
    return;
  }

  win.webContents.send('app-update-status', { state: 'available', version: '1.2.37', releaseNotes: 'Notas antigas' });
  await until("!appUpdateOverlay.classList.contains('hidden') && appLayout.inert");
  assert.deepEqual(await run("[...appUpdateNotes.querySelectorAll('li')].map(item => item.textContent)"), [
    'Tela de Downloads com botões alinhados, busca e ordenação por data, nome ou BPM',
    'Mostra tamanho, data, hora do download e BPM quando identificado',
    'Prévia da música baixada no painel da lista e arraste o arquivo pelo ícone da linha'
  ]);
  assert.ok(await run("appUpdateMessage.parentElement === appUpdateNowButton.parentElement && getComputedStyle(appUpdateMessage.parentElement).alignItems === 'center'"));
  assert.ok(await run("appUpdateNowButton.click(); appUpdateNowButton.click(); appUpdateNowButton.disabled && appUpdateNowButton.textContent === 'Baixando...' && !appUpdateProgressWrap.classList.contains('hidden')"));
  await until("appUpdateNowButton.textContent === 'Tentar novamente' && !appUpdateNowButton.disabled");
  assert.equal(updateAttempts, 1);
  assert.match(await run('appUpdateMessage.textContent'), /O download falhou/);
  await run('appUpdateNowButton.click()');
  await until("appUpdateProgress.value === 40 && appUpdateOverlay.dataset.state === 'progress'");
  assert.equal(await run('appUpdateProgressText.textContent'), '40%');
  win.webContents.send('app-update-status', { state: 'downloaded', version: '1.2.37' });
  await until("appUpdateNowButton.textContent === 'Instalando...' && appUpdateNowButton.disabled && appUpdateProgressText.textContent === '100%'");
  win.webContents.send('app-update-status', { state: 'applied' });
  await until("appUpdateOverlay.classList.contains('hidden') && !appLayout.inert");
  await run('document.querySelector("#nav-explore").click()');
  await until("catalogList.children[0]?.dataset.packId === '1'");

  await until("exploreFeed.querySelector('.explore-feature .catalog-open')?.dataset.packId === '400'");
  await until("exploreFeed.querySelector('.catalog-media-shell .catalog-preview-button')");
  assert.ok(await run(`[...exploreFeed.querySelectorAll('.catalog-media-shell .catalog-preview-button')].every(button =>
    !button.title && button.getAttribute('aria-label') && getComputedStyle(button, '::before').content === 'none'
    && button.querySelectorAll('svg').length === 2 && getComputedStyle(button.querySelector('.preview-icon-pause')).display === 'none')`));
  await run("window.testPreview = exploreFeed.querySelector('.catalog-media-shell .catalog-preview-button');void 0");
  for (let i = 0; i < 2; i++) {
    await run('testPreview.click()');
    await until("testPreview.title && !testPreview.hasAttribute('aria-busy')");
    assert.ok(await run("getComputedStyle(testPreview).display !== 'none'"));
  }
  assert.equal(previewRequests, 2);
  await run('dismissDownloadStatus()');
  await run("testPreview.click(); stopBottomPlayer()");
  await until("!testPreview.hasAttribute('aria-busy')");
  assert.ok(await run("!activePackPreviewCard && !bottomPlayerAudio.src"));
  snapshot = 51;
  await run('loadNewPacks()');
  assert.equal(await run('catalogList.children[0].dataset.packId'), '51');
  assert.ok(await run('catalogPageNumber.offsetWidth > 0 && catalogPageNumber.offsetWidth <= 80'));
  await run("catalogPageNumber.value = '4'; catalogPageJump.requestSubmit()");
  await until("genreFilterPage === 4 && !genreFilterLoading && catalogPageNumber.value === ''");
  await run('catalogPagination.querySelector("[data-catalog-page=\\"2\\"]").click()');
  await until('genreFilterPage === 2 && !genreFilterLoading');
  failCatalog = true;
  await run('catalogPagination.querySelector("[data-catalog-page=\\"3\\"]").click()');
  await until("catalogPaginationFeedback.textContent === 'Sem conexão no catálogo'");
  assert.equal(await run('genreFilterPage'), 2);
  failCatalog = false;

  await run('appShell.scrollTop=720; openPackById(200,true)');
  assert.equal(await run('appShell.scrollTop'), 0);
  await run('history.back()');
  await until('!currentPack && appShell.scrollTop === 720');
  assert.equal(await run('genreFilterPage'), 2);
  await run('history.forward()');
  await until("currentPack?.pack.id === '200' && appShell.scrollTop === 0");

  await run('openCreatorProfile({id:"3",username:"creator",display:"Criador"})');
  await until("artistList.childElementCount === 30");
  assert.equal(await run("creatorProfilePanel.querySelectorAll('.creator-packs .catalog-card').length"), 7);
  await run("creatorProfilePanel.querySelector('.artist-expand').click()");
  assert.equal(await run("creatorProfilePanel.querySelectorAll('.creator-packs .catalog-card').length"), 30);
  await run("creatorProfilePanel.querySelector('.artist-expand').click()");
  assert.equal(await run("creatorProfilePanel.querySelectorAll('.creator-packs .catalog-card').length"), 7);
  await run("document.querySelector('.artist-more').click()");
  await until("artistList.childElementCount === 60");
  await run(`const filters = document.querySelector('.artist-filters');
    filters.elements.min.value = 125;
    filters.elements.max.value = 135;
    filters.elements.genre.value = 'R&B';
    filters.elements.tone.value = 'C menor';
    filters.requestSubmit()`);
  await until("artistList.childElementCount === 16");
  assert.ok(await run("playableSamples().every(s => s.tempo === 130 && s.genres.includes('R&B') && s.key_is_minor)"));
  await run("artistList.querySelector('[data-save-sample]').click()");
  assert.equal(await run("savedSamples.at(-1).packId"), '400');
  await run("artistList.querySelector('[data-save-sample]').click(); filters.reset()");
  await run("filters.elements.order.value = 'trending';filters.elements.order.dispatchEvent(new Event('change'))");
  await until("document.querySelector('.artist-more').textContent === 'Tentar novamente'");
  await run("document.querySelector('.artist-more').click()");
  await until("playableSamples()[0]?.title === 'Popular'");
  await run("artistList.querySelector('.search-sample-cover').click()");
  await until("currentPack?.pack.id === '400' && !artistList.isConnected");
  await run("history.back()");
  await until("artistList.isConnected && playableSamples()[0]?.title === 'Popular'");
  await run('openCreatorProfile({id:"3",username:"creator",display:"Criador"},2)');
  assert.equal(await run('history.state.creatorPage'), 1);
  assert.equal(await run('creatorProfilePage'), 1);
  await run('openPackById(999,true)');
  assert.ok(await run('!creatorProfilePanel.classList.contains("hidden")'));
  await run('openPackById(400,true)');
  await until("Boolean(panel.querySelector('.sample-waveform.waveform-ready'))");
  assert.ok(await run("(async () => { const url = panel.querySelector('.sample-waveform').dataset.url; const peaks = await RealWaveform.getPeaks(url, 360); return peaks[30] < peaks[260] && Boolean(localStorage.getItem('wf2:' + url + '|360')); })()"));
  assert.equal(waveformRequests, 1);
  await run('downloadEntirePack(panel.querySelector(".pack-download"))');
  assert.equal(destinations[0].mode, 'producer');
  assert.equal(destinations[0].producer, creator.display);
  await run("downloadQueue.delete(nextDownloadQueueId); renderDownloadQueue()");
  await run('downloadSample(panel.querySelector(".sample-download:not(.pack-download)"))');
  await run('document.querySelector("#nav-downloads").click(); chooseSampleDestinationButton.click()');
  await until("sampleDestinationPath.textContent === 'C:/Nova pasta'");
  await until("downloadQueueList.textContent.includes('Falha simulada')");
  await run('downloadQueueList.querySelector("[data-retry-download]").click()');
  await until("downloadQueueList.textContent.includes('Baixando')");
  win.webContents.send('download-progress', { downloadId: sampleUrl, received: 3, total: 10 });
  await until("downloadQueueList.textContent.includes('30%')");
  win.webContents.send('download-finished', { downloadId: sampleUrl, filename: 'Sample.mp3', state: 'completed' });
  await until("downloadQueueList.textContent.includes('Concluído')");
  assert.equal(downloadAttempts, 2);
  assert.deepEqual(destinations[1], destinations[0]);
  assert.deepEqual(destinations[2], destinations[0]);
  assert.equal(await run("downloadBpm({title:'Chords 130bpm.wav'})"), 130);
  assert.equal(await run("downloadBpm({title:'Sem indicação.wav'})"), null);
  const downloadRows = await run(`[...downloadQueueList.children].map(row => ({
    name: row.querySelector('strong').textContent,
    info: row.querySelector('.download-list-meta')?.textContent,
    play: row.querySelector('[data-preview-download]').getBoundingClientRect().left,
    folder: row.querySelector('[data-show-download]').getBoundingClientRect().left
  }))`);
  assert.match(downloadRows[1].info, /1 MB.*142 BPM/);
  assert.match(downloadRows[2].info, /1 KB.*84 BPM/);
  assert.ok(downloadRows.every((row) => row.play === downloadRows[0].play && row.folder === downloadRows[0].folder));
  await run("window.testWaves = [...downloadQueueList.querySelectorAll('canvas')].map(c=>c.realWaveform);void 0");
  await run("downloadQueueSort.value='bpm'; downloadQueueSort.dispatchEvent(new Event('change'))");
  assert.equal(await run("downloadQueueList.querySelector('strong').textContent"), 'HOSPITAL 84');
  assert.ok(await run("[...downloadQueueList.querySelectorAll('canvas')].every(c=>testWaves.includes(c.realWaveform))"));
  await run("downloadQueueSearch.value='DEMONSTRACAO'; downloadQueueSearch.dispatchEvent(new Event('input'))");
  assert.equal(await run('downloadQueueList.children.length'), 1);
  assert.equal(await run("document.getElementById('download-count').textContent"), '1 de 3');
  assert.ok(await run("testWaves.includes(downloadQueueList.querySelector('canvas').realWaveform)"));
  await run("downloadQueueList.querySelector('[data-preview-download]').click()");
  await until("downloadPreview.src.startsWith('blob:') && downloadPreview.currentTime > 0 && !downloadPreview.paused");
  await run("downloadQueueList.querySelector('[data-preview-download]').click()");
  await until("downloadPreview.paused && !downloadQueueList.querySelector('.is-playing')");
  await run(`(() => {
    const wave = downloadQueueList.querySelector('.download-waveform');
    const rect = wave.getBoundingClientRect();
    wave.dispatchEvent(new MouseEvent('click', { clientX: rect.left + rect.width * .65, bubbles: true }));
  })()`);
  await until('Math.abs(downloadPreview.currentTime / downloadPreview.duration - .65) < .02');
  await run("downloadQueueList.querySelector('[data-drag-download]').dispatchEvent(new Event('dragstart',{bubbles:true,cancelable:true}))");
  assert.equal(draggedDownload, 'https://cdn.wavs.com/new.mp3');
  await run("downloadQueueSearch.value=''; downloadQueueSearch.dispatchEvent(new Event('input'))");
  win.setContentSize(760, 800);
  await until("window.innerWidth <= 760 && !bottomPlayer.classList.contains('hidden')");
  assert.equal(await run("document.querySelector('.download-queue-layout').scrollWidth <= document.querySelector('.download-queue-layout').clientWidth"), true);
  win.setContentSize(1440, 900);
  await until("window.innerWidth >= 1400 && bottomPlayerAudio.src.startsWith('blob:')");
  await run("bottomPlayerNext.click()");
  await until("bottomPlayerTitle.textContent === 'Sample'");
  await run("window.formerPlay = currentDownloadRow.querySelector('[data-preview-download]'); bottomPlayerPrevious.click()");
  assert.equal(await run('formerPlay.title'), 'Ouvir prévia');
  await until("bottomPlayerTitle.textContent.includes('142bpm')");
  if (process.env.WAVS_DOWNLOADS_PREVIEW) {
    const fs = require('node:fs');
    const target = process.env.WAVS_DOWNLOADS_PREVIEW;
    fs.mkdirSync(target, { recursive: true });
    const capture = async (name) => {
      await until(`[...downloadQueueList.querySelectorAll('canvas')].every(c =>
        c.getContext('2d').getImageData(0, Math.floor(c.height/2), c.width, 1).data.some(value => value))`);
      await new Promise((resolve) => setTimeout(resolve, 850));
      fs.writeFileSync(path.join(target, name), (await win.capturePage()).toPNG());
    };
    await run("dismissDownloadStatus(); setStatus('')");
    await capture('downloads-escuro.png');
    await run('applyTheme("light")');
    await capture('downloads-claro.png');
    await run('applyTheme("dark")');
  }

  await run(`(() => {
    downloadPreview.pause();
    showBottomPlayer();
    PreviewTools.setTrack({ mp3: ${JSON.stringify(sampleUrl)}, tempo: 120, key_value: 'C', sample_type: 'loop' });
    bottomPlayerAudio.src = ${JSON.stringify(sampleUrl)};
    bottomPlayerDownload.dataset.url = ${JSON.stringify(sampleUrl)};
    document.querySelector('[data-player-tool="tempo"]').click();
    document.querySelector('#player-tool-options input[type="number"]').value = 90;
    document.querySelector('#player-tool-options button').click();
  })()`);
  await until("bottomPlayerAudio.src.startsWith('blob:') && Math.abs(bottomPlayerAudio.duration - 4 / 3) < .01");
  assert.equal(await run("document.querySelector('[data-player-tool=tempo]').textContent"), '90 BPM');
  assert.equal(await run('bottomPlayerDownload.dataset.url'), sampleUrl);
  await run(`(() => {
    document.querySelector('[data-player-tool=reverse]').click();
  })()`);
  await until("document.querySelector('[data-player-tool=reverse]').getAttribute('aria-pressed') === 'true'");
  await run("document.querySelector('[data-player-tool=drums]').click()");
  await until("document.querySelector('#player-tool-options select')?.options.length === 1");
  await run("Array.from(document.querySelectorAll('#player-tool-options button')).find(button => button.textContent === 'Apply').click()");
  await until("document.querySelector('[data-player-tool=drums]').classList.contains('is-active')");
  await run("document.querySelector('[data-player-tool=drums]').click(); document.querySelector('#player-tool-options button').click()");
  await until("!document.querySelector('[data-player-tool=drums]').classList.contains('is-active')");
  await run("document.querySelector('[data-player-tool=reverse]').click()");
  await until("document.querySelector('[data-player-tool=reverse]').getAttribute('aria-pressed') === 'false'");
  await run("document.querySelector('[data-player-tool=tempo]').click(); document.querySelector('#player-tool-options button:nth-of-type(2)').click()");
  await until(`bottomPlayerAudio.src === ${JSON.stringify(sampleUrl)}`);
  await run('stopBottomPlayer()');
  assert.equal(await run("document.querySelector('[data-player-tool=reverse]').disabled"), true);
}

app.whenReady().then(checkApp).then(() => {
  console.log('Electron: navegação, falha de rede, downloads e atualização passaram.');
  app.exit(0);
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
