
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function section(filename, start, end) {
  const source = fs.readFileSync(path.join(__dirname, '..', filename), 'utf8');
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, 'Trecho de código ausente: ' + start);
  return source.slice(from, to);
}

test('o player informa a falha de reprodução da sample ativa', async () => {
  const audio = {
    paused: true,
    src: 'https://cdn.wavs.com/test.mp3',
    play: async () => { throw new Error('Prévia indisponível'); }
  };
  const element = { classList: { toggle() {}, remove() {} }, dataset: {} };
  const messages = [];
  const samples = [{ mp3: audio.src }];
  const player = section('renderer.js', 'function downloadDetails(', 'async function saveAppPreference(') + section('renderer.js', 'async function playSample(', 'const sampleFilters');
  await vm.runInNewContext(player + '\nplaySample(0)', {
    downloadMode: { value: 'producer' },
    playableSamples: () => samples,
    currentPack: { pack: {} },
    activeSampleIndex: 0,
    activePackPreviewId: null,
    window: { PreviewTools: { isTrack: () => true } },
    stopPackHoverPreview() {},
    bottomPlayerAudio: audio,
    showBottomPlayer() {},
    bottomPlayerTitle: element,
    bottomPlayerSubtitle: element,
    animatePlayerCover() {},
    coverUrl: () => '',
    bottomPlayerCover: element,
    bottomPlayerCoverFallback: element,
    bottomPlayerDownload: element,
    updateBottomPlayer() {},
    setDownloadStatus: (message) => messages.push(message)
  });
  assert.deepEqual(messages, ['Prévia indisponível']);
});

test('sair do pack ignora a resposta de uma requisição pendente', async () => {
  let resolvePack;
  const loadPack = () => new Promise((resolve) => { resolvePack = resolve; });
  const attributes = {};
  const classList = { add() {}, remove() {} };
  const ctx = vm.createContext({
    packRequestVersion: 0,
    activePackPreviewId: null,
    destroyPackWaveforms() {},
    appShell: {},
    findPackById: () => null,
    escapeHtml: (value) => value,
    URL,
    currentPack: null,
    stopBottomPlayer() {},
    stopPackHoverPreview() {},
    history: {},
    capturePreviousView() {},
    creatorProfile: null,
    creatorProfileLoading: false,
    creatorProfileError: '',
    loadingIndicatorMarkup: (text) => text,
    panel: {
      classList,
      replaceChildren() {},
      querySelector: () => null,
      setAttribute: (name, value) => { attributes[name] = value; }
    },
    document: { body: { classList } },
    setStatus() {},
    window: { wavsResolver: { loadPack } }
  });
  const close = section('renderer.js', 'function clearPackView()', 'function resetCatalogFilters()');
  const open = section('renderer.js', 'function renderPendingPack(', 'function openPackById(');
  const pending = vm.runInContext(close + open + '\nopenPack("test")', ctx);
  assert.equal(attributes['aria-busy'], 'true');
  vm.runInContext('clearPackView()', ctx);
  assert.equal(attributes['aria-busy'], 'false');
  resolvePack({ ok: true });
  await pending;

  ctx.appShell.scrollTop = 240;
  const failed = vm.runInContext('openPack("test")', ctx);
  assert.equal(ctx.appShell.scrollTop, 0);
  resolvePack({ ok: false, message: "Pack indisponível" });
  await failed;
  assert.equal(ctx.appShell.scrollTop, 240);
});

