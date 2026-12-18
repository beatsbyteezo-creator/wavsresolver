const { app, BrowserWindow, Menu, dialog, session, shell, ipcMain, nativeImage } = require('electron');
const { autoUpdater } = require('electron-updater');
const { execFileSync } = require('node:child_process');
const { modes, downloadFolder } = require('./download-folders.cjs');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

app.setName('WavsResolver');
const installedAppUserModelId = 'com.nyoandwhite.wavsresolver';
const windowsAppUserModelId = app.isPackaged ? installedAppUserModelId : installedAppUserModelId + '.dev';
if (process.platform === 'win32') app.setAppUserModelId(windowsAppUserModelId);

let downloadDirectory;
let sampleDownloadDirectory;
let settingsPath;
let appSettings = {};
let wavsSession;
const API_BASE = 'https://api.wavs.com';
// Public client identifier shipped in the WAVS web client.
const API_CLIENT_SESSION = '116c0a73f6cae0c07cf9c9f99fc8bdcfd316ed31859f95fc16bd3a9ffb24561b';
let mainWindow;
let appUpdateCheckTimer;
let appUpdateStatus = { state: 'checking' };
let appUpdateCheckInFlight = false;
let appUpdateNotice = null;
const releasePage = "https://github.com/beatsbyteezo-creator/wavsresolver/releases/latest";
let appUpdateAvailable = false;
let appUpdateDownloadStarted = false;
let appUpdateDownloaded = false;
let appUpdateReleaseInfo = null;
let appUpdateNoticePath;
const reservedPaths = new Set();
const requestedDownloads = new Map();
const activeDownloads = new Map();

function getAppIconPath() {
  return path.join(app.isPackaged ? process.resourcesPath : __dirname, 'wavs.ico');
}

function getAppWindowIconPath() {
  return path.join(__dirname, 'wavs.png');
}

function getAppIcon() {
  const icon = nativeImage.createFromPath(getAppWindowIconPath());
  if (icon.isEmpty()) throw new Error(`Não foi possível carregar o ícone do app: ${getAppWindowIconPath()}`);
  return icon;
}

function registerDownloadRequest(url, request) {
  if (requestedDownloads.has(url)) throw new Error('Este download já está sendo iniciado.');
  const record = { ...request };
  record.timeout = setTimeout(() => {
    if (requestedDownloads.get(url) !== record) return;
    requestedDownloads.delete(url);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download-finished', {
        downloadId: url,
        filename: record.filename || 'prévia WAVS',
        state: record.cancelled ? 'cancelled' : 'interrupted'
      });
    }
  }, 30_000);
  requestedDownloads.set(url, record);
  return record;
}

function clearDownloadRequest(url, request) {
  if (!request || requestedDownloads.get(url) !== request) return;
  clearTimeout(request.timeout);
  requestedDownloads.delete(url);
}

function persistAppSettings(updates) {
  const nextSettings = { ...appSettings, ...updates };
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(nextSettings, null, 2), 'utf8');
  } catch (error) {
    return { ok: false, message: `Não foi possível salvar suas preferências: ${error.message}` };
  }
  appSettings = nextSettings;
  return { ok: true };
}

function openExternalUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
    shell.openExternal(url.href).catch((error) => console.error('Não foi possível abrir o link externo:', error));
  } catch (error) {
    console.error('O app bloqueou um link externo inválido:', error);
  }
}

function isTemporaryPath(target) {
  const temporaryDirectory = path.resolve(app.getPath('temp'));
  const relativePath = path.relative(temporaryDirectory, path.resolve(target));
  return relativePath === '' || (!relativePath.startsWith(`..${path.sep}`) && relativePath !== '..' && !path.isAbsolute(relativePath));
}

function getWindowsLaunchDetails() {
  const portableExecutable = process.env.PORTABLE_EXECUTABLE_FILE;
  const developmentLaunch = !app.isPackaged && !portableExecutable;
  const target = portableExecutable || process.execPath;
  return {
    target,
    args: developmentLaunch ? `"${app.getAppPath()}"` : '',
    icon: developmentLaunch ? getAppIconPath() : target
  };
}

function archiveLegacyElectronShortcut(shortcutDirectory, iconDirectory) {
  const legacyPath = path.join(shortcutDirectory, 'Electron.lnk');
  if (!fs.existsSync(legacyPath)) return;
  const shortcut = shell.readShortcutLink(legacyPath);
  // Only migrate the stale development shortcut that competes with the installed app.
  if (shortcut.appUserModelId !== installedAppUserModelId ||
      path.basename(shortcut.target).toLowerCase() !== 'electron.exe' || shortcut.args) return;
  const backup = fs.mkdtempSync(path.join(iconDirectory, 'legacy-shortcut-'));
  fs.copyFileSync(legacyPath, path.join(backup, 'Electron.lnk'), fs.constants.COPYFILE_EXCL);
  fs.unlinkSync(legacyPath);
}

function registerWindowsNotificationShortcut() {
  if (process.platform !== 'win32') return;
  const { target, args, icon } = getWindowsLaunchDetails();
  const iconDirectory = path.join(app.getPath('userData'), 'icons');
  const notificationIconPath = path.join(iconDirectory, 'wavs.png');
  const shortcutDirectory = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
  const shortcutName = app.isPackaged ? 'WavsResolver' : 'WavsResolver (dev)';
  const shortcutPath = path.join(shortcutDirectory, shortcutName + '.lnk');
  fs.mkdirSync(iconDirectory, { recursive: true });
  const notificationIcon = getAppIcon().resize({ width: 44, height: 44 });
  if (notificationIcon.isEmpty()) throw new Error('Não foi possível gerar o ícone das notificações do WavsResolver.');
  fs.writeFileSync(notificationIconPath, notificationIcon.toPNG());
  const appUserModelIdKey = `HKCU\\Software\\Classes\\AppUserModelId\\${windowsAppUserModelId}`;
  execFileSync('reg.exe', ['add', appUserModelIdKey, '/v', 'DisplayName', '/t', 'REG_SZ', '/d', 'WavsResolver', '/f'], { windowsHide: true, stdio: 'ignore' });
  execFileSync('reg.exe', ['add', appUserModelIdKey, '/v', 'IconUri', '/t', 'REG_SZ', '/d', notificationIconPath, '/f'], { windowsHide: true, stdio: 'ignore' });
  if (app.isPackaged && (!fs.existsSync(target) || isTemporaryPath(target))) {
    throw new Error('O app foi iniciado da pasta temporária; abra o executável portátil original para registrar um atalho permanente.');
  }
  fs.mkdirSync(shortcutDirectory, { recursive: true });
  const shortcutCreated = shell.writeShortcutLink(shortcutPath, 'create', {
    target,
    args,
    cwd: path.dirname(target),
    description: 'WavsResolver',
    icon,
    iconIndex: 0,
    appUserModelId: windowsAppUserModelId
  });
  if (!shortcutCreated) throw new Error('O Windows não conseguiu registrar o atalho de notificações do WavsResolver.');
  if (app.isPackaged) archiveLegacyElectronShortcut(shortcutDirectory, iconDirectory);
}

