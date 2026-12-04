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
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await run(condition)) return;
      await new Promise((resolve) => setTimeout(resolve, 35));
    }
    assert.fail('Estado esperado não apareceu: ' + condition);
  }

  const fixed = {
    'load-catalog-genres': [], 'get-downloaded-samples': [], 'get-app-preferences': {}, 'get-app-version': '1.2.24', 'get-favorite-packs': [],
    'get-sample-download-directory': 'C:/Samples',
    'choose-sample-download-directory': { path: 'C:/Nova pasta', cancelled: false },
    'acknowledge-app-update': { ok: true }
  };
  for (const [channel, value] of Object.entries(fixed)) ipcMain.handle(channel, () => value);
  let waveformRequests = 0;
  ipcMain.handle('load-waveform-audio', () => { waveformRequests += 1; return waveformFixture(); });
  ipcMain.handle('load-new-packs', () => catalog(snapshot, 1));
  ipcMain.handle('load-genre-packs', (_event, _genre, page) => failCatalog
    ? { ok: false, message: 'Sem conexão no catálogo' }
    : catalog(page === 1 ? snapshot : 100 * page, page));
  ipcMain.handle('load-creator-profile', (_event, _id, _name, _display, page) => page === 2
    ? { ok: false, message: 'Falha na página do criador' }
    : { ok: true, creator, packs: rows(400), page: 1, lastPage: 3, totalPacks: 90 });
  ipcMain.handle('load-pack', (_event, url) => {
    const id = Number(url.split('/').pop());
    return id === 999 ? { ok: false, message: 'Pack indisponível' }
      : { ok: true, packId: id, pack: pack(id), samples: [{ id: 'sample', title: 'Sample', mp3: sampleUrl }] };
  });
  ipcMain.handle('download-app-update', () => {
    win.webContents.send('app-update-status', { state: 'progress', percent: 40 });
    return { ok: true };
  });
  let downloadAttempts = 0;
  ipcMain.handle('download-sample-preview', () => {
    downloadAttempts += 1;
    return downloadAttempts === 1 ? { status: 'error', message: 'Falha simulada' }
      : { status: 'started', downloadId: sampleUrl, filename: 'Sample.mp3' };
  });
  win.webContents.session.webRequest.onBeforeRequest({ urls: [sampleUrl] }, (_details, done) => done({ cancel: true }));
  await win.loadFile(path.join(root, 'index.html'));
  assert.equal(nativeImage.createFromPath(path.join(root, 'wavs.png')).isEmpty(), false);
  const logos = await run(`(async () => {
    const logos = [...document.querySelectorAll('.window-title-mark, .brand-mark, .app-update-brand-mark')];
    await Promise.all(logos.map(logo => logo.decode()));
    return logos.map(logo => [logo.getAttribute('src'), logo.naturalWidth]);
  })()`);
  assert.deepEqual(logos, Array.from({ length: 4 }, () => ['wavs.png', 256]));
  await until("catalogPacks[0]?.id === '1' && discoveryPacks[0]?.id === '1' && !catalogRefreshInFlight && !genreFilterLoading");
  if (process.env.WAVS_SMOKE_APP) {
    console.log('Electron: as imagens e o catálogo inicial carregaram do app.asar.');
    return;
  }

  win.webContents.send('app-update-status', { state: 'available', version: '1.2.25', releaseNotes: 'Notas de teste' });
  await until("!appUpdateOverlay.classList.contains('hidden') && appLayout.inert");
  await run('appUpdateNowButton.click()');
  await until("appUpdateProgress.value === 40 && appUpdateOverlay.dataset.state === 'progress'");
  win.webContents.send('app-update-status', { state: 'applied' });
  await until("appUpdateOverlay.classList.contains('hidden') && !appLayout.inert");
  await run('document.querySelector("#nav-explore").click()');
  await until("catalogList.children[0]?.dataset.packId === '1'");

  snapshot = 51;
  await run('loadNewPacks()');
  assert.equal(await run('catalogList.children[0].dataset.packId'), '51');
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
  await run('openCreatorProfile({id:"3",username:"creator",display:"Criador"},2)');
  assert.equal(await run('history.state.creatorPage'), 1);
  assert.equal(await run('creatorProfilePage'), 1);
  await run('openPackById(999,true)');
  assert.ok(await run('!creatorProfilePanel.classList.contains("hidden")'));
  await run('openPackById(400,true)');
  await until("Boolean(panel.querySelector('.sample-waveform.waveform-ready'))");
  assert.ok(await run("(async () => { const url = panel.querySelector('.sample-waveform').dataset.url; const peaks = await RealWaveform.getPeaks(url, 360); return peaks[30] < peaks[260] && Boolean(localStorage.getItem('wf2:' + url + '|360')); })()"));
  assert.equal(waveformRequests, 1);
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
}

app.whenReady().then(checkApp).then(() => {
  console.log('Electron: navegação, falha de rede, downloads e atualização passaram.');
  app.exit(0);
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