test('a busca usa a ordem Em alta e deriva os packs das samples, mesmo se os criadores falharem', async () => {
  let search;
  const requests = [];
  const ipcMain = { handle: (_name, handler) => { search = handler; } };
  const apiRequest = async (url) => {
    requests.push(url.split('?')[0]);
    if (url.startsWith('/api/producers?')) return { sellers: { data: {} } };
    if (url.startsWith('/api/sounds?')) {
      const params = new URL(url, 'https://api.wavs.com').searchParams;
      assert.equal(params.get('order'), 'trending');
      assert.equal(params.get('search'), 'kick');
      return { samples: { total: 120, last_page: 3, data: [
        { id: 2, title: 'Pocket', pack_id: 42, pack_title: 'Drums', mp3: 'https://cdn.wavs.com/test.mp3' },
        { id: 1, title: 'Kick', pack_id: 8, pack_title: 'Rhythm', mp3: 'https://cdn.wavs.com/kick.mp3' },
        { id: 3, title: 'Kit', pack_id: 42, pack_title: 'Drums' }
      ] } };
    }
    throw new Error('Endpoint inesperado: ' + url);
  };
  const matching = section('main.cjs', 'function normalizeSearchText(', 'function uniqueDownloadPath(');
  const handler = section('main.cjs', "async function requestSounds(", "ipcMain.handle('find-preview-drums'");
  vm.runInNewContext(matching + handler, { ipcMain, apiRequest, URL, URLSearchParams });
  const result = await search(null, 'kick', 1);
  assert.equal(result.ok, true);
  assert.deepEqual(Array.from(result.samples, (sample) => sample.title), ['Pocket', 'Kick', 'Kit']);
  assert.deepEqual(Array.from(result.packs, (pack) => pack.id), ['42', '8']);
  assert.equal(result.total, 120);
  assert.equal(result.lastPage, 3);
  assert.match(result.warning, /criadores/);
  assert.deepEqual(requests, ['/api/sounds', '/api/producers']);
});