function getPackId(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !(url.hostname === 'wavs.com' || url.hostname.endsWith('.wavs.com'))) return null;
    const match = url.pathname.match(/^\/packs\/(\d+)(?:\/|$)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

async function apiRequest(pathname, { method = 'GET', token = null, body } = {}) {
  const headers = { Accept: 'application/json', 'X-Client-Session': API_CLIENT_SESSION };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const maxRetries = method === 'GET' ? 2 : 0;
  for (let attempt = 0; ; attempt += 1) {
    let response;
    try {
      response = await fetch(`${API_BASE}${pathname}`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000),
        cache: pathname.startsWith('/api/home/whats-new') ? 'no-store' : 'default'
      });
    } catch (error) {
      if (attempt < maxRetries && (error.name === 'TimeoutError' || error.name === 'TypeError')) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
        continue;
      }
      throw error;
    }
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = { error: raw || response.statusText }; }
    if (!response.ok) {
      const error = new Error(data.message || data.error || `WAVS respondeu ${response.status}.`);
      error.status = response.status;
      error.data = data;
      if (attempt < maxRetries && (response.status === 429 || response.status >= 500)) {
        const retryAfter = Number(response.headers.get('retry-after'));
        const delay = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 2000)
          : 300 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
    return data;
  }
}

function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/\br\s*&\s*b\b/g, 'rnb')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function uniqueDownloadPath(filename, directory = downloadDirectory) {
  const originalName = path.basename(filename || 'wavs-pack.zip');
  const ext = path.extname(originalName);
  const stem = path.basename(originalName, ext);
  let destination = path.join(directory, originalName);
  let suffix = 2;
  while (fs.existsSync(destination) || reservedPaths.has(pathReservationKey(destination))) {
    destination = path.join(directory, `${stem} (${suffix++})${ext}`);
  }
  reservedPaths.add(pathReservationKey(destination));
  return destination;
}

function pathReservationKey(filePath) {
  const normalizedPath = path.resolve(filePath);
  return process.platform === 'win32' ? normalizedPath.toLowerCase() : normalizedPath;
}

function downloadedSamples() {
  if (!Array.isArray(appSettings.downloadedSamples)) return [];
  // Older versions could register several URLs for one file. The oldest
  // record is the original download, newer aliases must be downloaded again.
  const paths = new Set();
  const entries = [];
  for (let i = appSettings.downloadedSamples.length - 1; i >= 0; i--) {
    const entry = appSettings.downloadedSamples[i];
    if (typeof entry?.url !== 'string' || typeof entry.path !== 'string' || !path.isAbsolute(entry.path)) continue;
    const key = pathReservationKey(entry.path);
    if (paths.has(key)) continue;
    paths.add(key);
    entries.push(entry);
  }
  return entries.reverse();
}

function downloadMetadata(entry, stats) {
  try {
    if (!entry || !path.isAbsolute(entry.path)) return null;
    stats ??= fs.statSync(entry.path, { throwIfNoEntry: false });
    if (!stats?.isFile()) return null;
    return {
      url: entry.url, title: entry.title || path.basename(entry.path), filename: path.basename(entry.path),
      size: stats.size, downloadedAt: entry.downloadedAt || stats.birthtimeMs || stats.mtimeMs
    };
  } catch { return null; }
}

function rememberDownloadedSample(url, filePath, title, downloadedAt) {
  const previous = downloadedSamples();
  const entries = previous.filter((entry) => entry.url !== url);
  const saved = previous.find((entry) => entry.url === url && entry.path === filePath);
  const entry = { url, path: filePath, title: title || path.basename(filePath), downloadedAt: downloadedAt || saved?.downloadedAt };
  entries.unshift(entry);
  const result = persistAppSettings({ downloadedSamples: entries });
  if (!result.ok) console.warn(result.message);
  return downloadMetadata(entry);
}

function downloadedSamplePath(url) {
  const filePath = downloadedSamples().find((entry) => entry.url === url)?.path;
  try { return typeof filePath === 'string' && path.isAbsolute(filePath)
    && fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() ? filePath : ''; } catch { return ''; }
}