test('a checagem obrigatória começa sem atraso e permite tentar novamente após erro', async () => {
  const { EventEmitter } = require('node:events');
  const autoUpdater = new EventEmitter();
  const messages = [];
  const handlers = new Map();
  let attempts = 0;
  autoUpdater.checkForUpdates = async () => {
    if (++attempts === 1) throw new Error('Sem conexão');
    autoUpdater.emit('update-available', { version: '1.2.8', releaseNotes: '- Atualização de teste' });
    return {};
  };
  const code = section('main.cjs', 'function reportCurrentVersion()', "ipcMain.handle('get-app-version'");
  const closure = [
    "let appUpdateStatus = { state: 'checking' };",
    'let appUpdateCheckInFlight = false, appUpdateAvailable = false, appUpdateDownloaded = false;',
    'let appUpdateDownloadStarted = false, appUpdateNotice = null, appUpdateReleaseInfo = null;',
    "let appUpdateNoticePath = 'pending-update-notice.json', appUpdateCheckTimer;",
    'function sendAppUpdateStatus(data) { appUpdateStatus = data; record(data); }'
  ].join('\n');
  const ctx = vm.createContext({
    app: { getVersion: () => '1.2.7', isPackaged: true },
    process: { platform: 'win32', env: {} },
    fs: { readFileSync() { throw Object.assign(new Error(), { code: 'ENOENT' }); } },
    autoUpdater,
    console: { warn() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    setInterval: () => ({}),
    record: (data) => messages.push(data.state)
  });
  vm.runInContext(closure + '\n' + code + '\nstartAppUpdater()', ctx);
  assert.equal(attempts, 1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(messages, ['checking', 'check-error']);
  await handlers.get('retry-app-update-check')();
  assert.deepEqual(messages, ['checking', 'check-error', 'checking', 'available']);
});

test('o catálogo inicia durante a verificação silenciosa e não reinicia após confirmação', () => {
  const layout = { inert: true };
  let catalogRequests = 0;
  const code = section('renderer.js', 'function openCatalogAfterUpdateCheck()', 'window.wavsResolver.onAppUpdateStatus(');
  const overlay = { dataset: {}, classList: { add() {} }, setAttribute() {} };
  const ctx = vm.createContext({
    appLayout: layout,
    appUpdateOverlay: overlay,
    appUpdateState: 'checking',
    appUpdatePreviousFocus: null,
    catalogStarted: false,
    document: {
      getElementById: () => ({ querySelector: selector => selector === 'small' ? {} : null, addEventListener() {}, remove() {} }),
      addEventListener() {}, removeEventListener() {}
    },
    window: { addEventListener() {}, removeEventListener() {} },
    setTimeout: () => 1, clearTimeout() {},
    matchMedia: () => ({ matches: true }),
    loadNewPacks: async () => { catalogRequests++; },
    loadDiscoveryPacks: () => { catalogRequests++; }
  });
  vm.runInContext(code, ctx);
  assert.equal(layout.inert, true);
  assert.equal(catalogRequests, 0);
  vm.runInContext("renderAppUpdateStatus({ state: 'checking' }); renderAppUpdateStatus({ state: 'current' });", ctx);
  assert.equal(layout.inert, false);
  assert.equal(catalogRequests, 2);
});

test('a faixa de recém-lançados ordena do mais novo ao mais antigo', () => {
  const dates = section('renderer.js', 'function getPackReleaseDate(', 'function formatPackDate(');
  const sort = section('renderer.js', 'function sortRecentPacks(', 'function sortPacks(');
  const packs = [
    { id: 1, released_at: '13 hours ago' },
    { id: 2, released_at: '1 day ago' },
    { id: 3, released_at: '8 hours ago' },
    { id: 4, released_at: '11 hours ago' }
  ];
  const sorted = vm.runInNewContext(dates + sort + '\nsortRecentPacks(packs)', { packs, packReleaseDateCache: new WeakMap() });
  assert.deepEqual(Array.from(sorted, (pack) => pack.id), [3, 4, 1, 2]);
  assert.deepEqual(packs.map((pack) => pack.id), [1, 2, 3, 4]);
});

test('ocultar a janela suspende o desenho do player e mantém a prévia tocando', () => {
  const visibility = section('renderer.js', "document.addEventListener('visibilitychange'", 'function syncPlayerVolumeControl()');
  const audio = { paused: false, src: 'https://cdn.wavs.com/preview.mp3' };
  const document = {
    visibilityState: 'hidden',
    addEventListener(_name, handler) { this.handleVisibility = handler; }
  };
  const cancelled = [];
  const context = vm.createContext({
    document,
    bottomPlayerAudio: audio,
    playerAnimationFrame: 7,
    lastCatalogRefreshAt: Date.now(),
    animatePlayerFrame() {},
    cancelAnimationFrame: (id) => cancelled.push(id),
    requestAnimationFrame: () => 8,
    stopPackHoverPreview() { audio.paused = true; audio.src = ''; }
  });
  vm.runInContext(visibility, context);
  document.handleVisibility();
  assert.deepEqual(cancelled, [7]);
  assert.equal(context.playerAnimationFrame, 0);
  assert.equal(audio.paused, false);
  assert.match(audio.src, /preview\.mp3$/);

  document.visibilityState = 'visible';
  document.handleVisibility();
  assert.equal(context.playerAnimationFrame, 8);
});

test('um MP3 redirecionado termina com o identificador solicitado', () => {
  const requestedUrl = 'https://cdn.wavs.com/original.mp3';
  const redirectedUrl = 'https://cdn.wavs.com/final.mp3';
  const request = { filename: 'sample.mp3', directory: '/samples' };
  const requestedDownloads = new Map([[requestedUrl, request]]);
  const activeDownloads = new Map();
  const sent = [];
  const callbacks = {};
  const downloadHandler = section('main.cjs', "  wavsSession.on('will-download'", '  Menu.setApplicationMenu(');
  let handle;
  vm.runInNewContext(downloadHandler, {
    wavsSession: { on: (_name, callback) => { handle = callback; } },
    requestedDownloads,
    activeDownloads,
    clearTimeout() {},
    uniqueDownloadPath: (name, directory) => path.join(directory, name),
    path,
    pathReservationKey: (name) => name,
    reservedPaths: new Set(),
    clearDownloadRequest: (url) => requestedDownloads.delete(url),
    rememberDownloadedSample() {},
    mainWindow: { isDestroyed: () => false, webContents: { send: (...event) => sent.push(event) } }
  });
  let prevented = false;
  const event = { preventDefault() { prevented = true; } };
  const item = {
    getURLChain: () => [requestedUrl, redirectedUrl],
    setSavePath: (destination) => assert.equal(destination, path.join(request.directory, request.filename)),
    on() {},
    once: (name, callback) => { callbacks[name] = callback; }
  };
  handle(event, item);
  assert.equal(prevented, false);
  assert.equal(activeDownloads.get(requestedUrl), item);
  callbacks.done({}, 'completed');
  assert.equal(sent[0][1].downloadId, requestedUrl);
  assert.equal(activeDownloads.size, 0);
  assert.equal(requestedDownloads.size, 0);
  handle(event, item);
  assert.equal(prevented, true);
});

test('uma prévia já em download não dispara uma confirmação de conclusão', async () => {
  const messages = [];
  const button = { dataset: { url: 'https://cdn.wavs.com/sample.mp3' }, closest: () => null };
  const download = section('renderer.js', 'async function downloadSample(', 'function waitForPackDownload(');
  await vm.runInNewContext(download + '\n downloadSample(button)', {
    downloadMode: { value: 'producer' },
    button,
    activePackDownload: null,
    bottomPlayerCover: { src: '' },
    setStatus: (message) => messages.push(message),
    setDownloadStatus: () => assert.fail('O download ainda está em andamento'),
    playNotificationBubble: () => assert.fail('O download ainda está em andamento'),
    requestQueuedDownload: async () => ({ status: 'already-exists', alreadyInProgress: true })
  });
  assert.deepEqual(messages, ['Esta prévia já está sendo baixada.']);
  assert.equal(button.disabled, false);
});

test('o arraste nativo usa somente o caminho de um MP3 registrado', () => {
  const allowedUrl = 'https://cdn.wavs.com/sample.mp3';
  const file = path.join('samples', 'sample.mp3');
  const dragIcon = {};
  let drag;
  let callback;
  const dragHandler = section('main.cjs', "ipcMain.on('drag-downloaded-sample'", "ipcMain.handle('get-sample-download-directory'");
  vm.runInNewContext(dragHandler, {
    ipcMain: { on: (_channel, handler) => { callback = handler; } },
    downloadedSamplePath: (url) => url === allowedUrl ? file : '',
    getAppIcon: () => ({
      resize: ({ width, height }) => {
        assert.equal(width, 28);
        assert.equal(height, 28);
        return dragIcon;
      }
    })
  });
  const event = { sender: { startDrag: (data) => { drag = data; } } };
  callback(event, 'arbitrary-file.mp3');
  assert.equal(drag, undefined);
  callback(event, allowedUrl);
  assert.equal(drag.file, file);
  assert.equal(drag.icon, dragIcon);
});

test('migra apenas o atalho antigo do Electron que disputa a identidade instalada', () => {
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wavs-shortcut-test-'));
  try {
    const legacyPath = path.join(root, 'Electron.lnk');
    const appId = 'com.nyoandwhite.wavsresolver';
    const shortcut = { appUserModelId: appId + '.dev', target: 'C:/dev/electron.exe', args: '' };
    fs.writeFileSync(legacyPath, 'legacy shortcut');
    const migrate = vm.runInNewContext(
      section('main.cjs', 'function archiveLegacyElectronShortcut(', 'function registerWindowsNotificationShortcut(') +
      '\narchiveLegacyElectronShortcut',
      { fs, path, installedAppUserModelId: appId, shell: { readShortcutLink: () => shortcut } }
    );
    migrate(root, root);
    shortcut.appUserModelId = appId;
    shortcut.args = '"C:/another-app"';
    migrate(root, root);
    shortcut.args = '';
    shortcut.target = 'C:/another-app/AnotherApp.exe';
    migrate(root, root);
    assert.deepEqual(fs.readdirSync(root), ['Electron.lnk']);

    shortcut.target = 'C:/dev/ELECTRON.EXE';
    migrate(root, root);
    migrate(root, root);
    const [backup] = fs.readdirSync(root);
    assert.match(backup, /^legacy-shortcut-/);
    assert.equal(fs.readFileSync(path.join(root, backup, 'Electron.lnk'), 'utf8'), 'legacy shortcut');
    assert.equal(fs.existsSync(legacyPath), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('downloads homônimos preservam as duas prévias e o histórico acima de 500 itens', (t) => {
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wavs-history-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const appSettings = { downloadedSamples: Array.from({ length: 500 }, (_, i) => ({
    url: 'https://cdn.wavs.com/' + i + '.mp3', path: path.join(directory, i + '.mp3')
  })) };
  const context = {
    downloadFolder: require('../download-folders.cjs').downloadFolder,
    appSettings, fs, path, process, URL, sampleDownloadDirectory: directory,
    reservedPaths: new Set(), requestedDownloads: new Map(), activeDownloads: new Map(),
    mainWindow: { isDestroyed: () => false, webContents: { downloadURL() {} } },
    registerDownloadRequest: (_url, request) => request,
    persistAppSettings: updates => { Object.assign(appSettings, updates); return { ok: true }; }
  };
  vm.runInNewContext(section('main.cjs', 'function uniqueDownloadPath(', 'function normalizeFavoritePack('), context);
  const start = url => context.startSamplePreviewDownload(url, 'Beat', 120, 'Studio');
  for (const id of ['one', 'two']) {
    const url = 'https://cdn.wavs.com/' + id + '.mp3';
    const result = start(url);
    assert.equal(result.downloadId, url);
    const destination = context.uniqueDownloadPath(result.filename, directory);
    fs.writeFileSync(destination, id);
    context.reservedPaths.clear();
    context.rememberDownloadedSample(url, destination, 'Beat', Date.now());
    const existing = start(url);
    assert.equal(existing.status, 'already-exists');
    assert.equal(fs.readFileSync(path.join(directory, existing.filename), 'utf8'), id);
  }
  assert.equal(appSettings.downloadedSamples.length, 502);
  const latest = appSettings.downloadedSamples[0];
  fs.unlinkSync(latest.path);
  assert.equal(start(latest.url).downloadId, latest.url);
});

test('paginar a busca mantém as waveforms anteriores e os índices dos novos players', () => {
  const pack = { id: 1 };
  const first = { pack_id: 1, pack };
  const list = {
    searchResults: [first], children: ['first'],
    insertAdjacentHTML(position, markup) {
      assert.equal(position, 'beforeend');
      this.children.push(markup);
    }
  };
  const context = {
    artistList: { isConnected: false }, sampleSearchList: list, sampleSearchResults: { classList: { toggle() {} } },
    globalSearchSamples: [first, { pack_id: 1, pack }], currentPack: null, activeSampleIndex: -1,
    renderSample: (_sample, _pack, index) => String(index),
    setupSamplePlayers: rows => assert.deepEqual([...rows], ['1']),
    destroySampleWaveforms: () => assert.fail('As ondas existentes devem ser preservadas')
  };
  vm.runInNewContext(section('renderer.js', 'function renderSearchSamples(', 'const searchPackHeading') +
    '\nrenderSearchSamples([{ id: 1 }]);', context);
  assert.deepEqual(list.children, ['first', '1']);
});

test('perfil consulta somente o produtor escolhido e limita os parâmetros de paginação e ordem', async () => {
  let load, calls = 0;
  const ipcMain = { handle: (name, fn) => { if (name === 'creator-samples') load = fn; } };
  const apiRequest = async route => {
    calls++;
    const params = new URL(route, 'https://api.wavs.com').searchParams;
    assert.equal(params.get('user_id'), '42');
    assert.equal(params.get('order'), 'recent');
    assert.equal(params.get('page'), '2');
    return { samples: { total: 51, current_page: 2, last_page: 2, data: [
      { id: 'ok', user_id: 42, pack_id: 5, mp3: 'https://cdn.wavs.com/a.mp3' },
      { id: 'outro', user_id: 27, pack_id: 6 }
    ] } };
  };
  vm.runInNewContext(section('main.cjs', 'async function requestSounds(', "ipcMain.handle('search-packs'"), { ipcMain, apiRequest, URL, URLSearchParams });
  for (const args of [['42',0,'recent'],['abc',1,'recent'],['42',1,'invalid']]) {
    assert.equal((await load(null,...args)).ok, false);
  }
  const result = await load(null, '42', 2, 'recent');
  assert.equal(calls, 1);
  assert.equal(result.ok, true);
  assert.deepEqual(Array.from(result.samples, item => item.id), ['ok']);
});