function startSamplePreviewDownload(rawUrl, rawTitle, rawTempo, rawAuthor, rawFolderName = '') {
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error('O link da prévia MP3 é inválido.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'cdn.wavs.com' || !url.pathname.toLowerCase().endsWith('.mp3')) {
    throw new Error('A prévia não é um arquivo MP3 válido do WAVS.');
  }
  if (!mainWindow || mainWindow.isDestroyed()) throw new Error('A janela do app não está aberta.');
  url.hash = '';
  const targetDirectory = downloadFolder(sampleDownloadDirectory, rawFolderName);
  try {
    fs.accessSync(targetDirectory, fs.constants.W_OK);
  } catch {
    throw new Error('A pasta escolhida não está acessível para gravação. Escolha outra pasta para as samples.');
  }
  const filename = [rawTitle || 'wavs-sample', rawTempo ? `${rawTempo} BPM` : '', rawAuthor || 'autor desconhecido']
    .map((part) => String(part).trim())
    .filter(Boolean)
    .join(' - ')
    .replace(/\.wav(?= - |$)/i, '')
    .replace(/[<>:"\/\\|?*\x00-\x1f]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 120) || 'wavs-sample';
  const downloadFilename = `${filename}.mp3`;
  if (requestedDownloads.has(url.href) || activeDownloads.has(url.href)) {
    return { status: 'already-exists', filename: downloadFilename, path: targetDirectory, alreadyInProgress: true };
  }
  // A matching filename alone cannot identify a sample. uniqueDownloadPath
  // reserves a numbered copy for other URLs when the download starts.
  const saved = downloadedSamples().find((entry) => entry.url === url.href);
  if (saved && pathReservationKey(path.dirname(saved.path)) === pathReservationKey(targetDirectory)) {
    const metadata = downloadMetadata(saved);
    if (metadata) {
      return { status: 'already-exists', filename: metadata.filename, path: targetDirectory, alreadyInProgress: false, metadata };
    }
  }
  const request = registerDownloadRequest(url.href, { filename: downloadFilename, directory: targetDirectory, title: rawTitle });
  try {
    mainWindow.webContents.downloadURL(url.href);
  } catch (error) {
    clearDownloadRequest(url.href, request);
    throw error;
  }
  return { filename: `${filename}.mp3`, downloadId: url.href };
}

function normalizeFavoritePack(pack) {
  if (!pack || typeof pack !== 'object' || !/^\d+$/.test(String(pack.id ?? '')) || !String(pack.title ?? '').trim()) return null;
  const genres = Array.isArray(pack.genres)
    ? pack.genres.map((genre) => typeof genre === 'string' ? genre : genre?.title).filter((genre) => typeof genre === 'string').slice(0, 12)
    : [];
  const user = pack.user && typeof pack.user === 'object' ? {
    id: String(pack.user.id ?? '').slice(0, 80),
    username: String(pack.user.username ?? '').slice(0, 100),
    display: String(pack.user.display ?? '').slice(0, 150),
    thumb: typeof pack.user.thumb === 'string' && pack.user.thumb.startsWith('https://') ? pack.user.thumb.slice(0, 1000) : ''
  } : {};
  return {
    id: String(pack.id),
    title: String(pack.title).trim().slice(0, 300),
    thumb: typeof pack.thumb === 'string' && pack.thumb.startsWith('https://') ? pack.thumb.slice(0, 1000) : '',
    released_at: typeof pack.released_at === 'string' ? pack.released_at.slice(0, 50) : '',
    uploaded_at: typeof pack.uploaded_at === 'string' ? pack.uploaded_at.slice(0, 50) : '',
    is_free: Boolean(pack.is_free),
    audio_count: Math.max(0, Number(pack.audio_count) || 0),
    genres,
    user
  };
}

function getTitleBarStyle(theme) {
  return { color: '#00000000', symbolColor: theme === 'light' ? '#252032' : '#f5f0ff', height: 32 };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600, height: 1000, minWidth: 640, minHeight: 560, backgroundColor: appSettings.theme === 'light' ? '#ffffff' : '#000000', title: 'WavsResolver', autoHideMenuBar: true, show: false,
    icon: getAppIcon(),
    ...(process.platform === 'win32' ? { titleBarStyle: 'hidden', titleBarOverlay: getTitleBarStyle(appSettings.theme) } : {}),
    webPreferences: { partition: 'persist:wavs-personal', preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  if (process.platform === 'win32') {
    const { target, args, icon } = getWindowsLaunchDetails();
    mainWindow.setAppDetails({
      appId: windowsAppUserModelId,
      appIconPath: icon,
      relaunchCommand: [`"${target}"`, args].filter(Boolean).join(' '),
      relaunchDisplayName: app.getName()
    });
  }
  mainWindow.maximize();
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.webContents.on('did-finish-load', () => {
    if (appUpdateCheckTimer) sendAppUpdateStatus(appUpdateStatus);
    else startAppUpdater();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalUrl(url);
    return { action: 'deny' };
  });
  const appPageUrl = pathToFileURL(path.join(__dirname, 'index.html')).href;
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(appPageUrl)) return;
    event.preventDefault();
    openExternalUrl(url);
  });
  return mainWindow;
}

function sendAppUpdateStatus(data) {
  appUpdateStatus = data;
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('app-update-status', data);
  }
}

function reportCurrentVersion() {
  if (appUpdateNotice) sendAppUpdateStatus({ state: 'applied', ...appUpdateNotice });
  else sendAppUpdateStatus({ state: 'current', version: app.getVersion() });
}

async function checkPortableUpdate() {
  const response = await fetch('https://api.github.com/repos/beatsbyteezo-creator/wavsresolver/releases/latest', {
    headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('GitHub respondeu ' + response.status);
  const release = await response.json();
  const version = String(release.tag_name || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Versão publicada inválida.');
  const installed = app.getVersion().split('.').map(Number);
  const difference = version.split('.').map((part, index) => Number(part) - installed[index]).find(Boolean);
  if (difference > 0) {
    sendAppUpdateStatus({ state: 'manual', version, releaseNotes: String(release.body || '').slice(0, 12000) });
  } else {
    reportCurrentVersion();
  }
}

async function checkForAppUpdates() {
  if (appUpdateCheckInFlight || appUpdateAvailable || appUpdateDownloaded || ['applied', 'manual'].includes(appUpdateStatus.state)) return;
  const blocking = appUpdateStatus.state !== 'current';
  if (blocking) sendAppUpdateStatus({ state: 'checking', version: app.getVersion() });
  appUpdateCheckInFlight = true;
  try {
    if (process.env.PORTABLE_EXECUTABLE_FILE) await checkPortableUpdate();
    else if (!await autoUpdater.checkForUpdates()) throw new Error('O atualizador está indisponível.');
  } catch (error) {
    console.warn('Falha ao verificar atualizações:', error.message || error);
    if (blocking) sendAppUpdateStatus({ state: 'check-error', version: app.getVersion() });
  } finally {
    appUpdateCheckInFlight = false;
  }
}

function startAppUpdater() {
  if (!app.isPackaged || process.platform !== 'win32') {
    reportCurrentVersion();
    return;
  }
  try {
    const notice = JSON.parse(fs.readFileSync(appUpdateNoticePath, 'utf8'));
    if (notice?.version === app.getVersion()) {
      appUpdateNotice = { version: notice.version, releaseNotes: String(notice.releaseNotes || '').slice(0, 12000) };
    } else {
      fs.unlinkSync(appUpdateNoticePath);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Não foi possível carregar as novidades da atualização:', error);
  }
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.autoRunAppAfterInstall = true;
  autoUpdater.on('update-available', (info) => {
    appUpdateAvailable = true;
    appUpdateDownloadStarted = false;
    appUpdateDownloaded = false;
    let releaseNotes = Array.isArray(info.releaseNotes)
      ? info.releaseNotes.map((item) => item?.note).filter(Boolean).join('\n\n')
      : typeof info.releaseNotes === 'string' ? info.releaseNotes : '';
    const notesContainEncodingErrors = releaseNotes.includes('\uFFFD');
    releaseNotes = releaseNotes
      .replace(/<br\s*\/?\s*>/gi, '\n')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<h[1-6]\b[^>]*>/gi, '\n## ')
      .replace(/<\/(?:li|p|h[1-6]|div|section)>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, ' ')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (notesContainEncodingErrors || !releaseNotes) {
      releaseNotes = '## Novidades\n- Correção de bugs visuais e de navegação.\n- Upgrade no visual e na fluidez do app.';
    }
    appUpdateReleaseInfo = { version: info.version, releaseNotes: releaseNotes.slice(0, 12000) };
    sendAppUpdateStatus({ state: 'available', ...appUpdateReleaseInfo });
  });
  autoUpdater.on('update-not-available', reportCurrentVersion);
  autoUpdater.on('download-progress', (progress) => sendAppUpdateStatus({ state: 'progress', ...appUpdateReleaseInfo, percent: progress.percent }));
  autoUpdater.on('update-downloaded', (info) => {
    appUpdateDownloaded = true;
    const notice = {
      version: info.version || appUpdateReleaseInfo?.version || '',
      releaseNotes: appUpdateReleaseInfo?.releaseNotes || '',
      downloadedAt: Date.now()
    };
    try {
      fs.writeFileSync(appUpdateNoticePath, JSON.stringify(notice), 'utf8');
    } catch (error) {
      console.error('Não foi possível salvar as novidades da atualização:', error);
    }
    sendAppUpdateStatus({ state: 'downloaded', ...appUpdateReleaseInfo, version: notice.version });
    // Apply the NSIS update silently, then relaunch WavsResolver.
    const installTimer = setTimeout(() => autoUpdater.quitAndInstall(true, true), 1100);
    installTimer.unref?.();
  });
  autoUpdater.on('error', (error) => {
    if (!appUpdateDownloaded) return;
    console.warn('Falha ao instalar atualização:', error.message || error);
    sendAppUpdateStatus({ state: 'install-error', ...appUpdateReleaseInfo });
  });
  appUpdateCheckTimer = setInterval(checkForAppUpdates, 60 * 1000);
  appUpdateCheckTimer.unref?.();
  void checkForAppUpdates();
}

ipcMain.handle('retry-app-update-check', () => {
  if (appUpdateStatus.state === 'check-error') return checkForAppUpdates();
});
ipcMain.handle('open-app-update-release', () => {
  if (appUpdateStatus.state === 'manual') return shell.openExternal(releasePage);
});

ipcMain.handle('get-app-version', () => app.getVersion());
ipcMain.handle('download-app-update', async () => {
  if (!appUpdateAvailable) return { ok: false, message: 'Não há uma atualização disponível agora.' };
  if (appUpdateDownloaded) {
    if (appUpdateStatus.state === 'install-error') {
      sendAppUpdateStatus({ state: 'downloaded', ...appUpdateReleaseInfo });
      autoUpdater.quitAndInstall(true, true);
    }
    return { ok: true, ready: true };
  }
  if (appUpdateDownloadStarted) return { ok: true, downloading: true };
  appUpdateDownloadStarted = true;
  sendAppUpdateStatus({ state: 'download-started', ...appUpdateReleaseInfo });
  try {
    await autoUpdater.downloadUpdate();
    return { ok: true, downloading: true };
  } catch (error) {
    appUpdateDownloadStarted = false;
    console.warn('Não foi possível iniciar o download da atualização:', error.message || error);
    sendAppUpdateStatus({ state: 'download-error', ...appUpdateReleaseInfo });
    return { ok: false, message: error.message || 'Não foi possível iniciar o download.' };
  }
});
ipcMain.handle('acknowledge-app-update', () => {
  try {
    if (appUpdateNoticePath && fs.existsSync(appUpdateNoticePath)) fs.unlinkSync(appUpdateNoticePath);
    appUpdateNotice = null;
    reportCurrentVersion();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error.message };
  }
});
ipcMain.handle('load-pack', async (_event, link) => {
  const packId = getPackId(link);
  if (!packId) return { ok: false, message: 'Cole um link WAVS no formato https://wavs.com/packs/ID.' };
  try {
    const [packResponse, audioResponse] = await Promise.all([
      apiRequest(`/api/pack/${packId}`), apiRequest(`/api/pack/${packId}/audio?perpage=all`)
    ]);
    const pack = packResponse.pack;
    const samples = audioResponse.samples?.data;
    if (!pack || !Array.isArray(samples)) return { ok: false, message: 'Não encontrei esse pack no catálogo do WAVS.' };
    return { ok: true, packId, pack, samples, sampleCount: audioResponse.samples.total ?? samples.length, sampleTypes: audioResponse.sample_type_counts ?? {} };
  } catch (error) {
    return { ok: false, message: error.message || 'Não consegui carregar este pack agora.' };
  }
});

// Read only JSON from the public Explore page. Ignore unrelated page records.
async function loadExploreFeed() {
  const response = await fetch('https://wavs.com/explore', { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Explore indisponível');
  const html = await response.text();
  const chunks = [];
  for (const match of html.matchAll(/<script[^>]*>self\.__next_f\.push\((.*?)\)<\/script>/gs)) {
    try {
      const [kind, data] = JSON.parse(match[1]);
      if (kind === 1 && typeof data === 'string') chunks.push(data);
    } catch { /* Ignore incomplete chunks. */ }
  }
  const feed = { slides: [], shelves: [], creators: [], collections: [] };
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (Array.isArray(node.slides)) feed.slides = node.slides.filter(slide => /^\/packs\/\d+$/.test(slide?.href));
    if (Array.isArray(node.packs) && node.title) {
      const packs = node.packs.filter(pack => /^\d+$/.test(pack?.id)).map(pack => ({
        id: String(pack.id), title: pack.title, thumb: pack.thumb, audio_count: pack.audioCount,
        user: pack.creator, genres: pack.genre ? [pack.genre] : []
      }));
      if (packs.length) feed.shelves.push({ title: node.title, packs });
    }
    if (Array.isArray(node.movers)) feed.creators = node.movers.map(item => item.creator).filter(Boolean);
    if (Array.isArray(node.collections)) feed.collections = node.collections.map(item => item.title).filter(Boolean);
    visit(node.children);
  }
  for (const line of chunks.join('').split('\n')) {
    if (!/^[\da-f]+:\[/.test(line)) continue;
    try { visit(JSON.parse(line.slice(line.indexOf(':') + 1))); } catch { /* Non-JSON page record. */ }
  }
  return feed;
}

ipcMain.handle('load-explore-feed', () => loadExploreFeed().catch(() => null));

ipcMain.handle('load-catalog-genres', async () => {
  try {
    const { data } = await apiRequest('/api/genres');
    return Array.isArray(data) ? data.filter((genre) => genre?.title && /^\d+$/.test(String(genre.id))) : [];
  } catch { return []; }
});
ipcMain.handle('load-new-packs', () => loadGenrePacks('all', 1));

ipcMain.handle('load-waveform-audio', async (_event, rawUrl) => {
  const url = new URL(rawUrl);
  if (url.origin !== 'https://cdn.wavs.com' || url.username || url.password || !url.pathname.toLowerCase().endsWith('.mp3')) {
    throw new Error('Endereço de prévia MP3 inválido.');
  }
  const maxBytes = 24 * 1024 * 1024;
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
  if (!response.ok || !response.body) throw new Error('Não foi possível ler a prévia para desenhar a onda.');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    if (Number(response.headers.get('content-length')) > maxBytes) throw new Error('Prévia muito grande para desenhar a onda.');
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('Prévia muito grande para desenhar a onda.');
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return bytes.buffer;
  } finally {
    await reader.cancel().catch(() => {});
  }
});

ipcMain.handle('load-pack-preview', async (_event, rawPackId) => {
  const packId = String(rawPackId ?? '').trim();
  if (!/^\d+$/.test(packId)) return { ok: false, message: 'O pack selecionado não tem um identificador válido.' };
  try {
    const response = await apiRequest(`/api/pack/${packId}/audio?perpage=all`);
    const samples = response.samples?.data;
    if (!Array.isArray(samples)) return { ok: false, message: 'O WAVS não retornou prévias válidas para este pack.' };
    const preview = samples.find((sample) => {
      if (typeof sample?.mp3 !== 'string') return false;
      try {
        const url = new URL(sample.mp3);
        return url.protocol === 'https:' && url.hostname === 'cdn.wavs.com' && url.pathname.toLowerCase().endsWith('.mp3');
      } catch {
        return false;
      }
    });
    if (!preview) return { ok: false, message: 'Este pack não tem uma prévia MP3 disponível.' };
    return { ok: true, url: preview.mp3 };
  } catch (error) {
    return { ok: false, message: error.message || 'Não consegui carregar a prévia deste pack.' };
  }
});

async function loadGenrePacks(rawGenreId, rawPage) {
  const genreId = String(rawGenreId ?? '').trim();
  const page = Number(rawPage);
  if (genreId !== 'all' && !/^\d+$/.test(genreId)) return { ok: false, message: 'O gênero selecionado não tem um identificador válido.' };
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000) return { ok: false, message: 'Página de gênero inválida.' };
  try {
    const response = genreId === 'all'
      ? await apiRequest(`/api/packs/search-by-title?${new URLSearchParams({ page: String(page), search_title: '' })}`)
      : await apiRequest(`/api/home/whats-new?${new URLSearchParams({ genre_id: genreId, page: String(page) })}`);
    const pageData = genreId === 'all' ? response : response.packs ?? response.data ?? response;
    const pagination = pageData.meta ?? pageData.pagination ?? response.meta ?? response.pagination ?? {};
    const packs = Array.isArray(pageData.data) ? pageData.data : Array.isArray(pageData) ? pageData : null;
    if (!Array.isArray(packs)) return { ok: false, message: genreId === 'all'
      ? 'O WAVS não retornou uma lista válida do catálogo completo.'
      : 'O WAVS não retornou uma lista válida para este gênero.' };
    const currentPage = Number(pageData.current_page ?? pageData.currentPage ?? pagination.current_page ?? pagination.currentPage ?? response.current_page) || page;
    const total = Number(pageData.total ?? pagination.total ?? response.total) || 0;
    const perPage = Number(pageData.per_page ?? pageData.perPage ?? pagination.per_page ?? pagination.perPage ?? response.per_page ?? response.perPage) || 0;
    const reportedLastPage = Number(pageData.last_page ?? pageData.lastPage ?? pagination.last_page ?? pagination.lastPage ?? response.last_page ?? response.lastPage);
    const lastPage = reportedLastPage > 0 ? reportedLastPage : total > 0 && perPage > 0 ? Math.ceil(total / perPage) : packs.length > 0 ? currentPage + 1 : currentPage;
    return {
      ok: true,
      packs,
      page: currentPage,
      lastPage,
      total: total || packs.length
    };
  } catch (error) {
    return { ok: false, message: error.message || (genreId === 'all'
      ? 'Não consegui carregar o catálogo completo do WAVS.'
      : 'Não consegui carregar os packs deste gênero no WAVS.') };
  }
}

ipcMain.handle('load-genre-packs', (_event, genreId, page) => loadGenrePacks(genreId, page));

ipcMain.handle('load-creator-profile', async (_event, rawId, rawUsername, rawDisplay, rawPage) => {
  const id = String(rawId ?? '').trim();
  const username = String(rawUsername ?? '').trim();
  const display = String(rawDisplay ?? '').trim();
  const page = Number(rawPage ?? 1);
  if ((id && !/^\d+$/.test(id)) || (username && !/^[\p{L}\p{N}._-]+$/u.test(username))
    || (!username && display.length < 2) || !Number.isSafeInteger(page) || page < 1 || page > 1000) {
    return { ok: false, message: 'O criador selecionado não tem um identificador válido.' };
  }
  try {
    let profileUsername = username;
    if (!profileUsername) {
      const query = display || id;
      const params = new URLSearchParams({ search: query, page: '1', perpage: '30', order: 'relevancy' });
      const searchResponse = await apiRequest(`/api/producers?${params}`);
      const sellers = searchResponse.sellers?.data;
      if (!Array.isArray(sellers)) return { ok: false, message: 'O WAVS não retornou resultados de criador válidos.' };
      const normalizedQuery = query.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
      const match = sellers.find((seller) => (id && String(seller.id) === id) || [
        seller.display,
        seller.username
      ].some((name) => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase() === normalizedQuery));
      if (!match?.username) return { ok: false, message: 'Não encontrei esse criador no WAVS.' };
      if (id && String(match.id) !== id) return { ok: false, message: 'O perfil deste criador não está disponível no WAVS.' };
      profileUsername = match.username;
    }
    const profileResponse = await apiRequest(`/api/producer/${encodeURIComponent(profileUsername)}?redirect=true`);
    const creator = profileResponse.seller;
    if (!creator || (id && String(creator.id) !== id)) {
      return { ok: false, message: 'O perfil deste criador não está disponível no WAVS.' };
    }
    if (!/^\d+$/.test(String(creator.id ?? ''))) {
      return { ok: false, message: 'O perfil deste criador não tem um identificador válido para carregar os packs.' };
    }
    const params = new URLSearchParams({ page: String(page), perpage: '30' });
    const packsResponse = await apiRequest(`/api/producer/${encodeURIComponent(creator.id)}/packs?${params}`);
    if (!Array.isArray(packsResponse.data)) {
      return { ok: false, message: 'O perfil foi carregado, mas o WAVS não retornou os packs deste criador.' };
    }
    const creatorSummary = {
      id: creator.id,
      display: creator.display || creator.username,
      username: creator.username,
      thumb: creator.thumb
    };
    const packs = packsResponse.data.map((pack) => ({ ...pack, user: pack.user || creatorSummary }));
    return {
      ok: true,
      creator,
      packs,
      totalPacks: Number(packsResponse.total) || packs.length,
      page: Number(packsResponse.current_page) || page,
      lastPage: Number(packsResponse.last_page || packsResponse.lastPage) || Math.max(1, Math.ceil((Number(packsResponse.total) || packs.length) / 30))
    };
  } catch (error) {
    return { ok: false, message: error.message || 'Não consegui carregar o perfil deste criador.' };
  }
});

ipcMain.handle('get-favorite-packs', () => appSettings.favoritePacks || []);
ipcMain.handle('get-app-preferences', () => ({
  downloadMode: modes.includes(appSettings.downloadMode) ? appSettings.downloadMode : 'flat',
  theme: appSettings.theme === 'light' ? 'light' : 'dark',
  playerVolume: Number.isFinite(appSettings.playerVolume) && appSettings.playerVolume >= 0 && appSettings.playerVolume <= 1
    ? appSettings.playerVolume
    : null
}));
ipcMain.handle('save-app-preference', (_event, rawKey, rawValue) => {
  const key = String(rawKey ?? '');
  if (key === 'downloadMode' && modes.includes(rawValue)) return persistAppSettings({ downloadMode: rawValue });
  if (key === 'theme') {
    if (rawValue !== 'dark' && rawValue !== 'light') return { ok: false, message: 'O tema selecionado é inválido.' };
    const result = persistAppSettings({ theme: rawValue });
    if (process.platform === 'win32' && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitleBarOverlay(getTitleBarStyle(rawValue));
    }
    return result;
  }
  if (key === 'playerVolume') {
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value < 0 || value > 1) return { ok: false, message: 'O volume precisa estar entre 0 e 1.' };
    return persistAppSettings({ playerVolume: value });
  }
  return { ok: false, message: 'Esta preferência não pode ser alterada.' };
});
ipcMain.handle('toggle-favorite-pack', (_event, rawPack) => {
  const pack = normalizeFavoritePack(rawPack);
  if (!pack) return { ok: false, message: 'Não foi possível salvar este pack: os dados recebidos são inválidos.' };
  const favorites = appSettings.favoritePacks || [];
  const alreadySaved = favorites.some((favorite) => favorite.id === pack.id);
  const nextFavorites = alreadySaved
    ? favorites.filter((favorite) => favorite.id !== pack.id)
    : [pack, ...favorites];
  const result = persistAppSettings({ favoritePacks: nextFavorites });
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, favoritePacks: nextFavorites, saved: !alreadySaved };
});

async function requestSounds(params, requestedPage, creatorId = '') {
  const response = await apiRequest(`/api/sounds?${params}`);
  const pageData = response.samples;
  if (!Array.isArray(pageData?.data)) throw new Error('O WAVS não retornou samples válidas para esta busca.');
  const samples = pageData.data.flatMap((sample) => {
    if (creatorId && String(sample.user_id ?? sample.pack?.user?.id) !== creatorId) return [];
    let mp3 = typeof sample.mp3 === 'string' ? sample.mp3 : '';
    try {
      const url = new URL(mp3);
      if (url.protocol !== 'https:' || url.origin !== 'https://cdn.wavs.com' || url.username || url.password || !url.pathname.toLowerCase().endsWith('.mp3')) mp3 = '';
    } catch {
      mp3 = '';
    }
    const pack = sample.pack || {};
    const packId = String(sample.pack_id || pack.id || '');
    if (!/^\d+$/.test(packId)) return [];
    const genres = Array.isArray(sample.genres)
      ? sample.genres.map((item) => typeof item === 'string' ? item : item?.genre?.title || item?.title).filter(Boolean)
      : [];
    const user = pack.user || {
      id: sample.user_id || '',
      display: sample.user_display || '',
      username: sample.user_username || '',
      thumb: sample.user_thumb || ''
    };
    return [{
      ...sample,
      mp3,
      pack_id: packId,
      pack_title: sample.pack_title || pack.title || '',
      pack_thumb: sample.pack_thumb || pack.thumb || '',
      user_display: sample.user_display || user.display || '',
      user_username: sample.user_username || user.username || '',
      pack: {
        ...pack,
        id: packId,
        title: sample.pack_title || pack.title || '',
        thumb: sample.pack_thumb || pack.thumb || '',
        genres: Array.isArray(pack.genres) && pack.genres.length ? pack.genres : genres,
        audio_count: pack.audio_count ?? sample.pack_audio_count ?? null,
        user
      }
    }];
  });
  return {
    samples,
    page: Number(pageData.current_page) || requestedPage,
    lastPage: Number(pageData.last_page) || requestedPage,
    total: Number(pageData.total) || samples.length
  };
}

ipcMain.handle('creator-samples', async (_event, id, page, order) => {
  if (!/^\d+$/.test(String(id)) || !Number.isSafeInteger(page) || page < 1 || page > 1000 ||
      !['recent', 'trending'].includes(order)) return { ok: false };
  try {
    const params = new URLSearchParams({ user_id: String(id), order, page: String(page), perpage: '50' });
    return { ok: true, ...await requestSounds(params, page, String(id)) };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('search-packs', async (_event, rawQuery, rawPage) => {
  const query = String(rawQuery ?? '').trim();
  const page = Number(rawPage);
  if (query.length < 2) return { ok: false, message: 'Digite pelo menos 2 caracteres para buscar samples.' };
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000) return { ok: false, message: 'Página de busca inválida.' };
  try {
    const loadSearchSamples = async (requestedPage) => {
      const params = new URLSearchParams({
        search: query,
        order: 'trending',
        page: String(requestedPage),
        perpage: '50'
      });
      return requestSounds(params, requestedPage);
    };

    const loadCreators = async () => {
      const producerQuery = query.replace(/^@/, '').trim();
      const params = new URLSearchParams({ search: producerQuery, page: '1', perpage: '10', order: 'relevancy' });
      const response = await apiRequest(`/api/producers?${params}`);
      const producerData = response.sellers?.data;
      if (!Array.isArray(producerData)) throw new Error('O WAVS não retornou resultados de criadores válidos.');
      const producers = Array.isArray(producerData) ? producerData : [];
      const normalizedQuery = normalizeSearchText(producerQuery);
      return producers
        .filter((producer) => /^\d+$/.test(String(producer?.id ?? '')) && typeof producer?.username === 'string' && /^[\p{L}\p{N}._-]+$/u.test(producer.username))
        .map((producer) => ({
          id: String(producer.id),
          display: String(producer.display || producer.username).slice(0, 100),
          username: producer.username.slice(0, 100),
          thumb: typeof producer.thumb === 'string' ? producer.thumb : ''
        }))
        .sort((left, right) => {
          const leftNames = [left.display, left.username].map(normalizeSearchText);
          const rightNames = [right.display, right.username].map(normalizeSearchText);
          const leftExact = leftNames.includes(normalizedQuery);
          const rightExact = rightNames.includes(normalizedQuery);
          return Number(rightExact) - Number(leftExact);
        });
    };

    const [sampleResult, creatorResult] = await Promise.allSettled([
      loadSearchSamples(page),
      page === 1 ? loadCreators() : Promise.resolve([])
    ]);
    if (sampleResult.status === 'rejected') throw sampleResult.reason;
    const { samples, ...pagination } = sampleResult.value;
    const packs = new Map();
    const uniqueSamples = new Map();
    for (const sample of samples) {
      if (!packs.has(sample.pack_id)) packs.set(sample.pack_id, sample.pack);
      const key = String(sample.id ?? (sample.mp3 || `${sample.pack_id}:${sample.title}`));
      if (!uniqueSamples.has(key)) uniqueSamples.set(key, sample);
    }
    return {
      ok: true,
      packs: [...packs.values()],
      samples: [...uniqueSamples.values()],
      creators: creatorResult.status === 'fulfilled' ? creatorResult.value : [],
      warning: creatorResult.status === 'rejected' ? 'A busca de criadores falhou.' : '',
      ...pagination
    };
  } catch (error) {
    return { ok: false, message: error.message || 'Não consegui pesquisar as samples no WAVS.' };
  }
});

ipcMain.handle('find-preview-drums', async (_event, rawTempo, rawGenres, currentUrl) => {
  const tempo = Number(rawTempo);
  if (!Number.isFinite(tempo) || tempo < 30 || tempo > 420) return { ok: false, message: 'Enter a valid BPM to find matching drums.' };
  const genres = new Set(Array.isArray(rawGenres) ? rawGenres.slice(0, 12).map((genre) => normalizeSearchText(genre)) : []);
  try {
    const pages = await Promise.allSettled([1, 2].map((page) => {
      const params = new URLSearchParams({ search: 'drum loop', page: String(page), perpage: '50', order: 'relevancy' });
      return apiRequest(`/api/sounds?${params}`);
    }));
    if (pages.every((page) => page.status === 'rejected')) throw pages[0].reason;
    const candidates = new Map();
    for (const page of pages) {
      for (const sample of page.value?.samples?.data || []) {
        if (sample.sample_type !== 'loop' || sample.mp3 === currentUrl) continue;
        const instruments = sample.instruments || [];
        if (!instruments.some((item) => normalizeSearchText(item?.instrument?.title || item?.title || item) === 'drums')) continue;
        const bpm = Number(sample.tempo);
        if (!Number.isFinite(bpm) || bpm <= 0) continue;
        let url;
        try { url = new URL(sample.mp3); } catch { continue; }
        if (url.origin !== 'https://cdn.wavs.com' || url.username || url.password || !url.pathname.toLowerCase().endsWith('.mp3')) continue;
        const alternatives = [bpm, bpm / 2, bpm * 2];
        const distance = (value) => Math.abs(Math.log2(tempo / value));
        const matchedTempo = alternatives.reduce((best, value) => distance(value) < distance(best) ? value : best);
        if (distance(matchedTempo) > 0.35) continue;
        const sameGenre = (sample.genres || []).some((item) => genres.has(normalizeSearchText(item?.genre?.title || item?.title || item)));
        candidates.set(url.href, {
          url: url.href, title: sample.title || 'WAVS drum loop', bpm, matchedTempo,
          start: Math.max(0, Number(sample.loop_start_time) || 0),
          end: Math.max(0, Number(sample.loop_end_time) || 0),
          score: distance(matchedTempo) - (sameGenre ? 0.06 : 0)
        });
      }
    }
    return { ok: true, drums: [...candidates.values()].sort((a, b) => a.score - b.score).slice(0, 12) };
  } catch {
    return { ok: false, message: 'Could not load drum loops from WAVS.' };
  }
});

ipcMain.handle('download-sample-preview', async (_event, url, title, tempo, author, folderName) => {
  try {
    const download = startSamplePreviewDownload(url, title, tempo, author, folderName);
    return { status: 'started', ...download };
  } catch (error) {
    return { status: 'error', message: error.message || 'Não consegui iniciar o download da prévia.' };
  }
});
ipcMain.handle('cancel-sample-preview-download', (_event, rawDownloadId) => {
  let url;
  try { url = new URL(rawDownloadId); } catch { return { ok: false, message: 'O identificador do download é inválido.' }; }
  if (url.protocol !== 'https:' || url.hostname !== 'cdn.wavs.com' || !url.pathname.toLowerCase().endsWith('.mp3')) {
    return { ok: false, message: 'O download solicitado não é uma prévia MP3 válida do WAVS.' };
  }
  const request = requestedDownloads.get(url.href);
  const item = activeDownloads.get(url.href);
  if (!request && !item) return { ok: false, message: 'Este download não está mais ativo.' };
  if (request) request.cancelled = true;
  if (item) item.cancel();
  return { ok: true };
});

ipcMain.handle('get-downloaded-samples', async () => {
  const history = downloadedSamples();
  const results = [];
  // Limit concurrent disk access when the library is on a slow drive.
  for (let offset = 0; offset < history.length; offset += 16) {
    const batch = history.slice(offset, offset + 16);
    const metadata = await Promise.all(batch.map(async (entry) => {
      if (!path.isAbsolute(entry.path)) return null;
      const stats = await fs.promises.stat(entry.path).catch(() => null);
      return stats && downloadMetadata(entry, stats);
    }));
    results.push(...metadata.filter(Boolean));
  }
  return results;
});
ipcMain.handle('read-downloaded-preview', async (_event, url) => {
  const filePath = downloadedSamplePath(url);
  if (!filePath) throw new Error('O arquivo não está mais na pasta de downloads.');
  const maxSize = 64 * 1024 * 1024;
  const file = await fs.promises.open(filePath, 'r');
  try {
    const stats = await file.stat();
    if (!stats.isFile() || stats.size > maxSize) throw new Error('Arquivo indisponível para prévia local.');
    const buffer = Buffer.alloc(stats.size);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + offset);
  } finally { await file.close(); }
});
ipcMain.handle('open-sample-directory', async (_event, url) => {
  if (!url) return { error: await shell.openPath(sampleDownloadDirectory) };
  const filePath = downloadedSamplePath(url);
  if (!filePath) return { missing: true, error: 'Arquivo indisponível. Você pode baixar a sample novamente.' };
  shell.showItemInFolder(filePath);
  return { error: '' };
});
ipcMain.on('drag-downloaded-sample', (event, url) => {
  const filePath = downloadedSamplePath(url);
  if (!filePath) return;
  const icon = getAppIcon().resize({ width: 28, height: 28 });
  event.sender.startDrag({ file: filePath, icon });
});

ipcMain.handle('get-sample-download-directory', () => sampleDownloadDirectory);
ipcMain.handle('choose-sample-download-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Escolher pasta para as samples',
    defaultPath: sampleDownloadDirectory,
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || !result.filePaths[0]) return { cancelled: true, path: sampleDownloadDirectory };
  const selectedDirectory = result.filePaths[0];
  const settingsResult = persistAppSettings({ sampleDownloadDirectory: selectedDirectory });
  if (!settingsResult.ok) return { cancelled: false, error: settingsResult.message };
  sampleDownloadDirectory = selectedDirectory;
  return { cancelled: false, path: sampleDownloadDirectory };
});

app.whenReady().then(() => {
  try {
    registerWindowsNotificationShortcut();
  } catch (error) {
    console.error('Não foi possível registrar a identidade das notificações do WavsResolver:', error);
  }
  wavsSession = session.fromPartition('persist:wavs-personal');
  downloadDirectory = app.getPath('downloads');
  sampleDownloadDirectory = downloadDirectory;
  settingsPath = path.join(app.getPath('userData'), 'settings.json');
  appUpdateNoticePath = path.join(app.getPath('userData'), 'pending-update-notice.json');
  try {
    const savedSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    appSettings = savedSettings && typeof savedSettings === 'object' && !Array.isArray(savedSettings) ? savedSettings : {};
    appSettings.favoritePacks = Array.isArray(appSettings.favoritePacks)
      ? appSettings.favoritePacks.map(normalizeFavoritePack).filter(Boolean)
      : [];
    const savedDirectory = appSettings.sampleDownloadDirectory;
    if (typeof savedDirectory === 'string' && path.isAbsolute(savedDirectory) && fs.existsSync(savedDirectory) && fs.statSync(savedDirectory).isDirectory()) {
      sampleDownloadDirectory = savedDirectory;
    }
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Não foi possível carregar a pasta de samples salva:', error);
  }
  fs.mkdirSync(downloadDirectory, { recursive: true });
  wavsSession.on('will-download', (event, item) => {
    const itemUrl = item.getURLChain().find((url) => requestedDownloads.has(url));
    const request = requestedDownloads.get(itemUrl);
    if (!request || activeDownloads.has(itemUrl)) {
      event.preventDefault();
      return;
    }
    clearTimeout(request.timeout);
    activeDownloads.set(itemUrl, item);
    const destination = uniqueDownloadPath(request.filename, request.directory);
    item.setSavePath(destination);
    item.on('updated', (_event, state) => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('download-progress', { downloadId: itemUrl, filename: path.basename(destination), received: item.getReceivedBytes(), total: item.getTotalBytes(), state });
    });
    item.once('done', (_event, state) => {
      reservedPaths.delete(pathReservationKey(destination));
      activeDownloads.delete(itemUrl);
      clearDownloadRequest(itemUrl, request);
      const metadata = state === 'completed' ? rememberDownloadedSample(itemUrl, destination, request.title, Date.now()) : null;
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('download-finished', { downloadId: itemUrl, filename: path.basename(destination), state, path: destination, metadata });
    });
    if (request?.cancelled) item.cancel();
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'WavsResolver', submenu: [
      { label: 'Início', click: () => mainWindow?.loadFile(path.join(__dirname, 'index.html')) },
      { label: 'Explorar packs novos', click: () => shell.openExternal('https://wavs.com/explore') },
      { label: 'Abrir pasta de downloads', click: () => shell.openPath(sampleDownloadDirectory) },
      { type: 'separator' }, { role: 'quit', label: 'Sair' }
    ] },
    { label: 'Navegação', submenu: [ { role: 'reload', label: 'Recarregar app' }, { type: 'separator' }, { role: 'toggleDevTools', label: 'Ferramentas do desenvolvedor' } ] }
  ]));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

