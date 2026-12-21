const status = document.querySelector('#status');
const downloadStatus = document.querySelector('#download-status');
const downloadMessage = document.querySelector('#download-message');
const downloadProgressBar = document.querySelector('#download-progress-bar');
const cancelDownloadButton = document.querySelector('#cancel-download');
const dismissDownloadStatusButton = document.querySelector('#dismiss-download-status');
const downloadArtwork = document.querySelector('#download-artwork');
const downloadUpdateIcon = document.querySelector('#download-update-icon');
const panel = document.querySelector('#pack-panel');
const appShell = document.querySelector('.shell');
const appVersionLabel = document.querySelector('#app-version');
const appUpdateOverlay = document.querySelector('#app-update-overlay');
const appUpdateTitle = document.querySelector('#app-update-title');
const appUpdateVersion = document.querySelector('#app-update-version');
const appUpdateNotes = document.querySelector('#app-update-notes-text');
const appUpdateNotesHeading = document.querySelector('#app-update-notes-heading');
const appUpdateKicker = document.querySelector('#app-update-kicker');
const appUpdateMessage = document.querySelector('#app-update-message');
const appUpdateProgress = document.querySelector('#app-update-progress');
const appUpdateProgressWrap = document.querySelector('#app-update-progress-wrap');
const appUpdateProgressText = document.querySelector('#app-update-progress-text');
const appLayout = document.querySelector('.app-layout');
const sampleSearchResults = document.querySelector('#sample-search-results');
const sampleSearchList = document.querySelector('#sample-search-list');
let appUpdatePreviousFocus = null;
const appUpdateCard = appUpdateOverlay.querySelector('.app-update-card');
const appUpdateNotesPanel = appUpdateOverlay.querySelector('.app-update-notes');
const appUpdateNowButton = document.querySelector('#app-update-now');
const sampleDestinationPath = document.querySelector('#sample-destination-path');
const chooseSampleDestinationButton = document.querySelector('#choose-sample-destination');
const catalogList = document.querySelector('#catalog-list');
const catalogStatus = document.querySelector('#catalog-status');
const catalogMoreButton = document.querySelector('#catalog-more');
const refreshCatalogButton = document.querySelector('#refresh-catalog');
const catalogSearchInput = document.querySelector('#catalog-search');
const creatorSearchSuggestions = document.querySelector('#creator-search-suggestions');
const catalogGenreSelect = document.querySelector('#catalog-genre');
const catalogSortSelect = document.querySelector('#catalog-sort');
const catalogEmpty = document.querySelector('#catalog-empty');
const activeFilterList = document.querySelector('#active-filter-list');
const clearCatalogFiltersButton = document.querySelector('#clear-catalog-filters');
const recentShelf = document.querySelector('#recent-shelf');
const recentList = document.querySelector('#recent-list');
const recentGenres = document.querySelector('#recent-genres');
const recentPreviousButton = document.querySelector('#recent-previous');
const recentNextButton = document.querySelector('#recent-next');
let homeRevealObserver = null;
const favoritesCount = document.querySelector('#favorites-count');
const exploreNavigationButton = document.querySelector('#nav-explore');
const favoritesNavigationButton = document.querySelector('#nav-favorites');
const homeNavigationButton = document.querySelector('#nav-home');
const themeToggleButton = document.querySelector('#theme-toggle');
const sidebarFold = document.querySelector('.sidebar-fold');
const sidebarKey = 'wavsresolver.sidebarCollapsed';
const sidebarNavigation = document.querySelector('.sidebar-navigation');
const sidebarMarker = document.createElement('span');
sidebarMarker.className = 'sidebar-motion-marker';
sidebarMarker.setAttribute('aria-hidden', 'true');
sidebarNavigation.prepend(sidebarMarker);
for (const button of sidebarNavigation.querySelectorAll('.sidebar-link')) {
  const text = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
  if (!text) continue;
  const label = document.createElement('span');
  label.className = 'sidebar-motion-label';
  label.textContent = text.textContent.trim();
  text.replaceWith(label);
}
function positionSidebarMarker() {
  const active = sidebarNavigation.querySelector('.sidebar-link.is-active');
  if (active) sidebarMarker.style.transform = 'translateY(' + (active.offsetTop + (active.offsetHeight - 17) / 2) + 'px)';
}
new ResizeObserver(positionSidebarMarker).observe(sidebarNavigation);

function setSidebarCollapsed(collapsed) {
  document.body.classList.toggle('sidebar-collapsed', collapsed);
  sidebarFold.setAttribute('aria-expanded', String(!collapsed));
  sidebarFold.title = collapsed ? 'Expandir menu' : 'Recolher menu';
  sidebarFold.setAttribute('aria-label', sidebarFold.title);
  positionSidebarMarker();
}

let startCollapsed = false;
try { startCollapsed = localStorage.getItem(sidebarKey) === 'true'; } catch {}
setSidebarCollapsed(startCollapsed);
sidebarFold.addEventListener('click', () => {
  const collapsed = !document.body.classList.contains('sidebar-collapsed');
  setSidebarCollapsed(collapsed);
  try { localStorage.setItem(sidebarKey, String(collapsed)); } catch {}
});
const catalogTitle = document.querySelector('#catalog-title');
const catalogEyebrow = document.querySelector('#catalog-eyebrow');
const catalogDescription = document.querySelector('#catalog-description');
const homeLink = document.querySelector('#home-link');
const backButton = document.querySelector('#back-button');
const creatorProfilePanel = document.querySelector('#creator-profile');
const bottomPlayer = document.querySelector('#bottom-player');
const bottomPlayerAudio = document.querySelector('#bottom-player-audio');
const bottomPlayerCover = document.querySelector('#bottom-player-cover');
const bottomPlayerCoverFallback = document.querySelector('#bottom-player-cover-fallback');
const reduceInterfaceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let playerCoverMotion;
function animatePlayerCover(cover) {
  playerCoverMotion?.cancel();
  if (reduceInterfaceMotion.matches) return;
  const art = cover ? bottomPlayerCover : bottomPlayerCoverFallback;
  playerCoverMotion = art.animate([
    { opacity: .2, transform: 'translateY(5px) scale(.94)' },
    { opacity: 1, transform: 'none' }
  ], { duration: 260, easing: 'ease-out' });
}
const bottomPlayerTitle = document.querySelector('#bottom-player-title');
const bottomPlayerSubtitle = document.querySelector('#bottom-player-subtitle');
const bottomPlayerDownload = document.querySelector('#bottom-player-download');
const bottomPlayerToggle = document.querySelector('#bottom-player-toggle');
const bottomPlayerPrevious = document.querySelector('#bottom-player-previous');
const bottomPlayerNext = document.querySelector('#bottom-player-next');
const bottomPlayerRepeat = document.querySelector('#bottom-player-repeat');
const bottomPlayerWaveform = document.querySelector('#bottom-player-waveform');
const bottomPlayerTime = document.querySelector('#bottom-player-time');
const bottomPlayerVolume = document.querySelector('#bottom-player-volume');
let sampleSearchInput;
let sampleFilterStatus;
let currentPack = null;
let packRequestVersion = 0;
let catalogPacks = [];
let filteredCatalogPacks = [];
let favoritePacks = [];
let catalogView = 'explore';
let sidebarSection = 'home';
let appUpdateState = 'checking';
let catalogStarted = false;
const homeShelfSize = 10;
const activeDownloadJobs = new Map();
const downloadPresentations = new Map();
const cancellingDownloadIds = new Set();
const packDownloadWaiters = new Map();
const completedPackDownloadEvents = new Map();
let activePackDownload = null;
let activeDownloadId = '';
let discoveryPacks = [];
let catalogRequestVersion = 0;
let globalSearchPacks = [];
let globalSearchSamples = [];
let globalSearchMode = false;
let globalSearchLoading = false;
let globalSearchError = '';
let globalSearchWarning = '';
let globalSearchPage = 0;
let globalSearchLastPage = 0;
let globalSearchTotal = 0;
let globalSearchCreators = [];
let globalSearchCreatorsLoaded = false;
let globalSearchRequestVersion = 0;
let globalSearchDebounce;
let creatorSuggestionsDismissed = false;
let genreFilterLoading = false;
let genreFilterError = '';
let genreFilterId = '';
let genreFilterName = '';
let genreFilterPage = 0;
let genreFilterLastPage = 0;
let genreFilterTotal = 0;
let creatorProfileRequestVersion = 0;
let creatorProfile = null;
let creatorProfileLoading = false;
let creatorProfilePageLoading = false;
let creatorProfileError = '';
let creatorProfilePageError = '';
let creatorProfilePage = 1;
let creatorProfileLastPage = 1;
let visiblePackCount = 12;
let catalogPage = 1;
let catalogLastPage = 1;
let catalogTotal = 0;
let catalogPageLoading = false;
let catalogPageError = false;
let currentSamplePage = 0;
let filteredSamples = [];
let catalogRefreshInFlight = false;
let catalogRenderPending = false;
let lastCatalogRefreshAt = 0;
const catalogRefreshInterval = 60_000;
const startupPackSnapshotKey = 'wavsresolver.startup-pack-snapshot.v1';
let startupPackCheckHandled = false;
const samplePageSize = 15;
let notificationAudioContext;
const packReleaseDateCache = new WeakMap();
let activeSampleIndex = -1;
let activePlayerRow = null;
let playerAnimationFrame = 0;
let hoveredPackCard;
const packPreviewCache = new Map();
let packHoverRequestId = 0;
let packHoverCard = null;
let activePackPreviewCard = null;
let activePackPreviewId = null;
let playerVolumeSaveTimer;
let themeChangedBeforePreferencesLoaded = false;
let volumeChangedBeforePreferencesLoaded = false;
let downloadStatusDismissTimer;
let bottomPlayerHideTimer;

function setStatus(message, success = false) { status.textContent = message || ''; status.classList.toggle('success', success); }
function applyTheme(theme) {
  const isLight = theme === 'light';
  document.body.dataset.theme = isLight ? 'light' : 'dark';
  for (const canvas of document.querySelectorAll('.sample-waveform, .bottom-player-waveform, .download-waveform')) {
    canvas.realWaveform?.setColors(waveformColors());
  }
  themeToggleButton.title = 'Mudar para tema ' + (isLight ? 'escuro' : 'claro');
  themeToggleButton.setAttribute('aria-pressed', String(isLight));
}
function syncCustomSelect(select) {
  const control = select?.customSelectControl;
  if (!control) return;
  const selected = [...select.options].find((option) => option.value === select.value) || select.options[0];
  control.trigger.textContent = selected?.textContent || '';
  control.options.forEach((button) => {
    const isSelected = button.dataset.value === select.value;
    button.setAttribute('aria-selected', String(isSelected));
    button.classList.toggle('is-selected', isSelected);
  });
}
function closeCustomSelect(control, returnFocus = false) {
  if (!control?.wrapper.classList.contains('is-open')) return;
  control.wrapper.classList.remove('is-open');
  control.trigger.setAttribute('aria-expanded', 'false');
  control.menu.classList.add('hidden');
  if (returnFocus) control.trigger.focus();
}
function openCustomSelect(control) {
  document.querySelectorAll('.custom-select-control.is-open').forEach((wrapper) => {
    if (wrapper !== control.wrapper) closeCustomSelect(wrapper.customSelectControl);
  });
  control.wrapper.classList.add('is-open');
  control.trigger.setAttribute('aria-expanded', 'true');
  control.menu.classList.remove('hidden');
  syncCustomSelect(control.select);
}
function enhanceSelect(select) {
  if (!select || select.classList.contains('hidden') || select.customSelectControl) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'custom-select-control';
  const trigger = document.createElement('button');
  trigger.className = 'custom-select-trigger';
  trigger.type = 'button';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', select.getAttribute('aria-label') || 'Escolher opção');
  const menu = document.createElement('div');
  menu.className = 'custom-select-menu hidden';
  menu.id = `${select.id}-options`;
  menu.setAttribute('role', 'listbox');
  trigger.setAttribute('aria-controls', menu.id);
  const control = { select, wrapper, trigger, menu, options: [] };
  wrapper.customSelectControl = control;
  select.customSelectControl = control;
  [...select.options].forEach((option, index) => {
    const button = document.createElement('button');
    button.className = 'custom-select-option';
    button.type = 'button';
    button.id = `${menu.id}-${index}`;
    button.dataset.value = option.value;
    button.textContent = option.textContent;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', 'false');
    button.addEventListener('click', () => {
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      syncCustomSelect(select);
      closeCustomSelect(control, true);
    });
    control.options.push(button);
    menu.append(button);
  });
  trigger.addEventListener('click', () => {
    if (wrapper.classList.contains('is-open')) closeCustomSelect(control);
    else openCustomSelect(control);
  });
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && wrapper.classList.contains('is-open')) {
      event.preventDefault();
      closeCustomSelect(control, true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openCustomSelect(control);
      const selectedIndex = control.options.findIndex((button) => button.dataset.value === select.value);
      control.options[Math.max(0, selectedIndex)]?.focus();
    }
  });
  menu.addEventListener('keydown', (event) => {
    const currentIndex = control.options.indexOf(document.activeElement);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowDown') nextIndex = Math.min(control.options.length - 1, currentIndex + 1);
    else if (event.key === 'ArrowUp') nextIndex = Math.max(0, currentIndex - 1);
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = control.options.length - 1;
    else if (event.key === 'Escape') { event.preventDefault(); closeCustomSelect(control, true); return; }
    else return;
    event.preventDefault();
    control.options[nextIndex]?.focus();
  });
  wrapper.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      if (!wrapper.contains(document.activeElement)) closeCustomSelect(control);
    });
  });
  select.parentNode.insertBefore(wrapper, select);
  wrapper.append(trigger, menu, select);
  select.classList.add('custom-select-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  select.addEventListener('change', () => syncCustomSelect(select));
  syncCustomSelect(select);
}
function initializeCustomSelects() {
  enhanceSelect(catalogSortSelect);
  document.addEventListener('pointerdown', (event) => {
    document.querySelectorAll('.custom-select-control.is-open').forEach((wrapper) => {
      if (!wrapper.contains(event.target)) closeCustomSelect(wrapper.customSelectControl);
    });
  });
}
const downloadMode = document.getElementById('download-mode');
const examples = {
  flat: 'Samples e packs juntos na pasta principal.',
  producer: 'Exemplo: Oliver Zoega / sample.mp3 · Packs e avulsas juntos.',
  pack: 'Exemplo: Noches / sample.mp3',
  'producer-pack': 'Exemplo: timmy holiday / Noches / sample.mp3',
  genre: 'Exemplo: Hip-Hop / sample.mp3'
};
function showDownloadMode(mode) {
  downloadMode.value = Object.hasOwn(examples, mode) ? mode : 'flat';
  syncCustomSelect(downloadMode);
  document.getElementById('download-example').textContent = examples[downloadMode.value] + ' Só para novos downloads.';
}
let modeChanged = false;
downloadMode.addEventListener('change', () => {
  modeChanged = true;
  showDownloadMode(downloadMode.value);
  void saveAppPreference('downloadMode', downloadMode.value);
});
enhanceSelect(downloadMode);
showDownloadMode('flat');
initializeCustomSelects();

function downloadDetails(pack, sample = {}, mode = downloadMode.value) {
  const genre = pack.genres?.[0] || sample.genres?.[0];
  return {
    mode, pack: pack.title,
    producer: pack.user?.display || pack.user?.username || sample.user_display || sample.user_username,
    genre: typeof genre === 'string' ? genre : genre?.genre?.title || genre?.title
  };
}
async function saveAppPreference(key, value) {
  try {
    const result = await window.wavsResolver.saveAppPreference(key, value);
    if (!result.ok) setStatus(result.message || 'Não foi possível salvar esta preferência.');
  } catch (error) {
    setStatus(error.message || 'Não foi possível salvar esta preferência.');
  }
}
function updateBackButton() {
  const creatorViewVisible = Boolean(creatorProfile || creatorProfileLoading || creatorProfileError);
  backButton.disabled = !creatorViewVisible && !history.state?.wavsResolverPackView && !history.state?.wavsResolverCreatorView;
}
function loadingIndicatorMarkup(message, className = '') {
  return `<span class="loading-indicator ${className}" role="status"><span class="loading-track" aria-hidden="true"></span><span>${escapeHtml(message)}</span></span>`;
}
function dismissDownloadStatus() {
  if (downloadStatus.classList.contains('hidden') || downloadStatus.classList.contains('is-leaving')) return;
  clearTimeout(downloadStatusDismissTimer);
  downloadStatus.classList.add('is-leaving');
  downloadStatusDismissTimer = setTimeout(() => {
    downloadStatus.classList.add('hidden');
    downloadStatus.classList.remove('is-leaving');
    showPendingPackNotice();
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 740);
}
const noticeTitle = document.querySelector('#notice-title');
const noticeDetail = document.querySelector('#notice-detail');
const noticeMeta = document.querySelector('#notice-meta');
const noticeOpenFolder = document.querySelector('#notice-open-folder');
noticeOpenFolder.addEventListener('click', () => {
  if (noticeOpenFolder.dataset.url) void openSampleDirectory(noticeOpenFolder.dataset.url);
});
function setNoticeProgress(percent) {
  if (percent == null) downloadProgressBar.removeAttribute('value');
  else { downloadProgressBar.value = percent; downloadStatus.style.setProperty('--fraction', String(downloadProgressBar.value / 100)); }
}
function setDownloadStatus(message, success = false, presentation = null) {
  clearTimeout(downloadStatusDismissTimer);
  downloadStatus.classList.remove('is-leaving');
  const progress = !downloadProgressBar.classList.contains('hidden');
  const kind = presentation?.kind || (progress ? 'progress' : success ? 'done' : 'message');
  downloadStatus.dataset.kind = kind;
  const completedPackUrl = kind === 'done' ? presentation?.completedPackUrl : '';
  noticeOpenFolder.dataset.url = completedPackUrl || '';
  noticeOpenFolder.classList.toggle('hidden', !completedPackUrl);
  downloadStatus.classList.toggle('motion-pack-done', Boolean(completedPackUrl));
  const title = presentation?.heading || (kind === 'done' ? 'Download concluído' : kind === 'progress' ? 'Baixando arquivo' : message);
  const detail = presentation?.detail || (title !== message ? message : '');
  if (noticeTitle.textContent !== title) noticeTitle.textContent = title || '';
  if (noticeDetail.textContent !== detail) noticeDetail.textContent = detail || '';
  downloadMessage.title = message || '';
  noticeMeta.textContent = progress ? (downloadProgressBar.hasAttribute('value') ? downloadProgressBar.value + '%' : '') : (success ? 'agora' : '');
  const isUpdate = presentation?.kind === 'update';
  downloadArtwork.classList.toggle('hidden', !presentation?.cover || isUpdate);
  downloadUpdateIcon.classList.toggle('hidden', !isUpdate);
  if (isUpdate) {
    const progress = Number.isFinite(Number(presentation.progress)) ? Math.max(0, Math.min(100, Number(presentation.progress))) : 0;
    downloadUpdateIcon.style.setProperty('--update-fill', `${progress}%`);
  }
  if (presentation?.cover && downloadArtwork.getAttribute('src') !== presentation.cover) downloadArtwork.src = presentation.cover;
  downloadStatus.classList.toggle('has-artwork', Boolean(presentation?.cover));
  downloadStatus.classList.toggle('is-update', isUpdate);
  downloadStatus.classList.toggle('hidden', !message);
  downloadStatus.classList.toggle('success', success);
  downloadStatus.setAttribute('aria-busy', String(activeDownloadJobs.size > 0));
  if (message && activeDownloadJobs.size === 0 && !activePackDownload) {
    downloadStatusDismissTimer = setTimeout(dismissDownloadStatus, completedPackUrl ? 7200 : 3600);
  }
}
function updateDownloadStatus(data) {
  if (data.downloadId) {
    activeDownloadJobs.set(data.downloadId, data);
    activeDownloadId = data.downloadId;
  }
  const filePercent = data.total ? Math.min(1, Math.max(0, data.received / data.total)) : null;
  const isPackBatchDownload = Boolean(activePackDownload?.currentSampleUrl === data.downloadId);
  const percent = isPackBatchDownload
    ? Math.min(99, Math.round(((activePackDownload.finishedCount + (filePercent ?? 0)) / activePackDownload.total) * 100))
    : filePercent === null ? null : Math.round(filePercent * 100);
  downloadProgressBar.classList.remove('hidden');
  setNoticeProgress(percent);
  cancelDownloadButton.classList.toggle('hidden', !activeDownloadId);
  cancelDownloadButton.disabled = cancellingDownloadIds.has(activeDownloadId);
  const presentation = downloadPresentations.get(data.downloadId);
  const name = presentation?.title || String(data.filename || 'Download').replace(/\.mp3$/i, '');
  setDownloadStatus(name, false, presentation);
}
function prepareNotificationSound() {
  if (!window.AudioContext || notificationAudioContext) return;
  notificationAudioContext = new AudioContext();
  notificationAudioContext.resume().catch((error) => console.warn('Não foi possível preparar o som de conclusão:', error));
}
function playNotificationBubble() {
  if (!notificationAudioContext) return;
  notificationAudioContext.resume().then(() => {
    const now = notificationAudioContext.currentTime;
    const master = notificationAudioContext.createGain();
    master.gain.value = 0.18;
    master.connect(notificationAudioContext.destination);
    for (const [offset, startFrequency, endFrequency, duration, level] of [
      [0, 980, 610, 0.16, 0.42],
      [0.09, 720, 1040, 0.2, 0.24]
    ]) {
      const oscillator = notificationAudioContext.createOscillator();
      const envelope = notificationAudioContext.createGain();
      const start = now + offset;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(startFrequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(level, start + 0.018);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration);
    }
    master.gain.setValueAtTime(0.18, now + 0.3);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
  }).catch((error) => console.warn('Não foi possível tocar o som de conclusão:', error));
}
window.addEventListener('pointerdown', prepareNotificationSound, { once: true });
window.addEventListener('keydown', prepareNotificationSound, { once: true });
document.addEventListener('error', (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image === bottomPlayerCover) {
    image.classList.add('hidden');
    bottomPlayerCoverFallback.classList.remove('hidden');
  } else if (image.classList.contains('catalog-cover')) {
    if (image.hasAttribute('srcset') && image.currentSrc !== image.src) {
      image.removeAttribute('srcset');
      return;
    }
    image.closest('.catalog-media')?.classList.add('cover-unavailable');
    image.remove();
  } else if (image.classList.contains('featured-cover')) {
    image.replaceWith(Object.assign(document.createElement('div'), { className: 'featured-art-fallback', textContent: 'W' }));
  } else if (image.classList.contains('pack-cover')) {
    image.replaceWith(Object.assign(document.createElement('div'), { className: 'pack-cover pack-cover-empty', textContent: 'W' }));
  } else if (image.classList.contains('sample-cover')) {
    image.replaceWith(Object.assign(document.createElement('span'), { className: 'sample-cover sample-cover-fallback', textContent: 'W' }));
  } else if (image.classList.contains('creator-profile-photo')) {
    image.replaceWith(Object.assign(document.createElement('div'), { className: 'creator-profile-photo creator-avatar-fallback', textContent: 'W' }));
  } else if (image.classList.contains('catalog-creator-avatar')) {
    image.replaceWith(Object.assign(document.createElement('span'), { className: 'catalog-creator-avatar catalog-creator-avatar-fallback', textContent: 'W' }));
  }
}, true);
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function formatDisplayVersion(version) {
  return String(version || '').replace(/^v/, '').replace(/^(\d+\.\d+)\.0$/, '$1');
}

function formatReleaseNotes(markdown) {
  let source = String(markdown || '').replace(/\uFFFD/g, '').replace(/\r/g, '');
  // Some release providers flatten newlines or return escaped HTML. Normalize
  // those forms before parsing so tags never appear literally in the update card.
  source = source
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<h[1-6]\b[^>]*>/gi, '\n## ')
    .replace(/<\/(?:li|p|h[1-6]|div|section)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/(#{1,3}\s+[^\n]+?)(?=-\s+)/g, '$1\n')
    .replace(/([.!?])\s*-\s+/g, '$1\n- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const lines = source.split('\n');
  const output = [];
  let paragraph = [];
  let bullets = [];
  const inline = (value) => escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const flushParagraph = () => {
    if (paragraph.length) output.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushBullets = () => {
    if (bullets.length) output.push(`<ul>${bullets.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
    bullets = [];
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (!line) { flushParagraph(); flushBullets(); }
    else if (heading) { flushParagraph(); flushBullets(); output.push(`<h4>${inline(heading[1])}</h4>`); }
    else if (bullet) { flushParagraph(); bullets.push(bullet[1]); }
    else { flushBullets(); paragraph.push(line); }
  }
  flushParagraph();
  flushBullets();
  return output.join('') || '<ul><li>Correção de bugs visuais e de navegação.</li><li>Upgrade no visual e na fluidez do app.</li></ul>';
}
function coverUrl(pack) { const raw = pack.thumb || pack.demo?.pack_thumb || ''; if (raw.startsWith('https://')) return raw; if (raw.startsWith('images/')) return `https://cdn.wavs.com/${raw}`; return ''; }
function sampleDetails(sample) {
  const genres = (Array.isArray(sample.genres) ? sample.genres : [])
    .map((item) => typeof item === 'string' ? item : item?.genre?.title || item?.title)
    .filter(Boolean);
  return [
    sample.tempo ? { label: 'BPM', value: `${sample.tempo}` } : null,
    sample.key_value ? { label: 'Tom', value: `${sample.key_value}${sample.key_is_minor ? ' menor' : ' maior'}` } : null,
    ...[...new Set(genres)].map((value) => ({ label: 'Estilo', value }))
  ].filter(Boolean);
}
function plainDescription(value) {
  return String(value || 'Pack publicado no WAVS.')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[\r\n\t\s]+/g, ' ')
    .trim();
}

function catalogCoverUrl(pack) {
  const raw = pack.thumb || pack.demo?.pack_thumb || '';
  if (raw.startsWith('https://')) return raw;
  if (raw.startsWith('images/')) return `https://cdn.wavs.com/${raw}`;
  return '';
}

function getCatalogGenres(packs) {
  return [...new Set(packs.flatMap((pack) => (pack.genres || [])
    .map((genre) => typeof genre === 'string' ? genre : genre?.title)
    .filter(Boolean)))].sort((a, b) => a.localeCompare(b));
}

function getPackReleaseDate(pack) {
  if (packReleaseDateCache.has(pack)) return packReleaseDateCache.get(pack);
  const releasedAt = String(pack.released_at || '').trim();
  const relativeRelease = releasedAt.match(/^(?:(\d+|a|an)\s+)?(minute|hour|day|week|month|year)s?\s+ago$/i);
  let date = null;
  if (/^(just now|moments ago)$/i.test(releasedAt)) {
    date = new Date();
  } else if (relativeRelease) {
    const amount = Number(relativeRelease[1]) || 1;
    const unitDurations = {
      minute: 60_000,
      hour: 60 * 60_000,
      day: 24 * 60 * 60_000,
      week: 7 * 24 * 60 * 60_000,
      month: 30 * 24 * 60 * 60_000,
      year: 365 * 24 * 60 * 60_000
    };
    date = new Date(Date.now() - amount * unitDurations[relativeRelease[2].toLocaleLowerCase()]);
  } else if (releasedAt) {
    const parsedRelease = new Date(releasedAt);
    if (!Number.isNaN(parsedRelease.getTime())) date = parsedRelease;
  }
  if (!date && pack.uploaded_at) {
    const uploaded = new Date(pack.uploaded_at);
    if (!Number.isNaN(uploaded.getTime())) date = uploaded;
  }
  packReleaseDateCache.set(pack, date);
  return date;
}

function formatPackDate(pack) {
  const date = getPackReleaseDate(pack);
  return date ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date) : '';
}

function formatRelativeReleaseTime(pack) {
  const date = getPackReleaseDate(pack);
  if (!date) return '';
  const difference = date.getTime() - Date.now();
  const absoluteDifference = Math.abs(difference);
  if (absoluteDifference < 60_000) return 'agora mesmo';
  const units = [
    ['year', 365 * 24 * 60 * 60 * 1000],
    ['month', 30 * 24 * 60 * 60 * 1000],
    ['week', 7 * 24 * 60 * 60 * 1000],
    ['day', 24 * 60 * 60 * 1000],
    ['hour', 60 * 60 * 1000],
    ['minute', 60_000]
  ];
  const [unit, duration] = units.find(([, unitDuration]) => absoluteDifference >= unitDuration) || units[units.length - 1];
  return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'always' }).format(
    Math.round(difference / duration),
    unit
  );
}

let catalogGenres = [];

function updateCatalogGenreOptions() {
  const selectedGenre = catalogGenreSelect.value;
  const genres = [...new Set([...catalogGenres.map((genre) => genre.title), ...getCatalogGenres([...catalogPacks, ...discoveryPacks, ...favoritePacks, ...globalSearchPacks])])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  catalogGenreSelect.replaceChildren(new Option('Todos os gêneros', ''));
  const genreIds = new Map(catalogGenres.map((genre) => [genre.title, String(genre.id)]));
  for (const pack of [...catalogPacks, ...discoveryPacks, ...favoritePacks, ...globalSearchPacks]) {
    for (const genre of pack.genres || []) {
      if (genre && typeof genre === 'object' && genre.id !== undefined) {
        genreIds.set(String(genre.title || ''), String(genre.id));
      }
    }
  }
  for (const genre of genres) {
    const option = new Option(genre, genre);
    if (genreIds.has(genre)) option.dataset.genreId = genreIds.get(genre);
    catalogGenreSelect.add(option);
  }
  if (genres.includes(selectedGenre)) catalogGenreSelect.value = selectedGenre;
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function creatorAvatarUrl(creator) {
  const raw = String(creator?.thumb || '');
  const externalUrl = safeExternalUrl(raw);
  if (externalUrl) return externalUrl;
  return raw.startsWith('images/') ? `https://cdn.wavs.com/${raw}` : '';
}

function catalogCoverSources(cover, compact) {
  if (!/^https:\/\/cdn\.shortpixel\.ai\/client\/[^/]*\bw_400\/https:\/\/cdn\.wavs\.com\/images\//i.test(cover)) return '';
  const variants = [160, 256, 320, 400].map((size) => `${cover.replace('w_400/', `w_${size}/`)} ${size}w`);
  const sizes = compact ? '175px' : '(max-width: 760px) 46vw, 265px';
  return ` srcset="${escapeHtml(variants.join(', '))}" sizes="${sizes}"`;
}

function packCardMarkup(pack, { recent = false, compact = recent } = {}) {
  const cover = catalogCoverUrl(pack);
  const genres = (pack.genres || []).map((genre) => typeof genre === 'string' ? genre : genre?.title).filter(Boolean);
  const creator = pack.user?.display || pack.user?.username || 'Criador WAVS';
  const releaseDate = getPackReleaseDate(pack);
  const isNew = releaseDate && Date.now() >= releaseDate.getTime() && Date.now() - releaseDate.getTime() <= 7 * 24 * 60 * 60 * 1000;
  const age = formatRelativeReleaseTime(pack);
  const coverMarkup = cover
    ? `<img class="catalog-cover" src="${escapeHtml(cover)}" alt="" width="400" height="400" loading="lazy" decoding="async"${catalogCoverSources(cover, compact)}>`
    : '<div class="catalog-cover catalog-cover-empty"><span>W</span></div>';
  const creatorId = pack.user?.id ?? '';
  const creatorUsername = pack.user?.username ?? '';
  const creatorAvatar = creatorAvatarUrl(pack.user);
  const creatorAvatarMarkup = creatorAvatar
    ? `<img class="catalog-creator-avatar" src="${escapeHtml(creatorAvatar)}" alt="" width="28" height="28" loading="lazy" decoding="async">`
    : '<span class="catalog-creator-avatar catalog-creator-avatar-fallback" aria-hidden="true">W</span>';
  const saved = favoritePacks.some((favorite) => String(favorite.id) === String(pack.id));
  const sampleCount = pack.audio_count == null ? 'Pack WAVS' : `${Number(pack.audio_count || 0)} samples`;
  const ageMarkup = age ? `<span class="catalog-age${isNew && !recent ? ' is-new' : ''}">◷ ${escapeHtml(age)}</span>` : '';
  return `<article class="catalog-card" data-pack-id="${escapeHtml(pack.id)}"><div class="catalog-media-shell"><button class="catalog-open catalog-cover-button" type="button" title="Abrir detalhes do pack" data-pack-id="${escapeHtml(pack.id)}" aria-label="Abrir detalhes do pack ${escapeHtml(pack.title)}"><span class="catalog-media">${coverMarkup}<span class="catalog-card-overlay">${pack.is_free ? '<span class="catalog-badge">GRÁTIS</span>' : ''}<span class="catalog-arrow" aria-hidden="true">↗</span></span></span></button><button class="catalog-preview-button" type="button" data-pack-id="${escapeHtml(pack.id)}" aria-label="Ouvir prévia de ${escapeHtml(pack.title)}" aria-pressed="false"><svg class="preview-icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg><svg class="preview-icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg></button><button class="favorite-pack-button${saved ? ' is-saved' : ''}" type="button" data-pack-id="${escapeHtml(pack.id)}" aria-label="${saved ? 'Remover dos packs salvos' : 'Salvar pack'}" aria-pressed="${saved}" title="${saved ? 'Remover dos packs salvos' : 'Salvar pack'}">${saved ? '♥' : '♡'}</button></div><button class="catalog-open catalog-card-body" type="button" data-pack-id="${escapeHtml(pack.id)}" aria-label="Abrir pack ${escapeHtml(pack.title)}"><span class="catalog-pack-title">${escapeHtml(pack.title)}</span><span class="catalog-meta">${genres.slice(0, 2).map((genre) => `<span>${escapeHtml(genre)}</span>`).join('')}</span>${recent ? '' : ageMarkup}</button><div class="catalog-card-footer"><div class="catalog-card-author"><button class="catalog-creator-link${isNew && !recent ? ' is-new' : ''}" type="button" data-creator-id="${escapeHtml(creatorId)}" data-creator-username="${escapeHtml(creatorUsername)}" data-creator-display="${escapeHtml(creator)}" aria-label="Abrir perfil de ${escapeHtml(creator)}" title="${escapeHtml(creator)}">${creatorAvatarMarkup}<span>${escapeHtml(creator)}</span></button>${isNew && !recent ? '<span class="new-pack-badge">NEW</span>' : ''}</div>${recent ? `<div class="recent-card-meta">${ageMarkup}<span>${sampleCount}</span></div>` : `<span>${sampleCount}</span>`}</div></article>`;
}

function syncPackButton(card, playing) {
  if (!card) return;
  card.classList.toggle('is-previewing', playing);
  const button = card.querySelector('.catalog-preview-button');
  if (!button) return;
  const title = card.querySelector('.catalog-pack-title, h3')?.textContent || 'pack';
  button.setAttribute('aria-pressed', String(playing));
  button.setAttribute('aria-label', (playing ? 'Pausar' : 'Ouvir') + ' prévia de ' + title);
}

function stopPackHoverPreview(card = null) {
  if (card && packHoverCard !== card && activePackPreviewCard !== card) return;
  const stopPlayer = Boolean(activePackPreviewCard && (!card || activePackPreviewCard === card));
  packHoverRequestId += 1;
  for (const previewCard of new Set([packHoverCard, activePackPreviewCard].filter(Boolean))) {
    previewCard.querySelector('.catalog-preview-button')?.removeAttribute('aria-busy');
    syncPackButton(previewCard, false);
  }
  packHoverCard = null;
  activePackPreviewCard = null;
  if (stopPlayer) stopBottomPlayer();
}

function getPackPreview(packId) {
  if (!packPreviewCache.has(packId)) {
    const request = window.wavsResolver.loadPackPreview(packId).then((result) => {
      if (!result.ok) throw new Error(result.message || 'Não foi possível carregar a prévia deste pack.');
      return result.url;
    }).catch((error) => {
      packPreviewCache.delete(packId);
      throw error;
    });
    packPreviewCache.set(packId, request);
  }
  return packPreviewCache.get(packId);
}

async function playPackHoverPreview(card) {
  if (!card.isConnected || document.visibilityState !== 'visible') return;
  const packId = String(card.dataset.packId);
  if (activePackPreviewId === packId && activePackPreviewCard === card) {
    if (bottomPlayerAudio.paused) bottomPlayerAudio.play().catch((error) => setDownloadStatus(error.message || 'Não foi possível reproduzir esta prévia.'));
    else bottomPlayerAudio.pause();
    return;
  }
  stopPackHoverPreview();
  stopBottomPlayer();
  const requestId = ++packHoverRequestId;
  packHoverCard = card;
  const trigger = card.querySelector('.catalog-preview-button');
  trigger.removeAttribute('title');
  trigger.setAttribute('aria-busy', 'true');
  const pack = [catalogPacks, discoveryPacks, globalSearchPacks, favoritePacks, explorePacks]
    .flat()
    .find((item) => String(item.id) === packId)
    || { id: packId, title: card.querySelector('.catalog-pack-title')?.textContent || 'Pack WAVS' };
  const creator = pack.user?.display || pack.user?.username || 'Criador WAVS';
  try {
    const url = await getPackPreview(packId);
    if (requestId !== packHoverRequestId || packHoverCard !== card || !card.isConnected) return;
    activeSampleIndex = -1;
    activePackPreviewId = packId;
    activePackPreviewCard = card;
    bottomPlayerAudio.src = url;
    window.PreviewTools.setTrack(null, url);
    bottomPlayerAudio.load();
    bottomPlayerTitle.textContent = `${pack.title || 'Pack WAVS'} · Prévia`;
    bottomPlayerSubtitle.textContent = creator;
    const cover = catalogCoverUrl(pack);
    bottomPlayerCover.classList.toggle('hidden', !cover);
    bottomPlayerCoverFallback.classList.toggle('hidden', Boolean(cover));
    if (cover) bottomPlayerCover.src = cover;
    animatePlayerCover(cover);
    bottomPlayerDownload.classList.remove('hidden');
    for (const [key, value] of Object.entries({ url, title: pack.title || 'wavs-pack-preview', tempo: '', author: creator, organization: JSON.stringify(downloadDetails(pack)) })) {
      bottomPlayerDownload.dataset[key] = String(value);
    }
    showBottomPlayer();
    mountWaveform(bottomPlayerWaveform, url);
    updateBottomPlayer();
    await bottomPlayerAudio.play();
  } catch (error) {
    if (requestId !== packHoverRequestId || packHoverCard !== card) return;
    syncPackButton(card, false);
    packPreviewCache.delete(packId);
    activePackPreviewCard = null;
    activePackPreviewId = null;
    if (bottomPlayerAudio.src) stopBottomPlayer();
    if (error.name === 'NotAllowedError') return;
    console.error(`Não foi possível reproduzir a prévia do pack ${packId}:`, error);
    trigger.title = 'Tentar ouvir novamente';
    setDownloadStatus('Não foi possível tocar a prévia. Clique em play para tentar novamente.');
  } finally {
    if (requestId === packHoverRequestId || packHoverCard !== card) trigger.removeAttribute('aria-busy');
  }
}
function bindPackHoverPreview(card) {
  card.addEventListener('pointerenter', () => {
    hoveredPackCard?.classList.remove('is-hovered');
    hoveredPackCard = card;
    card.classList.add('is-hovered');
  });
  card.addEventListener('pointerleave', () => {
    card.classList.remove('is-hovered');
    if (hoveredPackCard === card) hoveredPackCard = null;
  });
  card.querySelector('.catalog-preview-button')?.addEventListener('click', (event) => {
    event.stopPropagation();
    void playPackHoverPreview(card);
  });
}
function bindPackOpenButtons(container) {
  if (container.matches('.catalog-card')) bindPackHoverPreview(container);
  else container.querySelectorAll('.catalog-card').forEach(bindPackHoverPreview);
  container.querySelectorAll('.catalog-open').forEach((button) => {
    button.addEventListener('click', () => {
      openPackById(button.dataset.packId, true);
    });
  });
  container.querySelectorAll('.catalog-creator-link').forEach((button) => {
    button.addEventListener('click', () => {
      stopPackHoverPreview();
      openCreatorProfile({
        id: button.dataset.creatorId,
        username: button.dataset.creatorUsername,
        display: button.dataset.creatorDisplay
      });
    });
  });
  container.querySelectorAll('.favorite-pack-button').forEach((button) => {
    button.addEventListener('click', () => toggleFavoritePack(button.dataset.packId));
  });
}

function sortRecentPacks(packs) {
  return [...packs].sort((left, right) => {
    const leftMinute = Math.floor((getPackReleaseDate(left)?.getTime() || 0) / 60_000);
    const rightMinute = Math.floor((getPackReleaseDate(right)?.getTime() || 0) / 60_000);
    return rightMinute - leftMinute || (Date.parse(right.uploaded_at) || 0) - (Date.parse(left.uploaded_at) || 0);
  });
}

function sortPacks(packs) {
  const sorted = [...packs];
  const direction = catalogSortSelect.value;
  sorted.sort((left, right) => {
    if (direction === 'title') return String(left.title || '').localeCompare(String(right.title || ''), 'pt-BR');
    if (direction === 'samples') return (Number(right.audio_count) || 0) - (Number(left.audio_count) || 0);
    const leftDate = getPackReleaseDate(left)?.getTime() ?? 0;
    const rightDate = getPackReleaseDate(right)?.getTime() ?? 0;
    return direction === 'oldest' ? leftDate - rightDate : rightDate - leftDate;
  });
  return sorted;
}

function renderActiveFilters() {
  const filters = [];
  const query = catalogSearchInput.value.trim();
  if (query) filters.push({ key: 'search', label: `Busca: ${query}` });
  if (catalogGenreSelect.value) filters.push({ key: 'genre', label: `Gênero: ${catalogGenreSelect.value}` });
  if (!globalSearchMode && catalogSortSelect.value !== 'newest') filters.push({ key: 'sort', label: `Ordem: ${catalogSortSelect.options[catalogSortSelect.selectedIndex].text}` });
  activeFilterList.replaceChildren(...filters.map(({ key, label }) => {
    const chip = document.createElement('button');
    chip.className = 'active-filter-chip';
    chip.type = 'button';
    chip.dataset.filter = key;
    chip.setAttribute('aria-label', `Remover filtro ${label}`);
    chip.textContent = `${label} ×`;
    chip.addEventListener('click', () => {
      if (key === 'search') {
        catalogSearchInput.value = '';
        catalogSearchInput.dispatchEvent(new Event('input'));
        return;
      }
      if (key === 'genre') {
        catalogRequestVersion += 1;
        catalogPageLoading = false;
        catalogPageError = false;
        catalogGenreSelect.value = '';
        discoveryPacks = [];
        genreFilterLoading = false;
        genreFilterId = '';
        genreFilterName = '';
        genreFilterPage = 0;
        genreFilterLastPage = 0;
        genreFilterTotal = 0;
      } else if (key === 'sort') {
        catalogSortSelect.value = 'newest';
      }
      renderCatalog();
    });
    return chip;
  }));
  clearCatalogFiltersButton.classList.toggle('hidden', filters.length === 0);
}

function renderCreatorSearchSuggestions() {
  const query = catalogSearchInput.value.trim();
  const shouldShow = !creatorSuggestionsDismissed && catalogView !== 'favorites' && query.length >= 2
    && (globalSearchLoading || globalSearchError || globalSearchCreatorsLoaded);
  creatorSearchSuggestions.classList.toggle('hidden', !shouldShow);
  catalogSearchInput.setAttribute('aria-expanded', String(shouldShow));
  if (!shouldShow) {
    creatorSearchSuggestions.replaceChildren();
    return;
  }
  if (globalSearchLoading && globalSearchCreators.length === 0) {
    creatorSearchSuggestions.innerHTML = '<p class="creator-search-hint" role="status">Buscando criadores…</p>';
    return;
  }
  if (globalSearchError) {
    creatorSearchSuggestions.innerHTML = `<p class="creator-search-hint">${escapeHtml(globalSearchError)}</p>`;
    return;
  }
  if (!globalSearchCreators.length) {
    const hint = globalSearchWarning.includes('busca de criadores falhou')
      ? 'Não foi possível carregar as sugestões de criadores agora.'
      : `Nenhum criador encontrado para “${escapeHtml(query)}”.`;
    creatorSearchSuggestions.innerHTML = `<p class="creator-search-hint">${hint}</p>`;
    return;
  }
  creatorSearchSuggestions.innerHTML = globalSearchCreators.map((creator) => {
    const photo = safeExternalUrl(creator.thumb);
    return `<button class="creator-suggestion" type="button" role="option" aria-selected="false" data-creator-id="${escapeHtml(creator.id)}" data-creator-username="${escapeHtml(creator.username)}" data-creator-display="${escapeHtml(creator.display)}">${photo ? `<img src="${escapeHtml(photo)}" alt="" loading="lazy">` : '<span class="creator-suggestion-avatar" aria-hidden="true">W</span>'}<span class="creator-suggestion-identity"><strong>${escapeHtml(creator.display || creator.username)}</strong><small>@${escapeHtml(creator.username)}</small></span><span class="creator-suggestion-action">Ver perfil →</span></button>`;
  }).join('');
  creatorSearchSuggestions.querySelectorAll('.creator-suggestion').forEach((button) => {
    button.addEventListener('click', () => {
      creatorSuggestionsDismissed = true;
      creatorSearchSuggestions.classList.add('hidden');
      catalogSearchInput.setAttribute('aria-expanded', 'false');
      openCreatorProfile({
        id: button.dataset.creatorId,
        username: button.dataset.creatorUsername,
        display: button.dataset.creatorDisplay
      });
    });
  });
}

creatorSearchSuggestions.addEventListener('keydown', (event) => {
  const suggestions = [...creatorSearchSuggestions.querySelectorAll('.creator-suggestion')];
  const currentIndex = suggestions.indexOf(document.activeElement);
  if (event.key === 'ArrowDown' && suggestions.length) {
    event.preventDefault();
    suggestions[(currentIndex + 1) % suggestions.length].focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (currentIndex <= 0) catalogSearchInput.focus();
    else suggestions[currentIndex - 1].focus();
  } else if (event.key === 'Escape') {
    catalogSearchInput.focus();
    creatorSuggestionsDismissed = true;
    renderCreatorSearchSuggestions();
  }
});
creatorSearchSuggestions.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.creator-suggestion')) event.preventDefault();
});

function snapshotPack(pack) {
  return {
    ...pack,
    thumb: catalogCoverUrl(pack),
    genres: (pack.genres || []).map((genre) => typeof genre === 'string' ? genre : genre?.title).filter(Boolean),
    user: {
      id: pack.user?.id ?? '',
      username: pack.user?.username ?? '',
      display: pack.user?.display ?? '',
      thumb: pack.user?.thumb ?? ''
    }
  };
}

function findPackById(packId) {
  return [...catalogPacks, ...discoveryPacks, ...globalSearchPacks, ...favoritePacks, ...explorePacks, ...(currentPack ? [currentPack.pack] : [])]
    .find((pack) => String(pack.id) === String(packId));
}

async function toggleFavoritePack(packId) {
  const pack = findPackById(packId);
  if (!pack) {
    setStatus('Não encontrei os dados deste pack para salvar nos favoritos.');
    return;
  }
  try {
    const result = await window.wavsResolver.toggleFavoritePack(snapshotPack(pack));
    if (!result.ok) {
      setStatus(result.message || 'Não foi possível atualizar seus packs salvos.');
      return;
    }
    favoritePacks = result.favoritePacks || [];
    for (const list of exploreFeed.querySelectorAll('.recent-list')) renderPackCards(list, list.packs, { recent: true });
    updateFavoriteCount();
    updateCatalogNavigation();
    setStatus(result.saved ? 'Pack salvo neste computador.' : 'Pack removido dos salvos.', true);
    renderCatalog();
    if (result.saved && !reduceInterfaceMotion.matches) {
      for (const button of document.querySelectorAll('.favorite-pack-button.is-saved')) {
        if (button.dataset.packId !== String(packId)) continue;
        button.classList.remove('favorite-motion-confirmed');
        requestAnimationFrame(() => button.classList.add('favorite-motion-confirmed'));
      }
    }
    const detailButton = panel.querySelector('.pack-favorite');
    if (detailButton && String(currentPack?.pack.id) === String(packId)) {
      const saved = favoritePacks.some((favorite) => String(favorite.id) === String(packId));
      detailButton.classList.toggle('is-saved', saved);
      detailButton.setAttribute('aria-pressed', String(saved));
      detailButton.textContent = saved ? '♥ Pack salvo' : '♡ Salvar pack';
    }
  } catch (error) {
    setStatus(error.message || 'Não foi possível atualizar seus packs salvos.');
  }
}

function observeHomePackCard(card) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  homeRevealObserver ??= new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('home-revealed');
      observer.unobserve(entry.target);
    }
  }, { root: appShell, threshold: 0.08 });
  card.classList.add('home-reveal-pending');
  homeRevealObserver.observe(card);
}

function renderPackCards(container, packs, { reveal = false, skeleton = false, recent = false } = {}) {
  const previous = new Map([...container.children].filter((card) => card.dataset.packId).map((card) => [card.dataset.packId, card]));
  const rendered = new Set();
  const compact = recent || container.classList.contains('search-pack-list');
  let index = 0;
  for (const pack of packs) {
    const id = String(pack.id);
    if (rendered.has(id)) continue;
    rendered.add(id);
    const markup = packCardMarkup(pack, { recent, compact });
    const oldCard = previous.get(id);
    let card = oldCard;
    if (card?.packMarkup !== markup) {
      const template = document.createElement('template');
      template.innerHTML = markup;
      card = template.content.firstElementChild;
      card.packMarkup = markup;
      bindPackOpenButtons(card);
      if (oldCard) {
        homeRevealObserver?.unobserve(oldCard);
        oldCard.replaceWith(card);
      } else if (reveal) observeHomePackCard(card);
    }
    if (container.children[index] !== card) container.insertBefore(card, container.children[index] || null);
    index += 1;
  }
  if (skeleton && index === 0) {
    if (!container.firstElementChild?.classList.contains('catalog-skeleton')) {
      renderPackCards(container, []);
      container.innerHTML = catalogSkeletonMarkup;
    }
    return;
  }
  while (container.children.length > index) {
    homeRevealObserver?.unobserve(container.lastElementChild);
    container.lastElementChild.remove();
  }
}

const catalogSkeletonMarkup = Array.from({ length: 6 }, () => '<article class="catalog-skeleton" aria-hidden="true"><div class="catalog-skeleton-cover"></div><div class="catalog-skeleton-lines"><span></span><span></span><span></span></div></article>').join('');
const downloadsNavigationButton = document.querySelector('#nav-downloads');
const downloadsView = document.querySelector('#downloads-view');
const catalogPagination = document.querySelector('#catalog-pagination');
const catalogPaginationFeedback = document.querySelector('#catalog-pagination-feedback');
const catalogPageJump = document.querySelector('#catalog-page-jump');
const catalogPageNumber = document.querySelector('#catalog-page-number');
const homeSortSelect = document.querySelector('#home-sort');

function homeRecentPacks() { return sortRecentPacks(catalogPacks).slice(0, homeShelfSize); }

const exploreFeed = document.querySelector('#explore-feed');
let explorePacks = [];
let exploreLoading = false;
let exploreLoadedAt = 0;

function exploreShelf(title, type) {
  const section = document.createElement('section');
  section.innerHTML = `<div class="shelf-heading"><h2>${escapeHtml(title)}</h2><div class="shelf-controls">
    <button class="shelf-arrow" aria-label="Anteriores">←</button>
    <button class="shelf-arrow" aria-label="Próximos">→</button></div></div>`;
  const list = document.createElement('div');
  list.className = 'explore-strip ' + type;
  section.append(list);
  section.querySelectorAll('button').forEach((button, index) => {
    button.onclick = () => list.scrollBy({ left: (index ? 1 : -1) * list.clientWidth, behavior: 'smooth' });
  });
  exploreFeed.append(section);
  return list;
}

function drawExploreFeed(feed) {
  exploreFeed.replaceChildren();
  explorePacks = feed.shelves.flatMap(shelf => shelf.packs);
  if (feed.slides.length) {
    const list = exploreShelf('Em destaque', 'explore-features');
    for (const slide of feed.slides) {
      if (!/^\/packs\/\d+$/.test(slide.href)) continue;
      const id = slide.href.split('/').pop();
      const artist = slide.creators?.[0]?.display || 'WAVS';
      const image = catalogCoverUrl({ thumb: slide.image });
      explorePacks.push({ id, title: slide.title, thumb: image, user: { display: artist } });
      const card = document.createElement('article');
      card.dataset.packId = id;
      card.className = 'catalog-card explore-feature';
      card.innerHTML = `<img src="${escapeHtml(image)}" alt=""><div><small>${escapeHtml(artist)}</small>
        <h3>${escapeHtml(slide.title)}</h3><div class="feature-actions">
        <button class="catalog-preview-button" aria-label="Ouvir prévia" aria-pressed="false"></button>
        <button class="catalog-open" data-pack-id="${id}">Abrir pack ↗</button></div></div>`;
      list.append(card);
      bindPackOpenButtons(card);
    }
  }
  const names = { 'In demand': 'Mais baixados do mês', 'Nothing but Royalty-Free': 'Packs royalty-free', 'The Deep End': 'Outros destaques' };
  for (const [index, shelf] of feed.shelves.entries()) {
    const list = exploreShelf(names[shelf.title] || shelf.title, 'recent-list');
    list.packs = shelf.packs;
    renderPackCards(list, shelf.packs, { recent: true });
    if (index === 0 && feed.collections.length) {
      const topics = exploreShelf('Buscar por estilo ou influência', 'explore-topics');
      for (const title of feed.collections) {
        const button = document.createElement('button');
        button.className = 'genre-pill';
        button.textContent = title;
        button.onclick = () => {
          catalogSearchInput.value = title;
          catalogSearchInput.dispatchEvent(new Event('input'));
          submitCatalogSearch();
          appShell.scrollTop = 0;
        };
        topics.append(button);
      }
    }
    if (index === 1 && feed.creators.length) {
      const creators = exploreShelf('Criadores em alta', 'explore-creators');
      for (const creator of feed.creators) {
        const button = document.createElement('button');
        button.innerHTML = `<img loading="lazy" alt="" src="${escapeHtml(creatorAvatarUrl(creator))}"><span>${escapeHtml(creator.display || creator.username)}</span>`;
        button.onclick = () => openCreatorProfile(creator);
        creators.append(button);
      }
    }
  }
  if (exploreFeed.childElementCount) exploreFeed.insertAdjacentHTML('beforeend', '<h2>Todos os packs</h2>');
}

async function refreshExplore(force = false) {
  if (exploreLoading || exploreFeed.classList.contains('hidden')) return;
  if (!force && Date.now() - exploreLoadedAt < 300000) return;
  exploreLoading = true;
  try {
    if (!exploreFeed.childElementCount) {
      try {
        const last = JSON.parse(localStorage.getItem('wavs-explore-v1'));
        if (last?.slides?.length || last?.shelves?.length) drawExploreFeed(last);
      } catch { /* The cached feed is optional. */ }
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const feed = await window.wavsResolver.loadExploreFeed();
      if (feed?.slides.length || feed?.shelves.length) {
        drawExploreFeed(feed);
        exploreLoadedAt = Date.now();
        try { localStorage.setItem('wavs-explore-v1', JSON.stringify(feed)); } catch {}
        return;
      }
      if (exploreFeed.classList.contains('hidden')) break;
    }
    exploreLoadedAt = Date.now() - 270000;
  } catch { /* The regular catalog remains available offline. */ }
  finally { exploreLoading = false; }
}

const homeArt = document.querySelector('.home-art');
const stillCovers = matchMedia('(prefers-reduced-motion: reduce)');
let coverTimer;
let coversVisible = false;
let coverIndex = 0;
let coverChangeInFlight = false;

function scheduleCoverChange(delay = 2800) {
  clearTimeout(coverTimer);
  if (coverChangeInFlight || !coversVisible || document.hidden || stillCovers.matches || homeArt.children.length < 3) return;
  coverTimer = setTimeout(advanceCovers, delay);
}

async function advanceCovers() {
  const [left, center, right] = homeArt.children;
  if (!right || !coversVisible || document.hidden || stillCovers.matches) return;
  const sources = JSON.parse(homeArt.dataset.covers);
  const next = new Image();
  next.alt = '';
  next.src = sources[coverIndex++ % sources.length];
  coverChangeInFlight = true;
  try {
    await next.decode();
  } catch {
    coverChangeInFlight = false;
    return scheduleCoverChange();
  }
  if (left !== homeArt.firstElementChild || !coversVisible || document.hidden || stillCovers.matches) {
    coverChangeInFlight = false;
    return scheduleCoverChange();
  }
  const timing = { duration: 600, easing: 'cubic-bezier(.25,.8,.25,1)' };
  homeArt.append(next);
  left.className = 'departing';
  const motion = left.animate([
    { transform:'translateX(-67.5%) rotate(-12deg)', opacity:1 },
    { transform:'translateX(-84%) rotate(-18deg) scale(.84)', opacity:0 }
  ], timing);
  center.animate([{ transform:'translateY(-7%)' }, { transform:'translateX(-67.5%) rotate(-12deg)' }], timing);
  right.animate([{ transform:'translateX(67.5%) rotate(12deg)' }, { transform:'translateY(-7%)' }], timing);
  next.animate([{ transform:'translateX(84%) rotate(18deg) scale(.84)', opacity:0 },
    { transform:'translateX(67.5%) rotate(12deg)', opacity:1 }], timing);
  const finish = () => {
    left.remove();
    coverChangeInFlight = false;
    scheduleCoverChange(2200);
  };
  motion.onfinish = finish;
  motion.oncancel = finish;
}

new IntersectionObserver(([entry]) => {
  coversVisible = entry.isIntersecting;
  scheduleCoverChange();
}).observe(homeArt);
stillCovers.addEventListener('change', () => scheduleCoverChange());

function renderHomeHighlights() {
  const explore = sidebarSection === 'explore' && !globalSearchMode && !creatorProfile && !creatorProfileLoading && !creatorProfileError
    && (!genreFilterId || genreFilterId === 'all') && catalogSortSelect.value === 'newest';
  exploreFeed.classList.toggle('hidden', !explore);
  if (explore) {
    catalogTitle.textContent = 'Explorar';
    refreshExplore();
  }
  const showGenres = sidebarSection === 'home' && !globalSearchMode && !creatorProfile && !creatorProfileLoading && !creatorProfileError;
  const showHome = showGenres && (!genreFilterId || genreFilterId === 'all');
  const searchInHome = sidebarSection === 'home' && globalSearchMode && !creatorProfile && !creatorProfileLoading && !creatorProfileError;
  document.body.classList.toggle('home-landing', showHome || searchInHome);
  document.body.classList.toggle('home-search-active', searchInHome);
  document.body.classList.toggle('home-search-ready', searchInHome && !globalSearchLoading);
  recentGenres.classList.toggle('hidden', !showGenres);
  recentShelf.classList.toggle('hidden', !showHome || (!catalogPacks.length && !catalogRefreshInFlight));
  if (searchInHome) catalogTitle.textContent = 'Encontre seu próximo som.';
  if (!showGenres) return;
  if (showHome) {
    renderPackCards(recentList, homeRecentPacks(), { reveal: true, recent: true, skeleton: catalogRefreshInFlight });
  }
  if (showHome) {
    catalogTitle.textContent = 'Encontre seu pr\u00f3ximo som.';
    const art = homeArt;
    const covers = [...new Set(homeRecentPacks().slice(0, 9).map(catalogCoverUrl).filter(Boolean).reverse())];
    const key = JSON.stringify(covers);
    if (art.dataset.covers !== key) {
      art.dataset.covers = key;
      coverIndex = 3;
      art.replaceChildren(...covers.slice(0, 3).map(src => {
        const img = new Image();
        img.alt = '';
        img.decoding = 'async';
        img.onerror = () => img.remove();
        img.src = src;
        return img;
      }));
      scheduleCoverChange();
    }
    catalogDescription.textContent = 'Encontre seu próximo som no catálogo WAVS.';
  }
  const genres = [...catalogGenreSelect.options].slice(1).map((option) => option.value);
  recentGenres.innerHTML = `<button class="genre-pill${!catalogGenreSelect.value || genreFilterId === 'all' ? ' is-active' : ''}" type="button" data-genre="">Todos</button>${genres.map((genre) => `<button class="genre-pill${catalogGenreSelect.value === genre ? ' is-active' : ''}" type="button" data-genre="${escapeHtml(genre)}">${escapeHtml(genre)}</button>`).join('')}`;
  recentGenres.querySelectorAll('.genre-pill').forEach((button) => {
    button.onclick = () => {
      if (!button.dataset.genre) {
        catalogGenreSelect.value = '';
        loadDiscoveryPacks('all', 'Todos os packs');
        return;
      }
      catalogGenreSelect.value = button.dataset.genre;
      catalogGenreSelect.dispatchEvent(new Event('change'));
    };
  });
}

const searchSampleId = (sample) => String(sample.id ?? (sample.mp3 || `${sample.pack_id}:${sample.title}`));

const minTempo = document.querySelector('#min-tempo');
const maxTempo = document.querySelector('#max-tempo');
const sampleTone = document.querySelector('#sample-tone');
const sampleStyle = document.querySelector('#sample-style');
const resetSamples = document.querySelector('#reset-samples');
let filterSource;
function refineSamples() {
  if (filterSource !== globalSearchSamples) {
    filterSource = globalSearchSamples;
    const tones = new Set();
    const styles = new Set();
    for (const sample of globalSearchSamples) {
      for (const detail of sampleDetails(sample)) {
        if (detail.label === 'Tom') tones.add(detail.value);
        if (detail.label === 'Estilo') styles.add(detail.value);
      }
    }
    for (const [select, values] of [[sampleTone, tones], [sampleStyle, styles]]) {
      const selected = select.value;
      select.replaceChildren(select.options[0], ...[...values].sort().map(value => new Option(value, value)));
      select.value = values.has(selected) ? selected : '';
    }
  }
  resetSamples.hidden = !(minTempo.value || maxTempo.value || sampleTone.value || sampleStyle.value);
  if (resetSamples.hidden) return globalSearchSamples;
  return globalSearchSamples.filter(sample => {
    if (minTempo.value && !(Number(sample.tempo) >= minTempo.valueAsNumber)) return false;
    if (maxTempo.value && !(Number(sample.tempo) <= maxTempo.valueAsNumber)) return false;
    const details = sampleDetails(sample);
    return (!sampleTone.value || details.some(d => d.label === 'Tom' && d.value === sampleTone.value))
      && (!sampleStyle.value || details.some(d => d.label === 'Estilo' && d.value === sampleStyle.value));
  });
}

function renderFilteredResults(packs, refresh = false) {
  renderSearchSamples(packs, refresh, refineSamples());
  const empty = packs.length && !resetSamples.hidden && !sampleSearchList.searchResults?.length;
  document.querySelector('#sample-empty').hidden = !empty;
  if (empty) sampleSearchResults.classList.remove('hidden');
}

const sampleRefine = document.querySelector('.sample-refine');
sampleRefine.addEventListener('input', () => renderFilteredResults(filteredCatalogPacks));
function clearSampleRefinements() {
  for (const field of sampleRefine.querySelectorAll('input, select')) field.value = '';
}
resetSamples.addEventListener('click', () => {
  clearSampleRefinements();
  renderFilteredResults(filteredCatalogPacks);
});

function renderSearchSamples(visiblePacks, refresh = false, source = globalSearchSamples) {
  const packIds = new Set(visiblePacks.map((pack) => String(pack.id)));
  const samples = source.filter((sample) => packIds.has(String(sample.pack_id)));
  sampleSearchResults.classList.toggle('hidden', !samples.length);
  const previous = sampleSearchList.searchResults || [];
  if (!refresh && samples.length === previous.length && samples.every((sample, index) => sample === previous[index])) return;

  if (!currentPack && !artistList.isConnected && activeSampleIndex >= 0) {
    const active = previous[activeSampleIndex];
    const nextIndex = active ? samples.findIndex((sample) => searchSampleId(sample) === searchSampleId(active)
      && sample.mp3 === active.mp3) : -1;
    if (nextIndex < 0) stopBottomPlayer();
    else activeSampleIndex = nextIndex;
  }
  const append = !refresh && samples.length > previous.length
    && previous.every((sample, index) => samples[index] === sample);
  sampleSearchList.searchResults = samples;
  if (append) {
    const added = samples.slice(previous.length);
    const markup = added.map((sample, index) => renderSample(sample, sample.pack, previous.length + index, true)).join('');
    sampleSearchList.insertAdjacentHTML('beforeend', markup);
    setupSamplePlayers(Array.from(sampleSearchList.children).slice(previous.length));
    return;
  }
  destroySampleWaveforms(sampleSearchList);
  sampleSearchList.innerHTML = samples.map((sample, index) => renderSample(sample, sample.pack, index, true)).join('');
  setupSamplePlayers(sampleSearchList.querySelectorAll('.sample'));
  if (!currentPack && activeSampleIndex >= 0) updateBottomPlayer();
}

const searchPackHeading = document.querySelector('#search-pack-heading');
const searchPackArrows = searchPackHeading.querySelectorAll('[data-search-pack-direction]');

function updateSearchPackArrows() {
  const remaining = catalogList.scrollWidth - catalogList.clientWidth - catalogList.scrollLeft;
  searchPackArrows[0].disabled = catalogList.scrollLeft <= 1;
  searchPackArrows[1].disabled = remaining <= 1;
}

for (const arrow of searchPackArrows) {
  arrow.addEventListener('click', () => catalogList.scrollBy({
    left: Number(arrow.dataset.searchPackDirection) * catalogList.clientWidth * 0.85,
    behavior: 'smooth'
  }));
}
let searchPackArrowsFrame = 0;
catalogList.addEventListener('scroll', () => {
  if (searchPackArrowsFrame) return;
  searchPackArrowsFrame = requestAnimationFrame(() => {
    searchPackArrowsFrame = 0;
    updateSearchPackArrows();
  });
}, { passive: true });
new ResizeObserver(updateSearchPackArrows).observe(catalogList);

function refreshSearchSampleRows() {
  if (catalogView === 'favorites') renderSavedSamples();
  else if (sampleSearchList.searchResults?.length) renderFilteredResults(filteredCatalogPacks, true);
}

function renderCatalogPagination(showPages) {
  catalogPagination.classList.toggle('hidden', !showPages || genreFilterLastPage < 2);
  catalogPageJump.classList.toggle('hidden', !showPages || genreFilterLastPage < 2);
  catalogPageNumber.max = genreFilterLastPage;
  catalogPageNumber.placeholder = String(genreFilterPage || 1);
  catalogPaginationFeedback.textContent = showPages && genreFilterLastPage > 1 ? genreFilterError : '';
  if (!showPages || genreFilterLastPage < 2) return;
  const currentPage = genreFilterPage;
  const lastPage = genreFilterLastPage;
  const pageCount = 10;
  const start = Math.floor((currentPage - 1) / pageCount) * pageCount + 1;
  const end = Math.min(start + pageCount - 1, lastPage);
  const buttons = document.createDocumentFragment();
  const addButton = (page, label, direction = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.catalogPage = page;
    button.textContent = label;
    button.disabled = genreFilterLoading || page < 1 || page > lastPage;
    if (direction) button.className = 'catalog-page-direction';
    else {
      button.setAttribute('aria-label', 'Página ' + page);
      if (page === currentPage) button.setAttribute('aria-current', 'page');
    }
    buttons.append(button);
  };
  const addEllipsis = () => {
    const ellipsis = document.createElement('span');
    ellipsis.className = 'catalog-page-ellipsis';
    ellipsis.setAttribute('aria-hidden', 'true');
    ellipsis.textContent = '…';
    buttons.append(ellipsis);
  };
  addButton(currentPage - 1, '← Anterior', true);
  if (start > 1) addEllipsis();
  for (let page = start; page <= end; page++) addButton(page, String(page));
  if (end < lastPage) addEllipsis();
  addButton(currentPage + 1, 'Próxima →', true);
  catalogPagination.replaceChildren(buttons);
}

function renderCatalog() {
  catalogRenderPending = false;
  syncCustomSelect(catalogSortSelect);
  homeSortSelect.value = catalogSortSelect.value === 'samples' ? 'samples' : 'newest';
  const query = catalogSearchInput.value.trim().toLocaleLowerCase();
  const selectedGenre = catalogGenreSelect.value.toLocaleLowerCase();
  const isFavoritesView = catalogView === 'favorites';
  if (isFavoritesView || catalogSearchInput.value) recentBar.hidden = true;
  const discoveryView = Boolean(genreFilterId && !isFavoritesView);
  const genreView = discoveryView && genreFilterId !== 'all';
  const allPacksView = discoveryView && genreFilterId === 'all';
  document.querySelector('#catalog-filter-scope').textContent = isFavoritesView
    ? 'Os filtros se aplicam aos seus packs salvos.'
    : globalSearchMode || genreView
      ? 'Os filtros se aplicam aos resultados carregados.'
      : 'A ordenação se aplica à página atual.';
  const catalogSource = isFavoritesView ? favoritePacks : globalSearchMode ? globalSearchPacks : discoveryView ? discoveryPacks : catalogPacks;
  const searchView = globalSearchMode && !isFavoritesView;
  catalogSortSelect.closest('.catalog-sort-field').classList.toggle('hidden', searchView);
  const matchingPacks = catalogSource.filter((pack) => {
    const genres = (pack.genres || []).map((genre) => typeof genre === 'string' ? genre : genre?.title).filter(Boolean);
    const creator = pack.user?.display || pack.user?.username || '';
    const searchText = [pack.title, creator, ...genres].join(' ').toLocaleLowerCase();

    return ((!globalSearchMode || isFavoritesView) && query ? searchText.includes(query) : true)
      && (!selectedGenre || genres.some((genre) => genre.toLocaleLowerCase() === selectedGenre));
  });
  filteredCatalogPacks = searchView ? matchingPacks : sortPacks(matchingPacks);
  const visiblePacks = isFavoritesView || globalSearchMode || discoveryView
    ? filteredCatalogPacks
    : filteredCatalogPacks.slice(0, visiblePackCount);
  const showSkeletons = filteredCatalogPacks.length === 0 && (
    globalSearchLoading || genreFilterLoading
    || (catalogRefreshInFlight && !catalogPacks.length && !isFavoritesView && !globalSearchMode)
  );
  const hasSearchPacks = searchView && visiblePacks.length > 0;
  searchPackHeading.classList.toggle('hidden', !hasSearchPacks);
  catalogList.classList.toggle('search-pack-list', searchView);
  if (searchView) catalogList.setAttribute('aria-labelledby', 'search-pack-title');
  else catalogList.removeAttribute('aria-labelledby');
  renderPackCards(catalogList, showSkeletons ? [] : visiblePacks, { skeleton: showSkeletons, reveal: !isFavoritesView && !globalSearchMode });
  updateSearchPackArrows();
  const heading = document.querySelector('#sample-search-heading');
  heading.textContent = isFavoritesView ? 'Samples salvas' : 'Samples relacionadas';
  sampleRefine.hidden = isFavoritesView;
  if (isFavoritesView) {
    if (sampleSearchResults.nextElementSibling !== searchPackHeading) searchPackHeading.before(sampleSearchResults);
    renderSavedSamples();
  } else {
    if (sampleSearchResults.previousElementSibling !== catalogList) catalogList.after(sampleSearchResults);
    renderFilteredResults(searchView ? filteredCatalogPacks : []);
  }
  const canLoadSearchPage = globalSearchMode && globalSearchPage < globalSearchLastPage;
  const canLoadGenrePage = discoveryView && genreFilterPage < genreFilterLastPage;
  const canRevealCatalogPacks = !isFavoritesView && !globalSearchMode && !discoveryView && visiblePackCount < filteredCatalogPacks.length;
  const canLoadCatalogPage = !isFavoritesView && !globalSearchMode && !discoveryView && catalogPage < catalogLastPage;
  catalogMoreButton.classList.toggle('hidden', (!globalSearchMode && !isFavoritesView && !genreView) || (globalSearchMode
    ? !canLoadSearchPage
    : discoveryView ? !canLoadGenrePage : !(canRevealCatalogPacks || canLoadCatalogPage)));
  renderCatalogPagination(allPacksView && !globalSearchMode);
  catalogMoreButton.disabled = globalSearchLoading || genreFilterLoading || catalogPageLoading;
  if (globalSearchLoading || genreFilterLoading || catalogPageLoading) {
    catalogMoreButton.innerHTML = loadingIndicatorMarkup('Carregando…', 'loading-indicator-compact');
  } else {
    catalogMoreButton.textContent = (searchView ? globalSearchError : catalogPageError && !discoveryView) ? 'Tentar novamente' : globalSearchMode || genreView ? 'Carregar mais resultados' : 'Ver mais';
  }
  catalogEmpty.textContent = globalSearchMode
    ? globalSearchCreators.length
      ? `Nenhuma sample encontrada para "${catalogSearchInput.value.trim()}". Você pode abrir um perfil nas sugestões de criadores.`
      : `Nenhuma sample encontrada para "${catalogSearchInput.value.trim()}".`
    : isFavoritesView && favoritePacks.length === 0
    ? 'Seus packs salvos aparecem aqui. Use o coração nos cards para guardar um pack.'
    : isFavoritesView
      ? 'Nenhum pack salvo combina com esses filtros.'
      : 'Nenhum pack encontrado. Tente mudar os filtros.';
  const shouldShowEmpty = !globalSearchLoading && !globalSearchError && !genreFilterLoading && !genreFilterError && filteredCatalogPacks.length === 0
    && (globalSearchMode || isFavoritesView || catalogPacks.length > 0);
  catalogEmpty.classList.toggle('hidden', !shouldShowEmpty || (isFavoritesView && sampleSearchList.searchResults?.length > 0));
  catalogTitle.textContent = isFavoritesView ? 'Seus favoritos.'
    : globalSearchMode ? 'Resultados da busca.'
      : genreView ? `Packs de ${genreFilterName}.`
        : 'Todos os Packs';
  catalogEyebrow.textContent = isFavoritesView ? 'SUA COLEÇÃO · NESTE COMPUTADOR' : 'DESCOBRIR · WAVS';
  catalogDescription.textContent = isFavoritesView
    ? 'Packs e samples salvos neste computador.'
    : globalSearchMode
      ? 'Pesquise samples e encontre os packs de origem no catálogo do WAVS.'
    : 'Explore packs novos, filtre por gênero e abra para ouvir as prévias.';
  if (globalSearchLoading) {
    catalogStatus.innerHTML = loadingIndicatorMarkup(`Buscando samples para "${catalogSearchInput.value.trim()}" no WAVS…`);
    catalogStatus.setAttribute('aria-busy', 'true');
  } else if (globalSearchError) {
    catalogStatus.textContent = globalSearchError;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (globalSearchMode) {
    catalogStatus.textContent = `${(selectedGenre ? sampleSearchList.searchResults?.length || 0 : globalSearchTotal).toLocaleString('pt-BR')} samples encontradas para "${catalogSearchInput.value.trim()}" · Em alta`;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (query && query.length < 2 && catalogView !== 'favorites') {
    catalogStatus.textContent = 'Digite pelo menos 2 caracteres para buscar no catálogo WAVS.';
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (genreFilterLoading) {
    catalogStatus.innerHTML = loadingIndicatorMarkup(allPacksView
      ? 'Carregando todos os packs recentes do WAVS…'
      : `Buscando todos os packs de ${genreFilterName} no WAVS…`);
    catalogStatus.setAttribute('aria-busy', 'true');
  } else if (genreFilterError) {
    catalogStatus.textContent = genreFilterError;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (catalogPageError && !isFavoritesView && !discoveryView && !globalSearchMode) {
    catalogStatus.textContent = 'N\u00e3o foi poss\u00edvel carregar mais packs. Tente novamente.';
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (catalogRefreshInFlight && !catalogPacks.length && !isFavoritesView) {
    catalogStatus.innerHTML = loadingIndicatorMarkup('Carregando packs do WAVS…');
    catalogStatus.setAttribute('aria-busy', 'true');
  } else if (genreView) {
    catalogStatus.textContent = `${filteredCatalogPacks.length} de ${genreFilterTotal} packs de ${genreFilterName}`;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (allPacksView) {
    catalogStatus.textContent = `${filteredCatalogPacks.length} de ${genreFilterTotal} packs · página ${genreFilterPage} de ${genreFilterLastPage}`;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (isFavoritesView) {
    catalogStatus.textContent = `${filteredCatalogPacks.length} de ${favoritePacks.length} packs · ${sampleSearchList.searchResults?.length || 0} de ${savedSamples.length} samples`;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else if (catalogPacks.length) {
    catalogStatus.textContent = `${filteredCatalogPacks.length} de ${catalogPacks.length} packs${filteredCatalogPacks.length === 1 ? '' : ' encontrados'}`;
    catalogStatus.setAttribute('aria-busy', 'false');
  } else {
    catalogStatus.textContent = 'Nenhum pack novo encontrado.';
    catalogStatus.setAttribute('aria-busy', 'false');
  }
  renderActiveFilters();
  renderHomeHighlights();
}

// Keep one creator's filters and pages when returning from a pack.
let artistFeed;
const artistList = document.createElement('div');
artistList.className = 'sample-list';
artistList.id = 'artist-samples';
artistList.addEventListener('click', event => {
  const button = event.target.closest('[data-open-search-sample]');
  const sample = button && artistList.searchResults?.[Number(button.dataset.openSearchSample)];
  if (sample) void openPackById(sample.pack.id, true, true, sample);
});

function artistMatches(feed) {
  const { min, max, tone, genre } = feed.filters;
  return feed.rows.filter(sample => {
    if ((min || max) && (!sample.tempo || sample.tempo < Number(min) || (max && sample.tempo > Number(max)))) return false;
    if (tone && !sampleDetails(sample).some(d => d.label === 'Tom' && d.value === tone)) return false;
    return !genre || sample.genres.includes(genre);
  });
}

function paintArtistRows(feed) {
  const rows = artistMatches(feed).slice(0, feed.limit);
  const previous = artistList.searchResults || [];
  if (activeSampleIndex >= 0) {
    const index = rows.indexOf(previous[activeSampleIndex]);
    if (index < 0) stopBottomPlayer();
    else activeSampleIndex = index;
  }
  const append = previous.every((row, i) => row === rows[i]);
  if (!append) {
    destroySampleWaveforms(artistList);
    artistList.replaceChildren();
  }
  const offset = artistList.childElementCount;
  artistList.searchResults = rows;
  artistList.insertAdjacentHTML('beforeend', rows.slice(offset).map((row,i) =>
    renderSample(row, row.pack, offset+i, true)).join(''));
  setupSamplePlayers(Array.from(artistList.children).slice(offset));
  if (activeSampleIndex >= 0) updateBottomPlayer();
}

function mountArtistFeed(creator) {
  const id = String(creator.id);
  if (artistFeed?.id !== id) {
    artistFeed = { id, order: 'recent', filters: {}, rows: [], page: 0, more: true, limit: 30, expanded: false };
  }
  const feed = artistFeed;
  const section = document.createElement('section');
  section.className = 'artist-feed sample-search-results';
  section.innerHTML = `<h3>Samples de ${escapeHtml(creator.display || creator.username || 'criador')}</h3>
    <form class="artist-filters">
      <label>BPM <input name="min" type="number" aria-label="BPM mínimo" min="1" max="999" placeholder="Mín.">
      <span>–</span><input name="max" type="number" aria-label="BPM máximo" min="1" max="999" placeholder="Máx."></label>
      <select name="tone" aria-label="Tonalidade"><option value="">Todos os tons</option></select>
      <select name="genre" aria-label="Gênero"><option value="">Todos os gêneros</option></select>
      <button type="submit">Filtrar</button><button type="reset">Limpar</button>
      <select name="order" aria-label="Ordenar samples"><option value="recent">Mais recentes</option><option value="trending">Populares</option></select>
    </form>
    <p role="status"></p><button type="button" class="artist-more">Carregar mais</button>`;
  creatorProfilePanel.append(section);
  const form = section.querySelector('form');
  const controls = form.elements;
  const status = section.querySelector('p');
  const more = section.querySelector('.artist-more');
  more.before(artistList);
  const genres = new Set([...catalogGenreSelect.options].map(o => o.value).filter(Boolean));
  for (const pack of creatorProfile.packs) for (const g of Array.isArray(pack.genres) ? pack.genres : []) {
    const title = typeof g === 'string' ? g : g?.title || g?.genre?.title;
    if (title) genres.add(title);
  }
  for (const row of feed.rows) for (const genre of row.genres) genres.add(genre);
  if (feed.filters.genre) genres.add(feed.filters.genre);
  for (const genre of [...genres].sort()) controls.genre.add(new Option(genre,genre));
  for (const note of 'C C# Db D D# Eb E F F# Gb G G# Ab A A# Bb B'.split(' ')) {
    for (const mode of ['maior','menor']) controls.tone.add(new Option(note+' '+mode,note+' '+mode));
  }
  for (const [key,value] of Object.entries(feed.filters)) controls[key].value = value;
  controls.order.value = feed.order;
  for (const select of form.querySelectorAll('select')) {
    select.id = 'artist-' + select.name;
    enhanceSelect(select);
  }

  let revision = 0;
  async function load() {
    const request = ++revision;
    const current = () => section.isConnected && revision === request && artistFeed === feed;
    more.disabled = true;
    more.hidden = true;
    status.textContent = 'Carregando samples…';
    paintArtistRows(feed);
    try {
      // Bound requests for rare filters and render only the requested slice.
      for (let count = 0; count < 5 && feed.more && artistMatches(feed).length < feed.limit; count++) {
        const result = await window.wavsResolver.creatorSamples(id, feed.page + 1, feed.order);
        if (!current()) return;
        if (!result.ok || result.page !== feed.page + 1) throw new Error();
        const known = new Set(feed.rows.map(searchSampleId));
        for (const row of result.samples) {
          const key = searchSampleId(row);
          if (!known.has(key)) feed.rows.push(row);
          known.add(key);
        }
        feed.page = result.page;
        feed.more = result.page < result.lastPage;
        feed.total = result.total;
      }
      paintArtistRows(feed);
      const matches = artistMatches(feed).length;
      const visible = artistList.childElementCount;
      const filtering = Object.values(feed.filters).some(Boolean);
      status.textContent = !visible ? (feed.more ? 'Nenhuma correspondência neste lote.' : 'Nenhuma sample encontrada.')
        : filtering ? visible + ' de ' + matches + ' correspondências nas ' + feed.rows.length + ' samples carregadas'
        : visible + ' de ' + feed.total + ' samples';
      more.hidden = !feed.more && visible >= matches;
      more.textContent = 'Carregar mais';
    } catch {
      if (!current()) return;
      status.textContent = 'Não foi possível carregar mais samples.';
      more.hidden = false;
      more.textContent = 'Tentar novamente';
    } finally {
      if (current()) more.disabled = false;
    }
  }
  function apply() {
    const { min, max, genre, tone, order } = controls;
    if (min.value && max.value && Number(min.value) > Number(max.value)) {
      status.textContent = 'O BPM mínimo deve ser menor ou igual ao máximo.';
      return;
    }
    feed.filters = { min:min.value, max:max.value, genre:genre.value, tone:tone.value };
    if (order.value !== feed.order) {
      Object.assign(feed, { order: order.value, page: 0, more: true, rows: [] });
    }
    feed.limit = 30;
    void load();
  }
  form.addEventListener('submit', e => { e.preventDefault(); apply(); });
  form.addEventListener('reset', e => {
    e.preventDefault();
    for (const key of ['min','max','tone','genre']) {
      controls[key].value = '';
      syncCustomSelect(controls[key]);
    }
    apply();
  });
  controls.order.addEventListener('change', apply);
  more.onclick = () => {
    if (artistList.childElementCount >= feed.limit) feed.limit += 30;
    void load();
  };
  void load();
}

let pendingCreatorProfile = {};

function renderCreatorProfile() {
  if (artistList.isConnected) {
    if (activeSampleIndex >= 0) stopBottomPlayer();
    destroySampleWaveforms(artistList);
    artistList.replaceChildren();
    artistList.searchResults = [];
    artistList.remove();
  }
  const visible = Boolean(creatorProfile || creatorProfileLoading || creatorProfileError);
  updateBackButton();
  catalogList.closest('#packs-view').classList.toggle('hidden', visible);
  document.querySelector('.catalog-heading').classList.toggle('hidden', visible);
  refreshCatalogButton.classList.toggle('hidden', visible);
  renderHomeHighlights();
  document.body.classList.toggle('creator-profile-active', visible && Boolean(currentPack));
  if (visible && currentPack) panel.classList.add('hidden');
  else if (!visible && currentPack) panel.classList.remove('hidden');
  if (!visible) {
    creatorProfilePanel.replaceChildren();
    creatorProfilePanel.classList.add('hidden');
    return;
  }
  creatorProfilePanel.classList.remove('hidden');
  creatorProfilePanel.classList.toggle('detail-pending', creatorProfileLoading);
  if (creatorProfileLoading) {
    creatorProfilePanel.innerHTML = pendingDetailMarkup(pendingCreatorProfile);
    creatorProfilePanel.querySelector('.back-home-button').addEventListener('click', navigateBack);
    creatorProfilePanel.setAttribute('aria-busy', 'true');
    return;
  }
  creatorProfilePanel.setAttribute('aria-busy', 'false');
  if (creatorProfileError || !creatorProfile) {
    creatorProfilePanel.innerHTML = `<button class="back-home-button creator-back" type="button">← ${currentPack ? 'Voltar ao pack' : 'Voltar aos packs'}</button><p class="creator-profile-message">${escapeHtml(creatorProfileError || 'Não foi possível carregar este perfil.')}</p>`;
    creatorProfilePanel.querySelector('.creator-back').textContent = 'Voltar';
    creatorProfilePanel.querySelector('.creator-back').addEventListener('click', navigateBack);
    return;
  }
  const creator = creatorProfile.creator;
  const photo = safeExternalUrl(creator.thumb);
  const credits = Array.isArray(creator.production_credits) ? creator.production_credits : [];
  const social = creator.social && typeof creator.social === 'object' ? creator.social : {};
  const socialLinks = [
    ['website', creator.website],
    ...Object.entries(social).map(([name, url]) => [name, url])
  ].filter(([, url]) => safeExternalUrl(url));
  const startPack = creatorProfile.totalPacks ? (creatorProfilePage - 1) * 30 + 1 : 0;
  const endPack = Math.min(creatorProfilePage * 30, creatorProfile.totalPacks);
  const profilePagination = creatorProfileLastPage > 1
    ? `<nav class="creator-profile-pagination" aria-label="Paginação dos packs do criador"><span>${creatorProfilePageLoading ? 'Carregando página…' : `Mostrando ${startPack}–${endPack} de ${creatorProfile.totalPacks} packs`}</span><div><button class="creator-page-previous" type="button" ${creatorProfilePage <= 1 || creatorProfilePageLoading ? 'disabled' : ''}>← Anterior</button><span>Página ${creatorProfilePage} de ${creatorProfileLastPage}</span><button class="creator-page-next" type="button" ${creatorProfilePage >= creatorProfileLastPage || creatorProfilePageLoading ? 'disabled' : ''}>Próxima →</button></div></nav>`
    : `<p class="creator-packs-count">${creatorProfile.totalPacks} packs encontrados</p>`;
  const expanded = creatorProfilePage > 1 || (artistFeed?.id === String(creator.id) && artistFeed.expanded);
  const shownPacks = expanded ? creatorProfile.packs : creatorProfile.packs.slice(0, 7);
  const profileMarkup = `<div class="creator-profile-heading"><button class="back-home-button creator-back" type="button">← ${currentPack ? 'Voltar ao pack' : 'Voltar aos packs'}</button>
    <div class="creator-profile-main">${photo ? `<img class="creator-profile-photo" src="${escapeHtml(photo)}" alt="Foto de ${escapeHtml(creator.display || creator.username || 'criador')}" loading="lazy">` : '<div class="creator-profile-photo creator-avatar-fallback">W</div>'}<div class="creator-profile-identity">
    <div class="creator-title"><h2>${escapeHtml(creator.display || creator.username || 'Criador WAVS')}</h2><p class="creator-username">@${escapeHtml(creator.username || '')}</p></div>
    <div class="creator-profile-meta"><span>${creatorProfile.totalPacks} packs</span><span>${Number(creator.audio_count || 0).toLocaleString('pt-BR')} samples</span>${creator.is_top_seller ? '<span>Criador em destaque</span>' : ''}</div>
    <p class="creator-bio">${escapeHtml(creator.bio || 'Este criador ainda não adicionou uma biografia.')}</p>
    ${credits.length ? `<p class="creator-credits"><strong>Créditos de produção</strong><span>${credits.map(value => escapeHtml(String(value).replace(/^([^_]+)_([^_]+)$/, '$1 — $2'))).join(' · ')}</span></p>` : ''}
    ${socialLinks.length ? `<nav class="creator-social" aria-label="Links do criador">${socialLinks.map(([name, url]) => `<a href="${escapeHtml(safeExternalUrl(url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(({ youtube: 'YouTube', tiktok: 'TikTok' })[name.toLowerCase()] || String(name).replace(/_/g, ' '))} ↗</a>`).join('')}</nav>` : ''}</div>
    </div></div>
    <h3 class="creator-packs-heading">${expanded ? 'Todos os packs' : 'Packs recentes'}
      ${creatorProfile.totalPacks > 7 ? '<button type="button" class="artist-expand">' + (expanded ? 'Mostrar recentes' : 'Ver todos os ' + creatorProfile.totalPacks + ' packs →') + '</button>' : ''}</h3>
    <div class="catalog-list creator-packs${expanded ? '' : ' artist-recent'}">${shownPacks.map(pack => packCardMarkup(pack)).join('')}</div>${creatorProfile.packs.length ? (expanded ? profilePagination : '') : '<p class="catalog-empty">Este criador ainda não tem packs publicados.</p>'}`;
  creatorProfilePanel.innerHTML = profileMarkup;
  if (creatorProfilePageError) {
    const feedback = document.createElement('p');
    feedback.className = 'creator-profile-message';
    feedback.setAttribute('role', 'status');
    feedback.textContent = creatorProfilePageError;
    creatorProfilePanel.querySelector('.creator-profile-pagination')?.before(feedback);
  }
  creatorProfilePanel.querySelector('.creator-back').textContent = 'Voltar';
  creatorProfilePanel.querySelector('.creator-back').addEventListener('click', navigateBack);
  creatorProfilePanel.querySelector('.creator-page-previous')?.addEventListener('click', () => openCreatorProfile(creator, creatorProfilePage - 1));
  creatorProfilePanel.querySelector('.creator-page-next')?.addEventListener('click', () => openCreatorProfile(creator, creatorProfilePage + 1));
  bindPackOpenButtons(creatorProfilePanel);
  if (!creatorProfilePageLoading) mountArtistFeed(creator);
  creatorProfilePanel.querySelector('.artist-expand')?.addEventListener('click', () => {
    if (creatorProfilePageLoading) return;
    const expanded = artistFeed.expanded || creatorProfilePage > 1;
    artistFeed.expanded = !expanded;
    if (creatorProfilePage > 1) { void openCreatorProfile(creator, 1); return; }
    const grid = creatorProfilePanel.querySelector('.creator-packs');
    grid.classList.toggle('artist-recent', expanded);
    grid.innerHTML = (expanded ? creatorProfile.packs.slice(0,7) : creatorProfile.packs).map(pack => packCardMarkup(pack)).join('');
    bindPackOpenButtons(grid);
    const heading = creatorProfilePanel.querySelector('.creator-packs-heading');
    heading.firstChild.textContent = expanded ? 'Packs recentes' : 'Todos os packs';
    heading.querySelector('button').textContent = expanded ? 'Ver todos os ' + creatorProfile.totalPacks + ' packs →' : 'Mostrar recentes';
    creatorProfilePanel.querySelector('.creator-profile-pagination, .creator-packs-count')?.remove();
    if (!expanded) {
      grid.insertAdjacentHTML('afterend', profilePagination);
      creatorProfilePanel.querySelector('.creator-page-next')?.addEventListener('click', () => openCreatorProfile(creator, 2));
    }
  });
}

function closeCreatorProfile() {
  creatorProfileRequestVersion += 1;
  creatorProfile = null;
  creatorProfileLoading = false;
  creatorProfilePageLoading = false;
  creatorProfileError = '';
  creatorProfilePageError = '';
  creatorProfilePage = 1;
  creatorProfileLastPage = 1;
  renderCreatorProfile();
}

async function openCreatorProfile(creator, page = 1, updateHistory = true) {
  const requestVersion = ++creatorProfileRequestVersion;
  const isExistingProfile = Boolean(creatorProfile && String(creatorProfile.creator.id) === String(creator.id));
  if (updateHistory && !isExistingProfile) {
    if (history.state?.wavsResolverPackView || history.state?.wavsResolverCreatorView) {
      history.replaceState({ ...history.state, wavsResolverScrollY: appShell.scrollTop }, '', location.hash || '#top');
    }
    if (!history.state?.wavsResolverPackView || history.state?.wavsResolverCreatorView) {
      history.replaceState({ ...history.state, wavsResolverPreviousView: capturePreviousView() }, '', location.hash || '#top');
    }
    const creatorState = {
      wavsResolverCreatorView: true,
      creator: { id: creator.id, username: creator.username, display: creator.display },
      creatorPage: page
    };
    history.pushState(creatorState, '', `#creator-${encodeURIComponent(creator.username || creator.id)}`);
  }
  creatorSuggestionsDismissed = true;
  renderCreatorSearchSuggestions();
  const isPageChange = isExistingProfile;
  const previousScrollTop = appShell.scrollTop;
  if (!isPageChange) {
    if (activeSampleIndex >= 0) stopBottomPlayer();
    creatorProfile = null;
    pendingCreatorProfile = { cover: creatorAvatarUrl(creator), title: creator.display || creator.username || 'Criador WAVS', label: 'Carregando perfil do criador…' };
  }
  creatorProfileLoading = !isPageChange;
  creatorProfilePageLoading = isPageChange;
  creatorProfileError = '';
  creatorProfilePageError = '';
  renderCreatorProfile();
  if (!isPageChange) appShell.scrollTop = 0;
  try {
    setStatus('');
    const result = await window.wavsResolver.loadCreatorProfile(creator.id, creator.username, creator.display, page);
    if (requestVersion !== creatorProfileRequestVersion) return;
    if (!result.ok) throw new Error(result.message || 'Não consegui carregar o perfil deste criador.');
    creatorProfile = {
      ...result,
      packs: Array.isArray(result.packs) ? result.packs : []
    };
    creatorProfilePage = Number(result.page) || page;
    if (isPageChange && updateHistory && history.state?.wavsResolverCreatorView) {
      history.replaceState({ ...history.state, creatorPage: creatorProfilePage, wavsResolverScrollY: 0 }, '', location.hash);
    }
    creatorProfileLastPage = Number(result.lastPage) || creatorProfilePage;
    creatorProfile.totalPacks = Number(result.totalPacks) || creatorProfile.packs.length;
  } catch (error) {
    if (requestVersion !== creatorProfileRequestVersion) return;
    const message = error.message || 'Não consegui carregar o perfil deste criador.';
    if (isPageChange) creatorProfilePageError = message;
    else creatorProfileError = message;
  } finally {
    if (requestVersion === creatorProfileRequestVersion) {
      creatorProfileLoading = false;
      creatorProfilePageLoading = false;
      renderCreatorProfile();
      updateBackButton();
      const restoreY = isPageChange && creatorProfilePageError
        ? previousScrollTop
        : Math.max(0, Number(history.state?.wavsResolverScrollY) || 0);
      appShell.scrollTo({ top: restoreY, behavior: 'smooth' });
    }
  }
}

async function searchWavsPacks(query, page = 1, append = false) {
  const requestVersion = ++globalSearchRequestVersion;
  globalSearchLoading = true;
  globalSearchError = '';
  renderCatalog();
  renderCreatorSearchSuggestions();
  try {
    const result = await window.wavsResolver.searchPacks(query, page);
    if (requestVersion !== globalSearchRequestVersion || catalogSearchInput.value.trim() !== query) return;
    if (!result.ok) throw new Error(result.message || 'Não consegui pesquisar no WAVS.');
    if (append && result.warning && !result.samples?.length) throw new Error(result.warning);
    if (!append && result.samples?.length) {
      recentQueries = [query, ...recentQueries.filter(value => value.toLowerCase() !== query.toLowerCase())].slice(0, 5);
      try { localStorage.setItem('wavs-recent', JSON.stringify(recentQueries)); } catch {}
    }
    const newPacks = Array.isArray(result.packs) ? result.packs : [];
    const packsById = new Map((append ? globalSearchPacks : []).map((pack) => [String(pack.id), pack]));
    for (const pack of newPacks) {
      if (pack?.id !== undefined && pack?.id !== null) packsById.set(String(pack.id), packsById.get(String(pack.id)) || pack);
    }
    globalSearchPacks = [...packsById.values()];
    const samplesById = new Map((append ? globalSearchSamples : []).map((sample) => [searchSampleId(sample), sample]));
    for (const sample of Array.isArray(result.samples) ? result.samples : []) {
      if (!samplesById.has(searchSampleId(sample))) samplesById.set(searchSampleId(sample), sample);
    }
    globalSearchSamples = [...samplesById.values()];
    globalSearchTotal = Number(result.total) || globalSearchSamples.length;
    globalSearchPage = Number(result.page) || page;
    globalSearchLastPage = Number(result.lastPage) || globalSearchPage;
    globalSearchWarning = result.warning || '';
    if (!append) {
      globalSearchCreators = Array.isArray(result.creators) ? result.creators : [];
      globalSearchCreatorsLoaded = true;
    }
    updateCatalogGenreOptions();
  } catch (error) {
    if (requestVersion !== globalSearchRequestVersion) return;
    globalSearchError = `A busca no WAVS falhou: ${error.message || 'erro desconhecido'}.`;
    globalSearchCreatorsLoaded = true;
  } finally {
    if (requestVersion === globalSearchRequestVersion) {
      globalSearchLoading = false;
      renderCatalog();
      renderCreatorSearchSuggestions();
    }
  }
}

function formatPortugueseNameList(names) {
  if (names.length < 2) return names[0] || '';
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

function handleStartupPackUpdates(packs) {
  const currentPacks = (Array.isArray(packs) ? packs : []).filter((pack) => pack?.id !== undefined);
  let previousSnapshot = null;
  try {
    previousSnapshot = JSON.parse(localStorage.getItem(startupPackSnapshotKey) || 'null');
  } catch {}

  const hasPreviousSnapshot = previousSnapshot?.version === 1 && Array.isArray(previousSnapshot.ids);
  const previousIds = new Set(hasPreviousSnapshot ? previousSnapshot.ids.map(String) : []);
  const isStartupCheck = !startupPackCheckHandled;
  const newlyPublished = isStartupCheck && hasPreviousSnapshot
    ? currentPacks.filter((pack) => !previousIds.has(String(pack.id)))
    : [];

  if (!isStartupCheck || !currentPacks.length) return;
  startupPackCheckHandled = true;
  const remember = () => {
    try {
      localStorage.setItem(startupPackSnapshotKey, JSON.stringify({
        version: 1,
        ids: currentPacks.map((pack) => String(pack.id))
      }));
    } catch {}
  };
  if (!newlyPublished.length) return remember();

  const creators = [...new Set(newlyPublished.map((pack) =>
    pack.user?.display || pack.user?.username || 'Um criador'
  ))];
  const creatorNames = creators.slice(0, 3);
  if (creators.length > creatorNames.length) creatorNames.push(`mais ${creators.length - creatorNames.length}`);
  const titles = newlyPublished.slice(0, 3).map((pack) => pack.title || 'Pack sem título');
  if (newlyPublished.length > titles.length) titles.push(`mais ${newlyPublished.length - titles.length}`);
  const titleList = formatPortugueseNameList(titles);
  const creatorList = formatPortugueseNameList(creatorNames);
  const message = creators.length === 1
    ? `${creatorList} postou ${newlyPublished.length === 1 ? 'um pack novo' : 'packs novos'}: ${titleList}`
    : `${creatorList} postaram packs novos: ${titleList}`;
  const firstPack = newlyPublished[0];
  pendingPackNotice = () => {
    remember();
    setDownloadStatus(message, true, { kind: 'release',
      heading: creatorList + (creators.length > 1 ? ' postaram packs novos' : newlyPublished.length > 1 ? ' postou packs novos' : ' postou um pack novo'),
      detail: titleList, title: firstPack.title || 'Pack novo', cover: catalogCoverUrl(firstPack) });
  };
  showPendingPackNotice();
}

async function loadNewPacks({ quiet = false } = {}) {
  if (catalogRefreshInFlight || catalogPageLoading) return;
  catalogRefreshInFlight = true;
  refreshCatalogButton.disabled = true;
  refreshCatalogButton.innerHTML = loadingIndicatorMarkup('Atualizando…', 'loading-indicator-compact');
  if (!quiet && canShowCatalogRefreshStatus()) {
    if (!catalogPacks.length) renderCatalog();
    else {
      catalogStatus.innerHTML = loadingIndicatorMarkup('Carregando packs novos do WAVS…');
      catalogStatus.setAttribute('aria-busy', 'true');
    }
  }
  try {
    const result = await window.wavsResolver.loadNewPacks();
    if (!result.ok) {
      if (canShowCatalogRefreshStatus()) {
        catalogStatus.textContent = catalogPacks.length
          ? `Não foi possível atualizar o catálogo; mantendo os packs carregados. ${result.message || ''}`.trim()
          : result.message || 'Não consegui carregar os packs novos.';
        catalogStatus.setAttribute('aria-busy', 'false');
      }
      return;
    }
    handleStartupPackUpdates(result.packs);
    const previousIds = new Set(catalogPacks.map((pack) => String(pack.id)));
    const addedCount = result.packs.filter((pack) => !previousIds.has(String(pack.id))).length;
    if (catalogPage > 1) {
      const refreshedIds = new Set(result.packs.map((pack) => String(pack.id)));
      catalogPacks = [...result.packs, ...catalogPacks.filter((pack) => !refreshedIds.has(String(pack.id)))];
    } else {
      catalogPacks = result.packs;
    }
    catalogPage = Math.max(catalogPage, Number(result.page) || 1);
    catalogLastPage = Number(result.lastPage) || catalogLastPage || catalogPage;
    catalogTotal = Number(result.total) || catalogPacks.length;
    catalogPageError = false;
    const refreshFirstPage = genreFilterId === 'all' && genreFilterPage === 1 && !genreFilterLoading;
    if (refreshFirstPage) {
      discoveryPacks = result.packs;
      genreFilterLastPage = catalogLastPage;
      genreFilterTotal = catalogTotal;
      genreFilterError = '';
    }
    updateCatalogGenreOptions();
    if ((!quiet || addedCount > 0) && canShowCatalogRefreshStatus() && (!quiet || appShell.scrollTop <= 2)) {
      renderCatalog();
    } else {
      renderHomeHighlights();
      if (addedCount > 0 && (!genreFilterId || refreshFirstPage)) catalogRenderPending = true;
    }
    const updatedAt = new Date();
    if (canShowCatalogRefreshStatus()) {
      catalogStatus.textContent = `${filteredCatalogPacks.length} de ${catalogTotal} packs · atualizado às ${updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${addedCount ? ` · ${addedCount} novo${addedCount === 1 ? '' : 's'}` : ''}`;
      catalogStatus.setAttribute('aria-busy', 'false');
    }
    lastCatalogRefreshAt = Date.now();
  } catch (error) {
    if (canShowCatalogRefreshStatus()) {
      catalogStatus.textContent = catalogPacks.length
        ? `Não foi possível atualizar o catálogo; mantendo os packs carregados. ${error.message || ''}`.trim()
        : error.message || 'Não consegui carregar os packs novos do WAVS.';
      catalogStatus.setAttribute('aria-busy', 'false');
    }
  } finally {
    catalogRefreshInFlight = false;
    if (!catalogPacks.length) renderHomeHighlights();
    if (!catalogPacks.length && !globalSearchMode && catalogView !== 'favorites' && !genreFilterLoading) {
      catalogList.replaceChildren();
    }
    refreshCatalogButton.disabled = false;
    refreshCatalogButton.textContent = '↻ Atualizar';
  }
}

function canShowCatalogRefreshStatus() {
  return catalogView !== 'favorites'
    && sidebarSection !== 'downloads'
    && !globalSearchMode
    && (!genreFilterId || (genreFilterId === 'all' && genreFilterPage === 1 && !genreFilterLoading))
    && !creatorProfile
    && !creatorProfileLoading
    && !creatorProfileError
    && !currentPack;
}

async function loadCatalogPage(page) {
  if (catalogRefreshInFlight || catalogPageLoading || page <= catalogPage || page > catalogLastPage) return false;
  const requestVersion = catalogRequestVersion;
  catalogPageLoading = true;
  catalogPageError = false;
  renderCatalog();
  try {
    const result = await window.wavsResolver.loadGenrePacks('all', page);
    if (requestVersion !== catalogRequestVersion) return;
    if (!result.ok) throw new Error(result.message || 'N\u00e3o consegui carregar mais packs do WAVS.');
    const existingIds = new Set(catalogPacks.map((pack) => String(pack.id)));
    const newPacks = result.packs.filter((pack) => pack?.id !== undefined && !existingIds.has(String(pack.id)));
    catalogPacks = [...catalogPacks, ...newPacks];
    const returnedPage = Number(result.page) || page;
    if (returnedPage < page || !result.packs.length) {
      catalogLastPage = catalogPage;
      return false;
    }
    catalogPage = returnedPage;
    catalogLastPage = Math.max(catalogPage, Number(result.lastPage) || catalogPage + 1);
    catalogTotal = Number(result.total) || catalogPacks.length;
    updateCatalogGenreOptions();
    return true;
  } catch (error) {
    if (requestVersion === catalogRequestVersion) catalogPageError = true;
    return false;
  } finally {
    if (requestVersion === catalogRequestVersion) {
      catalogPageLoading = false;
      renderCatalog();
    }
  }
}

async function loadDiscoveryPacks(filterId, filterName, page = 1, append = false, replacePage = false) {
  if (!append && !replacePage) {
    catalogRequestVersion += 1;
    catalogPageLoading = false;
    catalogPageError = false;
    discoveryPacks = [];
    genreFilterId = filterId;
    genreFilterName = filterName;
    genreFilterPage = 0;
    genreFilterLastPage = 0;
    genreFilterTotal = 0;
  }
  const requestVersion = catalogRequestVersion;
  genreFilterLoading = true;
  genreFilterError = '';
  renderCatalog();
  try {
    const result = await window.wavsResolver.loadGenrePacks(filterId, page);
    if (requestVersion !== catalogRequestVersion || genreFilterId !== filterId) return;
    if (!result.ok) throw new Error(result.message || `Não consegui carregar os packs de ${filterName}.`);
    if (replacePage && (Number(result.page) !== page || !result.packs.length)) throw new Error('Esta página do catálogo não está disponível.');
    if (append) {
      const existingIds = new Set(discoveryPacks.map((pack) => String(pack.id)));
      const newPacks = result.packs.filter((pack) => pack?.id !== undefined && !existingIds.has(String(pack.id)));
      discoveryPacks = [...discoveryPacks, ...newPacks];
      if (!newPacks.length) result.lastPage = result.page;
    } else {
      discoveryPacks = result.packs;
    }
    genreFilterPage = Number(result.page) || page;
    genreFilterLastPage = Number(result.lastPage) || genreFilterPage;
    genreFilterTotal = Number(result.total) || discoveryPacks.length;
    updateCatalogGenreOptions();
    return true;
  } catch (error) {
    if (requestVersion !== catalogRequestVersion || genreFilterId !== filterId) return;
    genreFilterError = error.message || (filterId === 'all'
      ? 'Não consegui carregar o catálogo completo.'
      : `Não consegui carregar os packs de ${filterName}.`);
    if (!append && !replacePage) discoveryPacks = [];
  } finally {
    if (requestVersion === catalogRequestVersion && genreFilterId === filterId) {
      genreFilterLoading = false;
      renderCatalog();
    }
  }
}

function clearPackView() {
  packRequestVersion += 1;
  destroyPackWaveforms();
  panel.setAttribute('aria-busy', 'false');
  stopBottomPlayer();
  panel.replaceChildren();
  panel.classList.add('hidden');
  document.body.classList.remove('pack-view-active');
  currentPack = null;
  setStatus('');
}

function resetCatalogFilters() {
  catalogRequestVersion += 1;
  catalogPageLoading = false;
  catalogPageError = false;
  globalSearchRequestVersion += 1;
  clearTimeout(globalSearchDebounce);
  catalogSearchInput.value = '';
  creatorProfileRequestVersion += 1;
  catalogGenreSelect.value = '';
  catalogSortSelect.value = 'newest';
  creatorProfile = null;
  creatorProfileLoading = false;
  creatorProfilePageLoading = false;
  creatorProfileError = '';
  creatorProfilePageError = '';
  creatorProfilePage = 1;
  creatorProfileLastPage = 1;
  visiblePackCount = 12;
  globalSearchPacks = [];
  globalSearchSamples = [];
  globalSearchMode = false;
  globalSearchLoading = false;
  globalSearchError = '';
  globalSearchWarning = '';
  globalSearchPage = 0;
  globalSearchLastPage = 0;
  globalSearchTotal = 0;
  globalSearchCreators = [];
  globalSearchCreatorsLoaded = false;
  creatorSuggestionsDismissed = true;
  creatorSearchSuggestions.classList.add('hidden');
  catalogSearchInput.setAttribute('aria-expanded', 'false');
  discoveryPacks = [];
  genreFilterLoading = false;
  genreFilterError = '';
  genreFilterId = '';
  genreFilterName = '';
  genreFilterPage = 0;
  genreFilterLastPage = 0;
  genreFilterTotal = 0;
  renderCreatorProfile();
  updateCatalogGenreOptions();
  if (catalogView === 'favorites') renderCatalog();
  else loadDiscoveryPacks('all', 'Todos os packs');
}

function updateCatalogNavigation() {
  const favoritesView = catalogView === 'favorites';
  const homeView = !favoritesView && sidebarSection === 'home';
  const downloadsActive = sidebarSection === 'downloads';
  const exploreView = !favoritesView && !homeView && !downloadsActive;
  document.body.classList.toggle('downloads-active', downloadsActive);
  downloadsView.classList.toggle('hidden', !downloadsActive);
  if (!downloadsActive && downloadPreviewKey) stopBottomPlayer();
  if (downloadsActive) renderDownloadQueue();
  downloadsNavigationButton.classList.toggle('is-active', downloadsActive);
  if (downloadsActive) downloadsNavigationButton.setAttribute('aria-current', 'page');
  else downloadsNavigationButton.removeAttribute('aria-current');
  homeNavigationButton.classList.toggle('is-active', homeView);
  exploreNavigationButton.classList.toggle('is-active', exploreView);
  favoritesNavigationButton.classList.toggle('is-active', favoritesView);
  homeView ? homeNavigationButton.setAttribute('aria-current', 'page') : homeNavigationButton.removeAttribute('aria-current');
  exploreView ? exploreNavigationButton.setAttribute('aria-current', 'page') : exploreNavigationButton.removeAttribute('aria-current');
  favoritesView ? favoritesNavigationButton.setAttribute('aria-current', 'page') : favoritesNavigationButton.removeAttribute('aria-current');
  positionSidebarMarker();
  updateFavoriteCount();
}

function setCatalogView(view) {
  catalogView = view === 'favorites' ? 'favorites' : 'explore';
  sidebarSection = view;
  if (history.state?.wavsResolverPackView || history.state?.wavsResolverCreatorView) history.replaceState(null, '', '#top');
  clearPackView();
  resetCatalogFilters();
  updateCatalogNavigation();
  updateBackButton();
  appShell.scrollTo({ top: 0, behavior: 'smooth' });
}

function returnToHome() {
  navigateBack();
}

function capturePreviousView() {
  if (creatorProfile?.creator) {
    const { id, username, display } = creatorProfile.creator;
    return {
      type: 'creator-profile',
      creator: { id, username, display },
      page: creatorProfilePage
    };
  }
  return {
    type: 'catalog',
    catalogView,
    sidebarSection,
    scrollY: appShell.scrollTop
  };
}

function navigateBack() {
  if (history.state?.wavsResolverPackView || history.state?.wavsResolverCreatorView) {
    history.back();
    return;
  }
  if (creatorProfile || creatorProfileLoading || creatorProfileError || currentPack) {
    clearPackView();
    closeCreatorProfile();
    appShell.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function navigateHome() {
  history.replaceState(null, '', '#top');
  creatorProfileRequestVersion += 1;
  closeCreatorProfile();
  clearPackView();
  catalogView = 'explore';
  sidebarSection = 'home';
  resetCatalogFilters();
  updateCatalogNavigation();
  homeNavigationButton.blur();
  appShell.scrollTo({ top: 0, behavior: 'smooth' });
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

backButton.addEventListener('click', navigateBack);

window.addEventListener('popstate', (event) => {
  updateBackButton();
  if (event.state?.wavsResolverPackView && event.state.packId) {
    openPackById(event.state.packId, true, false);
    return;
  }
  if (event.state?.wavsResolverCreatorView && event.state.creator?.id) {
    clearPackView();
    openCreatorProfile(event.state.creator, event.state.creatorPage || 1, false);
    return;
  }
  clearPackView();
  const previousView = event.state?.wavsResolverPreviousView;
  if (previousView?.type === 'creator-profile' && previousView.creator?.id) {
    openCreatorProfile(previousView.creator, previousView.page || 1, false);
    return;
  }
  if (previousView?.catalogView) {
    catalogView = previousView.catalogView;
    sidebarSection = previousView.sidebarSection || (catalogView === 'favorites' ? 'favorites' : 'explore');
    updateCatalogNavigation();
  }
  closeCreatorProfile();
  renderCatalog();
  requestAnimationFrame(() => appShell.scrollTo(0, Math.max(0, Number(previousView?.scrollY) || 0)));
});

function renderPendingPack(link, previousScrollTop) {
  const knownPack = findPackById(getPackIdFromLink(link));
  panel.innerHTML = pendingDetailMarkup({
    cover: knownPack ? catalogCoverUrl(knownPack) : '',
    title: knownPack?.title,
    label: 'Carregando pack e samples…'
  });
  panel.querySelector('.back-home-button')?.addEventListener('click', () => {
    if (history.state?.wavsResolverPackView) {
      navigateBack();
      return;
    }
    clearPackView();
    if (creatorProfile) renderCreatorProfile();
    appShell.scrollTop = previousScrollTop;
  });
}

function pendingDetailMarkup({ cover, title, label }) {
  const coverMarkup = cover
    ? '<img class="pack-cover" src="' + escapeHtml(cover) + '" alt="">'
    : '<div class="pack-cover pack-loading-art" aria-hidden="true"></div>';
  const titleMarkup = title ? '<h2 class="pack-title">' + escapeHtml(title) + '</h2>' : '';
  return '<div class="pack-navigation"><button class="back-home-button" type="button">Voltar</button></div>'
    + '<div class="pack-head pack-loading" role="status" aria-label="' + escapeHtml(label) + '">' + coverMarkup
    + '<div class="pack-info">' + titleMarkup + '<span class="loading-track pack-loading-track" aria-hidden="true"></span></div></div>';
}

async function openPack(link, scrollToPack = false, updateHistory = true, targetSample = null) {
  const keepPreview = Boolean(activePackPreviewId && getPackIdFromLink(link) === activePackPreviewId && bottomPlayerAudio.src);
  if (!keepPreview) stopPackHoverPreview();
  const requestVersion = ++packRequestVersion;
  const previousScrollTop = appShell.scrollTop;
  const previousView = history.state?.wavsResolverPackView
    ? history.state.wavsResolverPreviousView
    : capturePreviousView();
  if (creatorProfile) {
    creatorProfilePanel.classList.add('hidden');
    document.body.classList.remove('creator-profile-active');
  } else if (creatorProfileLoading || creatorProfileError) {
    closeCreatorProfile();
  }
  if (!keepPreview) stopBottomPlayer();
  destroyPackWaveforms();
  renderPendingPack(link, previousScrollTop);
  panel.setAttribute('aria-busy', 'true');
  panel.classList.remove('hidden');
  document.body.classList.add('pack-view-active');
  appShell.scrollTop = 0;
  setStatus('');
  try {
    const result = await window.wavsResolver.loadPack(link);
    if (requestVersion !== packRequestVersion) return;
    if (!result.ok) throw new Error(result.message || 'Não consegui carregar o pack.');
    if (updateHistory) {
      const packState = { wavsResolverPackView: true, packId: String(result.packId), wavsResolverScrollY: 0 };
      if (history.state?.wavsResolverPackView) {
        history.replaceState(packState, '', `#pack-${result.packId}`);
      } else {
        history.replaceState({ ...history.state, wavsResolverPreviousView: previousView, wavsResolverScrollY: previousScrollTop }, '');
        history.pushState(packState, '', `#pack-${result.packId}`);
      }
    }
    if (creatorProfile) closeCreatorProfile();
    updateBackButton();
    renderPack(result);
    panel.setAttribute('aria-busy', 'false');
    setStatus('');
    // Open newly selected packs at the top instead of inheriting the home
    // catalog's scroll offset. History restoration keeps its saved position.
    if (scrollToPack || updateHistory) {
      const restoreY = !updateHistory && history.state?.wavsResolverPackView
        ? Math.max(0, Number(history.state.wavsResolverScrollY) || 0)
        : 0;
      appShell.scrollTop = restoreY;
    }
    if (targetSample) revealSearchSample(targetSample);
  } catch (error) {
    if (requestVersion !== packRequestVersion) return;
    clearPackView();
    if (creatorProfile) renderCreatorProfile();
    appShell.scrollTop = previousScrollTop;
    const message = error.message || 'Não consegui carregar o pack.';
    setStatus(message);
    if (scrollToPack) catalogStatus.textContent = message;
  }
}

function getPackIdFromLink(link) {
  try { return new URL(link).pathname.match(/^\/packs\/(\d+)(?:\/|$)/)?.[1]; }
  catch { return null; }
}

function openPackById(packId, scrollToPack = false, updateHistory = true, targetSample = null) {
  return openPack('https://wavs.com/packs/' + packId, scrollToPack, updateHistory, targetSample);
}

function revealSearchSample(target) {
  const indexById = target.id == null ? -1 : filteredSamples.findIndex((sample) => String(sample.id) === String(target.id));
  const index = indexById >= 0 ? indexById
    : filteredSamples.findIndex((sample) => target.mp3 ? sample.mp3 === target.mp3 : sample.title === target.title);
  if (index < 0) {
    setStatus('A sample encontrada na busca não está mais disponível neste pack.');
    return;
  }
  const page = Math.floor(index / samplePageSize);
  if (currentSamplePage !== page) {
    currentSamplePage = page;
    renderSamplePage();
  }
  const row = panel.querySelectorAll('.sample-list .sample')[index % samplePageSize];
  if (!row) return;
  row.tabIndex = -1;
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: 'center' });
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

window.RealWaveform.setFetcher((url) => url.startsWith('blob:')
  ? fetch(url).then((response) => response.arrayBuffer())
  : window.wavsResolver.loadWaveformAudio(url));
document.addEventListener('preview-effects-source', (event) => {
  mountWaveform(bottomPlayerWaveform, event.detail);
  updateBottomPlayer();
});

function waveformColors() {
  const isLight = document.body.dataset.theme === 'light';
  return {
    played: isLight ? '#000000' : '#FFFFFF',
    idle: isLight ? 'rgba(65,65,65,.46)' : 'rgba(229,224,239,.48)'
  };
}

function mountWaveform(canvas, url, sampleIndex = null) {
  canvas.realWaveform?.destroy();
  canvas.classList.remove('waveform-unavailable', 'waveform-ready');
  canvas.classList.add('waveform-loading');
  canvas.removeAttribute('title');
  canvas.realWaveform = window.RealWaveform.create(canvas, url, {
    ...waveformColors(),
    bars: 360,
    barWidth: 2,
    gap: 1,
    root: sampleIndex === null ? null : appShell,
    onSeek(progress) {
      const duration = bottomPlayerAudio.duration;
      if ((sampleIndex !== null && activeSampleIndex !== sampleIndex) || !Number.isFinite(duration) || duration <= 0) return;
      bottomPlayerAudio.currentTime = progress * duration;
      updateBottomPlayer();
    },
    onLoad() {
      canvas.classList.remove('waveform-loading');
      canvas.classList.add('waveform-ready');
    },
    onError(error) {
      canvas.classList.remove('waveform-loading');
      canvas.classList.add('waveform-unavailable');
      canvas.title = error.message || 'O desenho da prévia está indisponível.';
    }
  });
}

function destroyPackWaveforms() {
  destroySampleWaveforms(panel);
}

function destroySampleWaveforms(container) {
  for (const canvas of container.querySelectorAll('.sample-waveform')) {
    canvas.realWaveform?.destroy();
    canvas.realWaveform = null;
  }
}

function setupSamplePlayers(samples) {
  for (const sample of samples) {
    const playButton = sample.querySelector('.sample-play');
    if (playButton) playButton.addEventListener('click', () => playSample(Number(playButton.dataset.sampleIndex)));
    const download = sample.querySelector('.sample-download');
    if (download) {
      download.disabled = Boolean(activePackDownload);
      download.addEventListener('click', () => downloadedUrls.has(downloadUrlKey(download.dataset.url))
        ? openSampleDirectory(download.dataset.url) : downloadSample(download));
    }
    const waveform = sample.querySelector('.sample-waveform');
    if (!waveform) continue;
    mountWaveform(waveform, waveform.dataset.url, Number(waveform.dataset.sampleIndex));
    waveform.addEventListener('keydown', (event) => {
      const sampleIndex = Number(waveform.dataset.sampleIndex);
      if (sampleIndex !== activeSampleIndex) return;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (bottomPlayerAudio.paused) playSample(sampleIndex);
        else bottomPlayerAudio.pause();
        return;
      }
      if (!Number.isFinite(bottomPlayerAudio.duration)
        || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Home') bottomPlayerAudio.currentTime = 0;
      else if (event.key === 'End') bottomPlayerAudio.currentTime = bottomPlayerAudio.duration;
      else bottomPlayerAudio.currentTime = Math.min(bottomPlayerAudio.duration, Math.max(0,
        bottomPlayerAudio.currentTime + (event.key === 'ArrowRight' ? 5 : -5)));
      updateBottomPlayer();
    });
  }
}

function playableSamples() {
  if (artistList.isConnected) return artistList.searchResults || [];
  return currentPack ? filteredSamples : sampleSearchList.searchResults || [];
}

function samplePlayerContainer() {
  if (artistList.isConnected) return artistList;
  return currentPack ? panel : sampleSearchList;
}

function findAdjacentPlayableSample(direction) {
  const samples = playableSamples();
  if (activeSampleIndex < 0) return -1;
  for (let index = activeSampleIndex + direction; index >= 0 && index < samples.length; index += direction) {
    if (samples[index]?.mp3) return index;
  }
  return -1;
}

function updateBottomPlayer() {
  const duration = Number.isFinite(bottomPlayerAudio.duration) ? bottomPlayerAudio.duration : 0;
  const progress = duration ? bottomPlayerAudio.currentTime / duration : 0;
  bottomPlayerWaveform.realWaveform?.setProgress(progress);
  const timeText = `${formatTime(bottomPlayerAudio.currentTime)} / ${formatTime(duration)}`;
  if (bottomPlayerTime.textContent !== timeText) bottomPlayerTime.textContent = timeText;
  const progressValue = String(Math.round(progress * 100));
  if (bottomPlayerWaveform.getAttribute('aria-valuenow') !== progressValue) {
    bottomPlayerWaveform.setAttribute('aria-valuenow', progressValue);
  }
  bottomPlayerToggle.classList.toggle('is-playing', !bottomPlayerAudio.paused);
  const playbackLabel = bottomPlayerAudio.paused ? 'Reproduzir prévia' : 'Pausar prévia';
  bottomPlayerToggle.setAttribute('aria-label', playbackLabel);
  bottomPlayerToggle.title = playbackLabel;
  bottomPlayerRepeat.classList.toggle('is-active', bottomPlayerAudio.loop);
  bottomPlayerRepeat.setAttribute('aria-pressed', String(bottomPlayerAudio.loop));
  bottomPlayerPrevious.disabled = downloadPreviewKey ? !adjacentDownload(-1) : Boolean(activePackPreviewId) || findAdjacentPlayableSample(-1) < 0;
  bottomPlayerNext.disabled = downloadPreviewKey ? !adjacentDownload(1) : Boolean(activePackPreviewId) || findAdjacentPlayableSample(1) < 0;
  if (activePackPreviewCard) {
    syncPackButton(activePackPreviewCard, !bottomPlayerAudio.paused);
  }
  const container = samplePlayerContainer();
  if (activePlayerRow && (!container.contains(activePlayerRow) ||
      Number(activePlayerRow.querySelector('.sample-play').dataset.sampleIndex) !== activeSampleIndex)) {
    activePlayerRow.classList.remove('sample-current');
    const button = activePlayerRow.querySelector('.sample-play');
    button.classList.remove('is-playing');
    button.setAttribute('aria-label', 'Reproduzir prévia');
    const wave = activePlayerRow.querySelector('.sample-waveform');
    if (wave) {
      wave.realWaveform?.setProgress(0);
      wave.setAttribute('aria-disabled', 'true');
      wave.setAttribute('aria-valuenow', '0');
      wave.tabIndex = -1;
    }
    activePlayerRow = null;
  }
  if (activeSampleIndex >= 0 && !activePlayerRow) {
    activePlayerRow = container.querySelector(`.sample-play[data-sample-index="${activeSampleIndex}"]`)?.closest('.sample');
  }
  if (activePlayerRow) {
    activePlayerRow.classList.add('sample-current');
    const button = activePlayerRow.querySelector('.sample-play');
    button.classList.toggle('is-playing', !bottomPlayerAudio.paused);
    button.setAttribute('aria-label', playbackLabel);
    const wave = activePlayerRow.querySelector('.sample-waveform');
    if (wave) {
      wave.setAttribute('aria-disabled', String(!duration));
      wave.tabIndex = duration ? 0 : -1;
      wave.setAttribute('aria-valuenow', progressValue);
      wave.realWaveform?.setProgress(progress);
    }
  }
  if (bottomPlayerAudio.paused) {
    cancelAnimationFrame(playerAnimationFrame);
    playerAnimationFrame = 0;
  } else if (!playerAnimationFrame) playerAnimationFrame = requestAnimationFrame(animatePlayerFrame);
}

let lastWaveformFrame = 0;
function animatePlayerFrame(timestamp) {
  playerAnimationFrame = 0;
  if (bottomPlayerAudio.paused || !bottomPlayerAudio.src || document.visibilityState !== 'visible') return;
  const duration = Number.isFinite(bottomPlayerAudio.duration) ? bottomPlayerAudio.duration : 0;
  const progress = duration ? bottomPlayerAudio.currentTime / duration : 0;
  if (timestamp - lastWaveformFrame < 30) {
    playerAnimationFrame = requestAnimationFrame(animatePlayerFrame);
    return;
  }
  lastWaveformFrame = timestamp;
  bottomPlayerWaveform.realWaveform?.setProgress(progress);
  const activePackWaveform = downloadPreviewKey
    ? currentDownloadRow?.querySelector('.download-waveform')
    : activePlayerRow?.querySelector('.sample-waveform');
  if (activePackWaveform) {
    activePackWaveform.realWaveform?.setProgress(progress);
    const value = String(Math.round(progress * 100));
    if (activePackWaveform.getAttribute('aria-valuenow') !== value) activePackWaveform.setAttribute('aria-valuenow', value);
  }
  const timeText = `${formatTime(bottomPlayerAudio.currentTime)} / ${formatTime(duration)}`;
  if (bottomPlayerTime.textContent !== timeText) bottomPlayerTime.textContent = timeText;
  const progressValue = String(Math.round(progress * 100));
  if (bottomPlayerWaveform.getAttribute('aria-valuenow') !== progressValue) {
    bottomPlayerWaveform.setAttribute('aria-valuenow', progressValue);
  }
  playerAnimationFrame = requestAnimationFrame(animatePlayerFrame);
}

function showBottomPlayer() {
  clearTimeout(bottomPlayerHideTimer);
  bottomPlayer.classList.remove('is-hiding', 'hidden');
  document.body.classList.add('player-active');
}

function stopBottomPlayer() {
  downloadPreviewRequest++;
  downloadPreviewKey = '';
  pendingSeek = null;
  selectDownloadRow(null);
  if (downloadPreviewBlob) URL.revokeObjectURL(downloadPreviewBlob);
  downloadPreviewBlob = '';
  ++packHoverRequestId;
  packHoverCard?.querySelector('.catalog-preview-button')?.removeAttribute('aria-busy');
  packHoverCard = null;
  syncPackButton(activePackPreviewCard, false);
  activePackPreviewCard = null;
  activePackPreviewId = null;
  bottomPlayerAudio.pause();
  bottomPlayerAudio.loop = false;
  bottomPlayerAudio.removeAttribute('src');
  window.PreviewTools.setTrack(null);
  bottomPlayerAudio.load();
  activeSampleIndex = -1;
  if (!bottomPlayer.classList.contains('hidden')) {
    clearTimeout(bottomPlayerHideTimer);
    bottomPlayer.classList.add('is-hiding');
    bottomPlayerHideTimer = setTimeout(() => {
      bottomPlayer.classList.add('hidden');
      bottomPlayer.classList.remove('is-hiding');
      document.body.classList.remove('player-active');
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 25 : 610);
  } else {
    document.body.classList.remove('player-active');
  }
  bottomPlayerDownload.classList.add('hidden');
  bottomPlayerWaveform.realWaveform?.destroy();
  bottomPlayerWaveform.realWaveform = null;
  bottomPlayerWaveform.getContext('2d')?.clearRect(0, 0, bottomPlayerWaveform.width, bottomPlayerWaveform.height);
  updateBottomPlayer();
}

async function playSample(index) {
  const sample = playableSamples()[index];
  const pack = sample?.pack?.id && artistList.isConnected ? sample.pack : currentPack?.pack || sample?.pack;
  if (!sample?.mp3 || !pack) return;
  stopPackHoverPreview();
  if (activeSampleIndex === index && !bottomPlayerAudio.paused) {
    bottomPlayerAudio.pause();
    return;
  }
  const isNewSample = activeSampleIndex !== index;
  activePackPreviewId = null;
  activeSampleIndex = index;
  showBottomPlayer();
  bottomPlayerTitle.textContent = sample.title || 'Prévia WAVS';
  bottomPlayerSubtitle.textContent = `${pack.title || 'Pack WAVS'} · ${sample.user_display || sample.user_username || pack.user?.display || pack.user?.username || 'Criador WAVS'}`;
  const cover = coverUrl(pack);
  bottomPlayerCover.classList.toggle('hidden', !cover);
  bottomPlayerCoverFallback.classList.toggle('hidden', Boolean(cover));
  if (cover) bottomPlayerCover.src = cover;
  animatePlayerCover(cover);
  bottomPlayerDownload.classList.remove('hidden');
  for (const [key, value] of Object.entries({
    organization: JSON.stringify(downloadDetails(pack, sample)),
    url: sample.mp3,
    title: sample.title || 'wavs-sample',
    tempo: sample.tempo || '',
    author: sample.user_display || sample.user_username || pack.user?.display || pack.user?.username || ''
  })) bottomPlayerDownload.dataset[key] = String(value);

  if (isNewSample || !window.PreviewTools.isTrack(sample.mp3)) {
    bottomPlayerAudio.pause();
    bottomPlayerAudio.src = sample.mp3;
    window.PreviewTools.setTrack(sample);
    bottomPlayerAudio.load();
    mountWaveform(bottomPlayerWaveform, sample.mp3);
  }
  updateBottomPlayer();
  try {
    await bottomPlayerAudio.play();
  } catch (error) {
    if (error.name === 'AbortError' || playableSamples()[activeSampleIndex] !== sample) return;
    setDownloadStatus(error.message || 'Não foi possível reproduzir esta prévia.');
  }
}

const sampleFilters = new Map();
let savedSamples = [];
try {
  const entries = JSON.parse(localStorage.getItem('wavs-saved-samples') || '[]');
  if (Array.isArray(entries)) savedSamples = entries.filter((entry) => entry?.key && /^\d+$/.test(entry.packId));
} catch {}
const sampleKey = (sample, pack) => String(pack.id) + ':' + String(sample.id ?? sample.mp3 ?? sample.title);

function updateFavoriteCount() {
  favoritesCount.textContent = String(favoritePacks.length + savedSamples.length);
  favoritesNavigationButton.setAttribute('aria-label', `Favoritos, ${favoritePacks.length} packs e ${savedSamples.length} samples`);
}

function renderSavedSamples() {
  const query = catalogSearchInput.value.trim().toLocaleLowerCase();
  const matches = savedSamples.filter(entry =>
    [entry.title, entry.packTitle, entry.user_display].some(value => value?.toLocaleLowerCase().includes(query)));
  const samples = matches.map(entry => ({
    ...entry, pack_id: entry.packId,
    pack: { id: entry.packId, title: entry.packTitle, user: { display: entry.packProducer }, genres: [entry.packGenre], thumb: entry.thumb || '' }
  }));
  document.querySelector('#sample-empty').hidden = true;
  renderSearchSamples(samples.map(sample => sample.pack), false, samples);
}

const sampleDragButton = '<button type="button" class="sample-drag" draggable="true" title="Arrastar MP3 para o FL Studio" aria-label="Arrastar MP3 para o FL Studio">⠿</button>';

function updateDownloadedSampleControls(key) {
  for (const list of [panel, sampleSearchList, artistList]) {
    for (const button of list.querySelectorAll('.sample-actions .sample-download[data-url]')) {
      const buttonKey = downloadUrlKey(button.dataset.url);
      if (key && buttonKey !== key) continue;
      if (!downloadedUrls.has(buttonKey)) {
        button.title = 'Baixar MP3';
        button.setAttribute('aria-label', button.title);
        button.querySelector('[aria-hidden]').textContent = '↓';
        button.querySelector('.sample-download-label').textContent = 'Baixar MP3';
        button.parentElement.querySelector('.sample-drag')?.remove();
        continue;
      }
      button.title = 'Mostrar arquivo na pasta';
      button.setAttribute('aria-label', button.title);
      button.querySelector('[aria-hidden]').textContent = '✓';
      button.querySelector('.sample-download-label').textContent = 'Baixado';
      if (!button.parentElement.querySelector('.sample-drag')) {
        button.insertAdjacentHTML('beforebegin', sampleDragButton);
      }
    }
  }
}

function renderSample(sample, pack, index, searchResult = false) {
  const details = sampleDetails(sample);
  const detailsMarkup = details.length
    ? details.map(({ label, value }) => searchResult
      ? `<span class="sample-detail"><span>${escapeHtml(label)}</span>${escapeHtml(value)}</span>`
      : `<button class="sample-detail" type="button" data-sample-filter="${escapeHtml(label)}" data-value="${escapeHtml(value)}" aria-pressed="${sampleFilters.get(label) === value}"><span>${escapeHtml(label)}</span>${escapeHtml(value)}</button>`).join('')
    : '<span class="sample-meta">BPM, tom e estilo indisponíveis</span>';
  const author = sample.user_display || sample.user_username || pack.user?.display || pack.user?.username || '';
  const cover = coverUrl(pack);
  const coverMarkup = cover
    ? `<img class="sample-cover" src="${escapeHtml(cover)}" alt="" width="46" height="46" loading="lazy" decoding="async">`
    : '<span class="sample-cover sample-cover-fallback" aria-hidden="true">W</span>';
  const coverControl = searchResult
    ? `<button class="search-sample-cover" type="button" data-open-search-sample="${index}" aria-label="Abrir pack: ${escapeHtml(pack.title || sample.title)}">${coverMarkup}</button>`
    : coverMarkup;
  const waveform = sample.mp3
     ? `<canvas class="sample-waveform waveform-loading" data-url="${escapeHtml(sample.mp3)}" data-sample-index="${index}" role="slider" aria-label="Posição da prévia da sample" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-disabled="true" tabindex="-1"></canvas>`
    : '<span class="sample-waveform-empty">Sem prévia</span>';
  const downloaded = sample.mp3 && downloadedUrls.has(downloadUrlKey(sample.mp3));
  if (downloaded && cover) saveDownloadCover(downloadUrlKey(sample.mp3), cover);
  const saved = savedSamples.some((entry) => entry.key === sampleKey(sample, pack));
  const player = sample.mp3
    ? `<button class="sample-download" type="button" data-url="${escapeHtml(sample.mp3)}" data-title="${escapeHtml(sample.title)}" data-tempo="${escapeHtml(sample.tempo || '')}" data-organization="${escapeHtml(JSON.stringify(downloadDetails(pack, sample)))}" data-author="${escapeHtml(author)}" title="${downloaded ? 'Mostrar arquivo na pasta' : 'Baixar MP3'}" aria-label="${downloaded ? 'Mostrar arquivo na pasta' : 'Baixar MP3'}"><span aria-hidden="true">${downloaded ? '✓' : '↓'}</span><span class="sample-download-label">${downloaded ? 'Baixado' : 'Baixar MP3'}</span></button>`
    : '<span class="sample-meta">Prévia indisponível</span>';
  const isCurrent = index === activeSampleIndex && searchResult === !currentPack;
  const isPlaying = isCurrent && !bottomPlayerAudio.paused;
  const packLink = searchResult
    ? `<button class="search-sample-pack" type="button" data-open-search-sample="${index}" title="Abrir sample no pack">${escapeHtml(pack.title || 'Abrir pack')} ↗</button>`
    : '';
  return `<article class="sample${isCurrent ? ' sample-current' : ''}"><button class="sample-play${isPlaying ? ' is-playing' : ''}" type="button" data-sample-index="${index}" aria-label="${isPlaying ? 'Pausar prévia' : 'Reproduzir prévia'}" ${sample.mp3 ? '' : 'disabled'}><svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg><svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></button>${coverControl}<div class="sample-waveform-wrap">${waveform}</div><div class="sample-content"><div class="sample-title" title="${escapeHtml(sample.title)}">${escapeHtml(sample.title)}</div>${packLink}<div class="sample-details">${detailsMarkup}</div></div><div class="sample-actions"><button type="button" class="sample-favorite" data-save-sample="${index}" aria-pressed="${saved}" aria-label="Salvar sample" title="Salvar sample">${saved ? '♥' : '♡'}</button>${downloaded ? sampleDragButton : ''}${player}</div></article>`;
}

function renderSamplePage() {
  destroyPackWaveforms();
  if (!currentPack) return;
  const start = currentSamplePage * samplePageSize;
  const end = Math.min(start + samplePageSize, filteredSamples.length);
  const sampleList = panel.querySelector('.sample-list');
  const pageSamples = filteredSamples.slice(start, end);
  sampleList.innerHTML = pageSamples.map((sample, offset) => renderSample(sample, currentPack.pack, start + offset)).join('');
  setupSamplePlayers([...sampleList.querySelectorAll('.sample')]);
  if (activeSampleIndex >= 0) updateBottomPlayer();
  const pageCount = Math.ceil(filteredSamples.length / samplePageSize);
  const pagination = panel.querySelector('#samples-pagination');
  pagination.classList.toggle('hidden', pageCount <= 1);
  panel.querySelector('#samples-previous').disabled = currentSamplePage <= 0;
  panel.querySelector('#samples-next').disabled = currentSamplePage >= pageCount - 1;
  panel.querySelector('#samples-page-status').textContent = `${currentSamplePage + 1} / ${pageCount}`;
}

function changeSamplePage(delta) {
  const pageCount = Math.ceil(filteredSamples.length / samplePageSize);
  const page = Math.min(pageCount - 1, Math.max(0, currentSamplePage + delta));
  if (!pageCount || page === currentSamplePage) return;
  currentSamplePage = page;
  renderSamplePage();
  const toolbar = panel.querySelector('.sample-toolbar');
  const top = appShell.scrollTop + toolbar.getBoundingClientRect().top - appShell.getBoundingClientRect().top - 12;
  appShell.scrollTo({ top, behavior: 'instant' });
}

function filterPackSamples() {
  if (!currentPack) return;
  const query = sampleSearchInput.value.trim().toLocaleLowerCase();
  const sampleList = panel.querySelector('.sample-list');
  currentSamplePage = 0;
  destroyPackWaveforms();
  if (activeSampleIndex >= 0) stopBottomPlayer();
  sampleList.replaceChildren();
  filteredSamples = currentPack.samples.filter((sample) => {
    const title = String(sample.title || '').toLocaleLowerCase();
    return (!query || title.includes(query))
      && [...sampleFilters].every(([label, value]) => sampleDetails(sample).some((detail) => detail.label === label && detail.value === value));
  });
  const filterSummary = [...sampleFilters].map(([label, value]) => label + ' ' + value).join(' · ');
  panel.querySelector('.sample-clear-filters').classList.toggle('hidden', !filterSummary);
  sampleFilterStatus.textContent = `${filteredSamples.length} de ${currentPack.samples.length} samples${filterSummary ? ' · ' + filterSummary : ''}`;
  if (filteredSamples.length === 0) {
    sampleList.innerHTML = '<p class="sample-empty">Nenhuma sample combina com esses filtros.</p>';
    panel.querySelector('#samples-pagination').classList.add('hidden');
    return;
  }
  renderSamplePage();
}

function renderPack(result) {
  const pack = result.pack;
  currentPack = result;
  for (const sample of result.samples) {
    if (sample.mp3 && downloadedUrls.has(downloadUrlKey(sample.mp3))) saveDownloadCover(downloadUrlKey(sample.mp3), coverUrl(pack));
  }
  sampleFilters.clear();
  currentSamplePage = 0;
  const cover = coverUrl(pack);
  const creator = pack.user || {};
  const description = plainDescription(pack.description);
  const descriptionExcerpt = description.match(/^.{1,180}(?=\s|$)/u)?.[0] || description.split(' ', 1)[0];
  const descriptionCanExpand = descriptionExcerpt.length < description.length;
  const releaseDate = formatPackDate(pack);
  const genres = (pack.genres || []).map((genre) => typeof genre === 'string' ? genre : genre?.title).filter(Boolean);
  const saved = favoritePacks.some((favorite) => String(favorite.id) === String(pack.id));
  panel.innerHTML = `<div class="pack-navigation"><button id="back-home" class="back-home-button" type="button">Voltar</button></div><div class="pack-head">${cover ? `<img class="pack-cover" src="${escapeHtml(cover)}" alt="Capa de ${escapeHtml(pack.title)}">` : '<div class="pack-cover"></div>'}<div class="pack-info"><button class="pack-creator" type="button" data-creator-id="${escapeHtml(creator.id ?? '')}" data-creator-username="${escapeHtml(creator.username ?? '')}" data-creator-display="${escapeHtml(creator.display || creator.username || 'Criador WAVS')}">${escapeHtml(creator.display || creator.username || 'Criador WAVS')}</button><h2 class="pack-title">${escapeHtml(pack.title)}</h2><p id="pack-description" class="pack-description">${escapeHtml(descriptionCanExpand ? descriptionExcerpt + '…' : description)}</p>${descriptionCanExpand ? '<button class="pack-description-toggle" type="button" aria-expanded="false" aria-controls="pack-description">Ver mais</button>' : ''}<div class="chips">${genres.map((genre) => `<span class="chip">${escapeHtml(genre)}</span>`).join('')}${pack.is_free ? '<span class="chip">Gratuito</span>' : ''}</div>${releaseDate ? `<p class="pack-release-date">Lançado em ${escapeHtml(releaseDate)}</p>` : ''}<div class="pack-actions"><span class="sample-count">${Number(result.sampleCount || result.samples.length)} samples</span><button class="back-home-button pack-favorite${saved ? ' is-saved' : ''}" type="button" aria-pressed="${saved}">${saved ? '♥ Pack salvo' : '♡ Salvar pack'}</button></div></div></div><div class="samples-head"><span>Samples do pack</span><button class="density-toggle" type="button" aria-pressed="${document.body.classList.contains('compact-samples')}">Compacto</button></div><div class="sample-toolbar"><label class="sample-search"><span aria-hidden="true">⌕</span><input id="sample-search" type="search" placeholder="Buscar por nome…" autocomplete="off" aria-label="Buscar samples por nome"></label><div class="sample-filter-summary"><span id="sample-filter-status" class="sample-filter-status"></span><button type="button" class="clear-filters sample-clear-filters hidden">Limpar filtros</button></div></div><div class="sample-list"></div><nav id="samples-pagination" class="samples-pagination hidden" aria-label="Paginação das samples"><button id="samples-previous" type="button" aria-label="Página anterior">← Anterior</button><span id="samples-page-status"></span><button id="samples-next" type="button" aria-label="Próxima página">Próxima →</button></nav>`;
  panel.classList.remove('hidden');
  const packBackButton = panel.querySelector('#back-home');
  packBackButton.addEventListener('click', returnToHome);
  panel.querySelector('.pack-description-toggle')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    const expanded = button.getAttribute('aria-expanded') === 'true';
    panel.querySelector('#pack-description').textContent = expanded ? descriptionExcerpt + '…' : description;
    button.setAttribute('aria-expanded', String(!expanded));
    button.textContent = expanded ? 'Ver mais' : 'Ver menos';
  });
  const packActions = panel.querySelector('.pack-actions');
  const packDownloadButton = document.createElement('button');
  packDownloadButton.className = 'sample-download pack-download';
  packDownloadButton.type = 'button';
  packDownloadButton.textContent = activePackDownload ? 'Download em andamento' : 'Baixar pack';
  packDownloadButton.disabled = Boolean(activePackDownload) || !result.samples.some((sample) => sample?.mp3);
  packDownloadButton.dataset.loading = String(Boolean(activePackDownload));
  packDownloadButton.setAttribute('aria-label', `Baixar todas as prévias MP3 de ${pack.title}`);
  packDownloadButton.title = 'Baixar as prévias disponíveis em uma pasta com o nome do pack';
  packDownloadButton.addEventListener('click', () => downloadEntirePack(packDownloadButton));
  packActions.insertBefore(packDownloadButton, panel.querySelector('.pack-favorite'));
  panel.querySelector('.pack-favorite').addEventListener('click', () => toggleFavoritePack(pack.id));
  panel.querySelector('.pack-creator').addEventListener('click', (event) => {
    const button = event.currentTarget;
    openCreatorProfile({
      id: button.dataset.creatorId,
      username: button.dataset.creatorUsername,
      display: button.dataset.creatorDisplay
    });
  });
  panel.querySelector('#samples-previous').addEventListener('click', () => changeSamplePage(-1));
  panel.querySelector('#samples-next').addEventListener('click', () => changeSamplePage(1));
  sampleSearchInput = panel.querySelector('#sample-search');
  sampleFilterStatus = panel.querySelector('#sample-filter-status');
  sampleSearchInput.addEventListener('input', filterPackSamples);
  panel.querySelector('.sample-clear-filters').addEventListener('click', () => { sampleFilters.clear(); filterPackSamples(); });
  filterPackSamples();
}

panel.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-sample-filter]');
  if (chip) {
    const { sampleFilter, value } = chip.dataset;
    if (sampleFilters.get(sampleFilter) === value) sampleFilters.delete(sampleFilter);
    else sampleFilters.set(sampleFilter, value);
    filterPackSamples();
    return;
  }
});

sampleSearchList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-open-search-sample]');
  const sample = button && sampleSearchList.searchResults[Number(button.dataset.openSearchSample)];
  if (sample) void openPackById(sample.pack.id, true, true, sample);
});

function handleSampleActions(event) {
  const drag = event.target.closest('.sample-drag');
  if (drag) { void openSampleDirectory(drag.closest('.sample-actions').querySelector('.sample-download').dataset.url); return; }
  const favorite = event.target.closest('[data-save-sample]');
  if (!favorite) return;
  const sample = playableSamples()[Number(favorite.dataset.saveSample)];
  const pack = sample?.pack?.id && artistList.isConnected ? sample.pack : currentPack?.pack || sample?.pack;
  if (!sample || !pack) return;
  const key = sampleKey(sample, pack);
  const exists = savedSamples.some((entry) => entry.key === key);
  savedSamples = exists ? savedSamples.filter((entry) => entry.key !== key) : [
    ...savedSamples, {
      key, id: sample.id, title: sample.title, mp3: sample.mp3,
      packId: String(pack.id), packTitle: pack.title, packProducer: downloadDetails(pack, sample).producer, packGenre: downloadDetails(pack, sample).genre, thumb: coverUrl(pack),
      tempo: sample.tempo, key_value: sample.key_value, key_is_minor: sample.key_is_minor,
      genres: sampleDetails(sample).filter(detail => detail.label === 'Estilo').map(detail => detail.value),
      user_display: sample.user_display || sample.user_username || pack.user?.display || pack.user?.username
    }
  ];
  try { localStorage.setItem('wavs-saved-samples', JSON.stringify(savedSamples)); }
  catch { setStatus('Não foi possível guardar as samples salvas neste computador.'); }
  favorite.setAttribute('aria-pressed', String(!exists));
  favorite.textContent = exists ? '♡' : '♥';
  updateFavoriteCount();
  if (artistList.isConnected) return;
  if (catalogView === 'favorites') renderCatalog();
  else if (currentPack) refreshSearchSampleRows();
}

function dragSample(event) {
  const handle = event.target.closest('.sample-drag');
  if (!handle) return;
  event.preventDefault();
  const url = handle.closest('.sample-actions').querySelector('.sample-download').dataset.url;
  window.wavsResolver.dragDownloadedSample(downloadUrlKey(url));
}

for (const list of [panel, sampleSearchList, artistList]) {
  list.addEventListener('click', handleSampleActions);
  list.addEventListener('dragstart', dragSample);
}

const downloadedUrls = new Set();
function downloadUrlKey(url) {
  try { const parsed = new URL(url); parsed.hash = ''; return parsed.href; }
  catch { return url; }
}
async function openSampleDirectory(url) {
  try {
    const key = url ? downloadUrlKey(url) : undefined;
    const { error, missing } = await window.wavsResolver.openSampleDirectory(key);
    if (missing && key) {
      removeUnavailableDownload(key);
      renderDownloadQueue();
    }
    if (error) setStatus(error);
  } catch (error) { setStatus(error.message); }
}
document.querySelector('#open-sample-directory').addEventListener('click', () => openSampleDirectory());
const downloadQueueList = document.querySelector('#download-queue-list');
const downloadQueueEmpty = document.querySelector('#download-queue-empty');
const downloadQueueSearch = document.querySelector('#download-queue-search');
const downloadQueueSort = document.querySelector('#download-queue-sort');
const downloadDateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const downloadNameSort = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
const downloadPlayIcon = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2.5v11l9-5.5z"/></svg>';
const downloadQueue = new Map();
const downloadsByUrl = new Map();
let nextDownloadQueueId = 0;

function downloadBpm(entry) {
  const plausible = (value) => Number(value) >= 40 && Number(value) <= 300;
  const filename = (entry.filename || '').replace(/\.[^.]+$/, '');
  const title = entry.title.replace(/\.[^.]+$/, '');
  for (const name of [filename, title]) {
    const explicit = [...name.matchAll(/(?<!\d)(\d{2,3})\s*bpm(?![\p{L}\p{N}])/giu)].find((match) => plausible(match[1]));
    if (explicit) return Number(explicit[1]);
  }
  if (plausible(entry.args?.[2])) return Number(entry.args[2]);
  const name = title || filename.split(' - ')[0];
  const standalone = [...name.matchAll(/(?:^|[\s_-])(\d{2,3})(?=$|[\s_-])/g)].findLast((match) => plausible(match[1]));
  return standalone ? Number(standalone[1]) : null;
}

function downloadSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  const unit = bytes >= 1024 ** 2 ? [1024 ** 2, 'MB'] : bytes >= 1024 ? [1024, 'KB'] : [1, 'B'];
  return `${(bytes / unit[0]).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit[1]}`;
}

function saveDownloadCover(key, cover) {
  if (!cover?.startsWith('https://')) return;
  try { localStorage.setItem('wavs-download-cover:' + key, cover); } catch {}
}

function downloadCover(key) {
  try {
    const cover = localStorage.getItem('wavs-download-cover:' + key);
    if (cover?.startsWith('https://')) return cover;
  } catch {}
  return savedSamples.find(sample => sample.mp3 === key)?.thumb || '';
}

let visibleDownloads = [];
function adjacentDownload(direction) {
  const index = visibleDownloads.findIndex(entry => entry.key === downloadPreviewKey);
  return index < 0 ? null : visibleDownloads[index + direction];
}

function renderDownloadQueue() {
  if (downloadsView.classList.contains('hidden')) return;
  const query = downloadQueueSearch.value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const compareRecent = (a, b) => (b.downloadedAt || b.startedAt || 0) - (a.downloadedAt || a.startedAt || 0) || b.id - a.id;
  const entries = [...downloadQueue.values()]
    .filter((entry) => [entry.title, entry.filename].some((value) => value?.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').includes(query)))
    .map((entry) => ({ entry, bpm: downloadBpm(entry) }))
    .sort((a, b) => {
      if (downloadQueueSort.value === 'name') return downloadNameSort.compare(a.entry.title, b.entry.title) || compareRecent(a.entry, b.entry);
      if (downloadQueueSort.value === 'bpm') return (a.bpm ?? Infinity) - (b.bpm ?? Infinity) || compareRecent(a.entry, b.entry);
      return compareRecent(a.entry, b.entry);
    });
  visibleDownloads = entries.map(item => item.entry).filter(entry => ['completed', 'existing'].includes(entry.state));
  if (downloadPreviewKey) updateBottomPlayer();
  document.getElementById('download-count').textContent = query
    ? entries.length + ' de ' + downloadQueue.size : String(entries.length);
  downloadQueueEmpty.classList.toggle('hidden', entries.length > 0);
  downloadQueueEmpty.textContent = downloadQueue.size ? 'Nenhum download corresponde à busca.' : 'Nenhum download ainda. As prévias que você baixar aparecem aqui.';
  // Keep the canvas, keyboard focus and decoded audio for rows that still match.
  const previous = new Map([...downloadQueueList.children].map(row => [Number(row.dataset.downloadEntry), row]));
  const template = document.createElement('template');
  let cursor = downloadQueueList.firstElementChild;
  for (const { entry, bpm } of entries) {
    const old = previous.get(entry.id);
    if (old && old.downloadState === entry.state && ['completed', 'existing'].includes(entry.state)) {
      previous.delete(entry.id);
      if (old !== cursor) downloadQueueList.insertBefore(old, cursor);
      else cursor = cursor.nextElementSibling;
      continue;
    }
    const detail = entry.state === 'active' && entry.total
      ? 'Baixando · ' + Math.floor(100 * entry.received / entry.total) + '%'
      : ({ active: 'Baixando…', completed: 'Concluído', existing: 'Já existe na pasta', cancelled: 'Cancelado', failed: 'Falhou' })[entry.state];
    const message = entry.message ? ' · ' + entry.message : '';
    const ready = ['completed', 'existing'].includes(entry.state);
    const cover = ready && downloadCover(entry.key);
    const art = cover
      ? `<img class="sample-cover" src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async">`
      : '<span class="sample-cover sample-cover-fallback" aria-hidden="true">W</span>';
    const actions = ready
      ? `<button type="button" class="destination-button download-list-play" title="Ouvir prévia" aria-label="Ouvir prévia" data-preview-download="${entry.id}">${downloadPlayIcon}<span class="download-pause" aria-hidden="true">Ⅱ</span></button>${art}<canvas class="download-waveform" role="slider" aria-label="Posição da prévia" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"></canvas><button type="button" class="destination-button download-list-folder" data-show-download="${entry.id}">Mostrar na pasta</button>`
      : entry.state === 'failed' || entry.state === 'cancelled'
        ? `<button class="destination-button download-list-folder" type="button" data-retry-download="${entry.id}">Tentar novamente</button>` : '';
    const metadata = [downloadSize(entry.size), entry.downloadedAt > 0 ? downloadDateFormat.format(entry.downloadedAt) : '', bpm ? `${bpm} BPM` : ''].filter(Boolean);
    const drag = ready ? `<button class="download-list-drag" type="button" draggable="true" data-drag-download="${entry.id}" aria-label="Arrastar arquivo" title="Arrastar para o FL Studio ou uma pasta">⠿</button>` : '';
    const progress = entry.state === 'active' && entry.total ? '<progress aria-label="Progresso do download" max="' + entry.total + '" value="' + entry.received + '"></progress>' : '';
    template.innerHTML = `<li class="download-queue-row${ready ? ' can-preview' : ''}" data-download-entry="${entry.id}">${actions}<div class="download-list-info">
      <div class="download-list-name"><strong>${escapeHtml(entry.title)}</strong>${drag}</div>
      <span class="download-list-status">${escapeHtml(detail + message)}</span>
      ${metadata.length ? `<span class="download-list-meta">${escapeHtml(metadata.join(' · '))}</span>` : ''}${progress}</div></li>`;
    const row = template.content.firstElementChild;
    row.downloadState = entry.state;
    downloadQueueList.insertBefore(row, cursor);
  }
  for (const row of previous.values()) {
    row.querySelector('.download-waveform')?.realWaveform?.destroy();
    row.remove();
  }
  mountDownloadWaves();
}
downloadQueueSearch.addEventListener('input', renderDownloadQueue);
downloadQueueSort.addEventListener('change', renderDownloadQueue);

function finishQueuedDownload(entry, state, message = '') {
  entry.state = state;
  entry.message = message;
  if (state === 'completed' || state === 'existing') {
    downloadedUrls.add(entry.key);
    saveDownloadCover(entry.key, entry.cover);
    updateDownloadedSampleControls(entry.key);
    for (const old of downloadQueue.values()) {
      if (old.key === entry.key && old.id !== entry.id) downloadQueue.delete(old.id);
    }
  }
  downloadsByUrl.delete(entry.key);
  renderDownloadQueue();
}

async function requestQueuedDownload(url, title, tempo, author, folder = '', retry = null, cover = '') {
  let key = url;
  try {
    const normalized = new URL(url);
    normalized.hash = '';
    key = normalized.href;
  } catch {}
  if (downloadsByUrl.has(key)) return { status: 'already-exists', alreadyInProgress: true };
  const entry = retry || { id: ++nextDownloadQueueId, key, cover, title: title || 'Prévia WAVS', args: [url, title, tempo, author, folder] };
  Object.assign(entry, { state: 'active', message: '', received: 0, total: 0, startedAt: Date.now() });
  downloadQueue.set(entry.id, entry);
  downloadsByUrl.set(key, entry);
  renderDownloadQueue();
  try {
    const result = await window.wavsResolver.downloadSamplePreview(url, title, tempo, author, folder);
    if (result.status !== 'started') {
      if (result.alreadyInProgress) {
        downloadsByUrl.delete(key);
        if (retry) finishQueuedDownload(entry, 'failed', 'Já há um download em andamento.');
        else downloadQueue.delete(entry.id);
        renderDownloadQueue();
      } else {
        if (result.metadata) Object.assign(entry, result.metadata);
        finishQueuedDownload(entry, result.status === 'already-exists' ? 'existing' : 'failed', result.message);
      }
    }
    return result;
  } catch (error) {
    finishQueuedDownload(entry, 'failed', error.message);
    throw error;
  }
}

const downloadPreview = bottomPlayerAudio;
let downloadPreviewRequest = 0;
let downloadPreviewKey = '';
let downloadPreviewBlob = '';

let currentDownloadRow;
let pendingSeek = null;

function syncDownloadPlayback() {
  if (!currentDownloadRow || !downloadPreviewKey) return;
  const playing = !downloadPreview.paused;
  currentDownloadRow.classList.toggle('is-playing', playing);
  const button = currentDownloadRow.querySelector('[data-preview-download]');
  button.title = playing ? 'Pausar prévia' : 'Ouvir prévia';
  button.setAttribute('aria-label', button.title);
  const wave = currentDownloadRow.querySelector('.download-waveform');
  const progress = downloadPreview.currentTime / downloadPreview.duration || 0;
  wave.realWaveform?.setProgress(progress);
  wave.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}

function selectDownloadRow(row) {
  if (currentDownloadRow && currentDownloadRow !== row) {
    currentDownloadRow.classList.remove('is-playing');
    const button = currentDownloadRow.querySelector('[data-preview-download]');
    button.title = 'Ouvir prévia';
    button.setAttribute('aria-label', button.title);
    const wave = currentDownloadRow.querySelector('.download-waveform');
    wave.realWaveform?.setProgress(0);
    wave.setAttribute('aria-valuenow', '0');
  }
  currentDownloadRow = row;
  syncDownloadPlayback();
}

function mountDownloadWaves() {
  currentDownloadRow = null;
  for (const canvas of downloadQueueList.querySelectorAll('.download-waveform')) {
    const row = canvas.closest('[data-download-entry]');
    const entry = downloadQueue.get(Number(row.dataset.downloadEntry));
    if (canvas.realWaveform) {
      if (entry.key === downloadPreviewKey) selectDownloadRow(row);
      continue;
    }
    row.querySelector('strong').title = row.querySelector('strong').textContent;
    const seek = fraction => {
      if (entry.key !== downloadPreviewKey || !downloadPreview.duration) {
        void playDownloadedPreview(entry, fraction);
      } else {
        pendingSeek = null;
        downloadPreview.currentTime = downloadPreview.duration * fraction;
      }
    };
    canvas.realWaveform = window.RealWaveform.create(canvas, entry.key, {
      ...waveformColors(), bars: 360, barWidth: 2, gap: 1, root: appShell,
      async loadAudio(url) {
        const bytes = await window.wavsResolver.readDownloadedPreview(url);
        return bytes?.byteLength ? bytes : window.wavsResolver.loadWaveformAudio(url);
      },
      onSeek: seek,
      onError: () => { canvas.title = 'Onda indisponível. Use o botão de reprodução.'; }
    });
    canvas.addEventListener('keydown', event => {
      const value = Number(canvas.getAttribute('aria-valuenow')) / 100;
      const positions = { Home: 0, End: 1, ArrowLeft: Math.max(0, value - .05), ArrowRight: Math.min(1, value + .05) };
      if (!Object.hasOwn(positions, event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      seek(positions[event.key]);
    });
    if (entry.key === downloadPreviewKey) selectDownloadRow(row);
  }
}

for (const event of ['play', 'pause', 'seeked', 'ended']) {
  downloadPreview.addEventListener(event, syncDownloadPlayback);
}
downloadPreview.addEventListener('loadedmetadata', () => {
  if (pendingSeek !== null && Number.isFinite(downloadPreview.duration)) {
    downloadPreview.currentTime = pendingSeek * downloadPreview.duration;
    pendingSeek = null;
  }
});

async function playDownloadedPreview(entry, fraction = null) {
  if (!entry) return;
  if (downloadPreviewKey === entry.key && !downloadPreview.paused && fraction === null) {
    downloadPreview.pause();
    return;
  }
  const switching = downloadPreviewKey !== entry.key;
  if (switching) stopBottomPlayer();
  pendingSeek = fraction;
  const request = ++downloadPreviewRequest;
  if (switching) {
    let bytes;
    try { bytes = await window.wavsResolver.readDownloadedPreview(entry.key); } catch { /* Use the online preview if the local file is unavailable. */ }
    if (request !== downloadPreviewRequest || downloadsView.classList.contains('hidden')) return;
    if (bytes?.byteLength) downloadPreviewBlob = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
    const source = downloadPreviewBlob || entry.key;
    downloadPreviewKey = entry.key;
    bottomPlayerTitle.textContent = entry.title;
    bottomPlayerSubtitle.textContent = [downloadPreviewBlob ? 'Downloads' : 'Prévia online', downloadBpm(entry) && downloadBpm(entry) + ' BPM'].filter(Boolean).join(' · ');
    const cover = downloadCover(entry.key);
    bottomPlayerCover.classList.toggle('hidden', !cover);
    bottomPlayerCoverFallback.classList.toggle('hidden', Boolean(cover));
    if (cover) bottomPlayerCover.src = cover;
    animatePlayerCover(cover);
    downloadPreview.src = source;
    window.PreviewTools.setTrack({ mp3: source, tempo: downloadBpm(entry) });
    downloadPreview.load();
    mountWaveform(bottomPlayerWaveform, source);
    showBottomPlayer();
    updateBottomPlayer();
  }
  selectDownloadRow(downloadQueueList.querySelector('[data-download-entry="' + entry.id + '"]'));
  try { await downloadPreview.play(); } catch (error) {
    if (request !== downloadPreviewRequest) return;
    if (error.name !== 'AbortError') setDownloadStatus('Não consegui reproduzir esta prévia.');
  }
}
downloadQueueList.addEventListener('dragstart', (event) => {
  const handle = event.target.closest('[data-drag-download]');
  if (!handle) return;
  event.preventDefault();
  const entry = downloadQueue.get(Number(handle.dataset.dragDownload));
  if (entry) window.wavsResolver.dragDownloadedSample(entry.key);
});
downloadQueueList.addEventListener('click', (event) => {
  const show = event.target.closest('[data-show-download]');
  const preview = event.target.closest('[data-preview-download]');
  if (show) { void openSampleDirectory(downloadQueue.get(Number(show.dataset.showDownload))?.key); return; }
  if (preview) {
    const entry = downloadQueue.get(Number(preview.dataset.previewDownload));
    if (!entry) return;
    void playDownloadedPreview(entry);
    return;
  }
  const button = event.target.closest('[data-retry-download]');
  if (!button) return;
  const entry = downloadQueue.get(Number(button.dataset.retryDownload));
  if (!entry || !['failed', 'cancelled'].includes(entry.state)) return;
  if (activePackDownload || sampleDestinationPickerOpen || downloadsByUrl.has(entry.key)) {
    setStatus('Aguarde a operação em andamento antes de tentar novamente.');
    return;
  }
  void requestQueuedDownload(...entry.args, entry).catch(() => {});
});

async function downloadSample(button) {
  if (activePackDownload) return;
  button.disabled = true;
  const sampleCover = button.closest('.sample')?.querySelector('.sample-cover');
  const presentation = {
    title: String(button.dataset.title || 'Sample').replace(/\.(?:mp3|wav)$/i, ''),
    cover: sampleCover?.src || (!button.closest('.sample') && !bottomPlayerCover.classList?.contains('hidden') ? bottomPlayerCover.src : '')
  };
  try {
    const result = await requestQueuedDownload(button.dataset.url, button.dataset.title, button.dataset.tempo, button.dataset.author,
      { ...JSON.parse(button.dataset.organization || '{}'), mode: downloadMode.value }, null, presentation.cover);
    if (result.status === 'started') {
      activeDownloadId = result.downloadId;
      downloadPresentations.set(result.downloadId, presentation);
      activeDownloadJobs.set(result.downloadId, { downloadId: result.downloadId, filename: result.filename, received: 0, total: 0 });
      updateDownloadStatus(activeDownloadJobs.get(result.downloadId));
      return;
    }
    if (result.status === 'already-exists') {
      if (result.alreadyInProgress) {
        setStatus('Esta prévia já está sendo baixada.');
      } else {
        playNotificationBubble();
        setDownloadStatus(presentation.title, true, presentation);
      }
      return;
    }
    setDownloadStatus(result.message || 'Não consegui baixar esta prévia MP3.', false, presentation);
  } catch (error) {
    setDownloadStatus(error.message || 'Não consegui baixar esta prévia MP3.', false, presentation);
  } finally {
    button.disabled = false;
  }
}

function waitForPackDownload(downloadId) {
  const completed = completedPackDownloadEvents.get(downloadId);
  if (completed) {
    completedPackDownloadEvents.delete(downloadId);
    return Promise.resolve(completed);
  }
  return new Promise((resolve) => packDownloadWaiters.set(downloadId, resolve));
}

let sampleDestinationPickerOpen = false;

async function downloadEntirePack(button) {
  if (!currentPack || activePackDownload) return;
  if (sampleDestinationPickerOpen) {
    setStatus('Conclua a seleção da pasta antes de baixar o pack.');
    return;
  }
  const pack = currentPack.pack;
  const cover = coverUrl(pack);
  const samples = Array.isArray(currentPack.samples) ? currentPack.samples : [];
  const downloadable = samples.filter((sample) => sample?.mp3);
  if (!downloadable.length) {
    setDownloadStatus('Este pack não tem prévias MP3 para baixar.', false, { title: pack.title, cover });
    return;
  }

  const task = {
    packId: String(pack.id),
    mode: downloadMode.value,
    total: downloadable.length,
    finishedCount: 0,
    currentDownloadId: '',
    currentSampleUrl: '',
    cancelled: false
  };
  activePackDownload = task;
  const unavailableCount = samples.length - downloadable.length;
  button.disabled = true;
  button.textContent = 'Baixando pack...';
  button.dataset.loading = 'true';
  panel.querySelectorAll('.sample-download:not(.pack-download)').forEach((sampleButton) => { sampleButton.disabled = true; });
  bottomPlayerDownload.disabled = true;
  chooseSampleDestinationButton.disabled = true;
  const seenNames = new Map();
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;

  try {
    let completedPackUrl;
    for (let index = 0; index < downloadable.length; index += 1) {
      if (task.cancelled) break;
      const sample = downloadable[index];
      try {
        const sampleUrl = new URL(sample.mp3);
        sampleUrl.hash = '';
        task.currentSampleUrl = sampleUrl.href;
      } catch {
        task.currentSampleUrl = sample.mp3;
      }
      const author = sample.user_display || sample.user_username || pack.user?.display || pack.user?.username || '';
      const title = String(sample.title || `Sample ${index + 1}`);
      const nameKey = `${title.trim().toLocaleLowerCase()}|${sample.tempo || ''}|${author.trim().toLocaleLowerCase()}`;
      const occurrence = (seenNames.get(nameKey) || 0) + 1;
      seenNames.set(nameKey, occurrence);
      const tail = [sample.tempo ? `${sample.tempo} BPM` : '', author || 'autor desconhecido'].filter(Boolean).join(' - ');
      const maxTitleLength = Math.max(12, 120 - tail.length - (tail ? 3 : 0));
      const duplicateSuffix = occurrence > 1 ? ` (${occurrence})` : '';
      const filenameTitle = occurrence > 1
        ? `${title.slice(0, Math.max(1, maxTitleLength - duplicateSuffix.length)).trimEnd()}${duplicateSuffix}`
        : title;
      const presentation = { title: `${index + 1}/${downloadable.length} - ${title}`, cover, heading: `Baixando ${pack.title || 'pack'} · ${index + 1} de ${downloadable.length}`, detail: title };
      clearTimeout(downloadStatusDismissTimer);
      downloadProgressBar.classList.remove('hidden');
      setNoticeProgress(Math.round(task.finishedCount / task.total * 100));
      setDownloadStatus(presentation.title, false, presentation);
      clearTimeout(downloadStatusDismissTimer);
      downloadStatus.setAttribute('aria-busy', 'true');


      let result;
      try {
        result = await requestQueuedDownload(
          sample.mp3, filenameTitle, sample.tempo || '', author, downloadDetails(pack, sample, task.mode), null, cover
        );
      } catch (error) {
        task.currentSampleUrl = '';
        failed += 1;
        task.finishedCount += 1;
        setDownloadStatus(`${presentation.title} - ${error.message || 'falhou'}`, false, presentation);
        continue;
      }

      if (result.status === 'already-exists') {
        task.currentSampleUrl = '';
        skipped += 1;
        task.finishedCount += 1;
        setNoticeProgress(Math.round(task.finishedCount / task.total * 100));
        continue;
      }
      if (result.status !== 'started') {
        task.currentSampleUrl = '';
        failed += 1;
        task.finishedCount += 1;
        continue;
      }

      task.currentDownloadId = result.downloadId;
      task.currentSampleUrl = result.downloadId;
      activeDownloadId = result.downloadId;
      downloadPresentations.set(result.downloadId, presentation);
      activeDownloadJobs.set(result.downloadId, {
        downloadId: result.downloadId,
        filename: result.filename,
        received: 0,
        total: 0
      });
      updateDownloadStatus(activeDownloadJobs.get(result.downloadId));
      if (task.cancelled) void window.wavsResolver.cancelSamplePreviewDownload(result.downloadId);
      const completion = await waitForPackDownload(result.downloadId);
      activeDownloadJobs.delete(result.downloadId);
      downloadPresentations.delete(result.downloadId);
      cancellingDownloadIds.delete(result.downloadId);
      if (activeDownloadId === result.downloadId) activeDownloadId = [...activeDownloadJobs.keys()].pop() || '';
      task.currentDownloadId = '';
      task.currentSampleUrl = '';
      task.finishedCount += 1;
      if (completion.state === 'completed') {
        downloaded += 1;
        completedPackUrl = sample.mp3;
      }
      else if (completion.state === 'cancelled') {
        task.cancelled = true;
      } else failed += 1;
    }

    const folder = String(pack.title || 'WAVS Pack');
    const summary = task.cancelled
      ? `Download interrompido - ${downloaded}/${task.total} samples baixadas`
      : `Pack ${folder} - ${downloaded} baixadas${skipped ? `, ${skipped} ja existentes` : ''}${failed ? `, ${failed} com falha` : ''}${unavailableCount ? `, ${unavailableCount} sem MP3` : ''}`;
    downloadProgressBar.classList.add('hidden');
    cancelDownloadButton.classList.add('hidden');
    cancelDownloadButton.disabled = false;
    activePackDownload = null;
    if (downloaded > 0) playNotificationBubble();
    setDownloadStatus(summary, !task.cancelled && failed === 0, {
      title: folder, cover, completedPackUrl, kind: task.cancelled || failed ? 'message' : 'done',
      heading: task.cancelled ? 'Download interrompido' : failed ? 'Pack com falhas' : 'Download concluído',
      detail: !task.cancelled && !failed && !skipped && !unavailableCount
        ? folder + ' · ' + downloaded + (downloaded === 1 ? ' sample baixada' : ' samples baixadas') : summary
    });
  } catch (error) {
    downloadProgressBar.classList.add('hidden');
    cancelDownloadButton.classList.add('hidden');
    activePackDownload = null;
    setDownloadStatus(error.message || 'Não consegui baixar o pack inteiro.', false, { title: pack.title, cover });
  } finally {
    if (activePackDownload === task) activePackDownload = null;
    chooseSampleDestinationButton.disabled = false;
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = 'Baixar pack';
      button.dataset.loading = 'false';
    }
    const visiblePackButton = panel.querySelector('.pack-download');
    if (visiblePackButton) {
      visiblePackButton.disabled = !currentPack?.samples?.some((sample) => sample?.mp3);
      visiblePackButton.textContent = 'Baixar pack';
      visiblePackButton.dataset.loading = 'false';
    }
    panel.querySelectorAll('.sample-download:not(.pack-download)').forEach((sampleButton) => { sampleButton.disabled = false; });
    bottomPlayerDownload.disabled = false;
    completedPackDownloadEvents.clear();
  }
}

async function updateSampleDownloadDirectory() {
  sampleDestinationPath.innerHTML = loadingIndicatorMarkup('Carregando pasta…', 'loading-indicator-compact');
  sampleDestinationPath.setAttribute('aria-busy', 'true');
  sampleDestinationPath.textContent = await window.wavsResolver.getSampleDownloadDirectory();
  sampleDestinationPath.setAttribute('aria-busy', 'false');
}
chooseSampleDestinationButton.addEventListener('click', async () => {
  if (sampleDestinationPickerOpen || activePackDownload) return;
  sampleDestinationPickerOpen = true;
  const originalLabel = chooseSampleDestinationButton.textContent;
  chooseSampleDestinationButton.disabled = true;
  chooseSampleDestinationButton.innerHTML = loadingIndicatorMarkup('Abrindo…', 'loading-indicator-compact');
  try {
    const result = await window.wavsResolver.chooseSampleDownloadDirectory();
    if (result.error) {
      setStatus(result.error);
      return;
    }
    sampleDestinationPath.textContent = result.path;
    if (!result.cancelled) setStatus('Pasta das samples atualizada.', true);
  } catch (error) {
    setStatus(error.message || 'Não foi possível escolher a pasta das samples.');
  } finally {
    sampleDestinationPickerOpen = false;
    chooseSampleDestinationButton.disabled = Boolean(activePackDownload);
    chooseSampleDestinationButton.textContent = originalLabel;
  }
});

refreshCatalogButton.addEventListener('click', () => {
  refreshExplore(true);
  loadNewPacks();
});
for (const link of [homeLink, document.querySelector('.sidebar-brand')]) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    navigateHome();
  });
}
function setCompact(enabled) {
  document.body.classList.toggle('compact-samples', enabled);
  for (const button of document.querySelectorAll('.density-toggle')) button.setAttribute('aria-pressed', String(enabled));
}
let recentQueries = [];
try {
  setCompact(localStorage.getItem('wavs-compact') === 'true');
  const saved = JSON.parse(localStorage.getItem('wavs-recent') || '[]');
  if (Array.isArray(saved)) recentQueries = saved.filter(query => typeof query === 'string').slice(0, 5);
} catch {}
document.addEventListener('click', event => {
  if (!event.target.closest('.density-toggle')) return;
  setCompact(!document.body.classList.contains('compact-samples'));
  try { localStorage.setItem('wavs-compact', String(document.body.classList.contains('compact-samples'))); } catch {}
});
const recentBar = document.querySelector('#recent-queries');
function showRecentQueries() {
  recentBar.hidden = !!catalogSearchInput.value || !recentQueries.length || catalogView === 'favorites';
  if (recentBar.hidden) return;
  recentBar.replaceChildren('Recentes');
  for (const query of recentQueries) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = query;
    button.onclick = () => {
      catalogSearchInput.value = query;
      catalogSearchInput.dispatchEvent(new Event('input'));
      submitCatalogSearch();
    };
    recentBar.append(button);
  }
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = 'Limpar histórico';
  clear.onclick = () => {
    recentQueries = [];
    recentBar.hidden = true;
    try { localStorage.removeItem('wavs-recent'); } catch {}
  };
  recentBar.append(clear);
}
catalogSearchInput.addEventListener('focus', showRecentQueries);
catalogSearchInput.addEventListener('input', () => {
  clearSampleRefinements();
  showRecentQueries();
  visiblePackCount = 12;
  catalogRequestVersion += 1;
  catalogPageLoading = false;
  catalogPageError = false;
  globalSearchRequestVersion += 1;
  clearTimeout(globalSearchDebounce);
  globalSearchPacks = [];
  globalSearchSamples = [];
  globalSearchCreators = [];
  globalSearchCreatorsLoaded = false;
  creatorSuggestionsDismissed = false;
  globalSearchMode = catalogView !== 'favorites' && catalogSearchInput.value.trim().length >= 2;
  globalSearchLoading = globalSearchMode;
  globalSearchError = '';
  globalSearchWarning = '';
  globalSearchPage = 0;
  globalSearchLastPage = 0;
  globalSearchTotal = 0;
  genreFilterLoading = false;
  genreFilterError = '';
  genreFilterId = '';
  genreFilterName = '';
  genreFilterPage = 0;
  genreFilterLastPage = 0;
  genreFilterTotal = 0;
  const query = catalogSearchInput.value.trim();
  renderCatalog();
  renderCreatorSearchSuggestions();
  if (globalSearchMode) {
    globalSearchDebounce = window.setTimeout(() => searchWavsPacks(query), 350);
  } else if (catalogView !== 'favorites') {
    loadDiscoveryPacks('all', 'Todos os packs');
  }
});
function submitCatalogSearch() {
  creatorSuggestionsDismissed = true;
  renderCreatorSearchSuggestions();
  clearTimeout(globalSearchDebounce);
  const query = catalogSearchInput.value.trim();
  if (query.length >= 2 && catalogView !== 'favorites') searchWavsPacks(query);
}
document.querySelector('#catalog-search-submit').addEventListener('click', submitCatalogSearch);
catalogSearchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    submitCatalogSearch();
  } else if (event.key === 'Escape') {
    creatorSuggestionsDismissed = true;
    renderCreatorSearchSuggestions();
  } else if (event.key === 'ArrowDown') {
    const firstSuggestion = creatorSearchSuggestions.querySelector('.creator-suggestion');
    if (firstSuggestion) {
      event.preventDefault();
      firstSuggestion.focus();
    }
  }
});
catalogSearchInput.addEventListener('focus', () => {
  creatorSuggestionsDismissed = false;
  renderCreatorSearchSuggestions();
});
catalogSearchInput.addEventListener('blur', (event) => {
  if (event.relatedTarget?.closest('.creator-search-suggestions')) return;
  creatorSuggestionsDismissed = true;
  renderCreatorSearchSuggestions();
});
catalogGenreSelect.addEventListener('change', () => {
  visiblePackCount = 12;
  if (globalSearchMode) {
    renderCatalog();
    return;
  }
  const selectedOption = catalogGenreSelect.selectedOptions[0];
  const genreId = selectedOption?.dataset.genreId || '';
  genreFilterError = '';
  if (!catalogGenreSelect.value && catalogView !== 'favorites') {
    loadDiscoveryPacks('all', 'Todos os packs');
    return;
  }
  if (!catalogGenreSelect.value || catalogView === 'favorites' || !genreId) {
    genreFilterId = '';
    genreFilterName = '';
    genreFilterPage = 0;
    genreFilterLastPage = 0;
    genreFilterTotal = 0;
    if (catalogGenreSelect.value && catalogView !== 'favorites' && !genreId) {
      genreFilterError = 'Não encontrei o identificador deste gênero no catálogo. Atualize os packs e tente novamente.';
    }
    renderCatalog();
    return;
  }
  loadDiscoveryPacks(genreId, catalogGenreSelect.value);
});
catalogSortSelect.addEventListener('change', () => {
  visiblePackCount = 12;
  renderCatalog();
});
clearCatalogFiltersButton.addEventListener('click', () => {
  resetCatalogFilters();
  updateCatalogNavigation();
});
exploreNavigationButton.addEventListener('click', () => setCatalogView('explore'));
favoritesNavigationButton.addEventListener('click', () => setCatalogView('favorites'));
homeNavigationButton.addEventListener('click', navigateHome);
downloadsNavigationButton.addEventListener('click', () => setCatalogView('downloads'));
recentPreviousButton.addEventListener('click', () => recentList.scrollBy({ left: -recentList.clientWidth * 0.82, behavior: 'smooth' }));
recentNextButton.addEventListener('click', () => recentList.scrollBy({ left: recentList.clientWidth * 0.82, behavior: 'smooth' }));
let outsideWheelDelta = 0;
let outsideWheelFrame = 0;
function forwardOutsideWheel(event, preventDefault = true) {
  if (!event.deltaY || event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  if (event.defaultPrevented || appLayout.inert || event.target.closest?.('input, select, textarea, [role="listbox"]')) return;
  if (appShell.scrollHeight <= appShell.clientHeight) return;
  const delta = event.deltaMode === 1
    ? event.deltaY * 16
    : event.deltaMode === 2
      ? event.deltaY * appShell.clientHeight
      : event.deltaY;
  if (preventDefault) event.preventDefault();
  outsideWheelDelta += delta;
  if (outsideWheelFrame) return;
  outsideWheelFrame = requestAnimationFrame(() => {
    appShell.scrollTop += outsideWheelDelta;
    outsideWheelDelta = 0;
    outsideWheelFrame = 0;
  });
}
document.querySelector('.app-sidebar').addEventListener('wheel', forwardOutsideWheel, { passive: false });
bottomPlayer.addEventListener('wheel', forwardOutsideWheel, { passive: false });
document.body.addEventListener('wheel', (event) => {
  if (event.target === document.body || event.target === appLayout || event.target === document.documentElement) {
    forwardOutsideWheel(event, false);
  }
}, { passive: true });
appShell.addEventListener('scrollend', () => {
  if (catalogRenderPending && appShell.scrollTop <= 2 && canShowCatalogRefreshStatus()) renderCatalog();
}, { passive: true });
catalogPagination.addEventListener('click', (event) => {
  const button = event.target.closest('[data-catalog-page]');
  if (button) void goToCatalogPage(Number(button.dataset.catalogPage));
});
catalogPageJump.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (await goToCatalogPage(catalogPageNumber.valueAsNumber)) catalogPageNumber.value = '';
});
homeSortSelect.addEventListener('change', () => {
  catalogSortSelect.value = homeSortSelect.value;
  renderCatalog();
});

async function goToCatalogPage(page) {
  if (!Number.isInteger(page) || genreFilterLoading || genreFilterId !== 'all' || globalSearchMode) return false;
  if (page < 1 || page > genreFilterLastPage || page === genreFilterPage) return;
  if (!await loadDiscoveryPacks('all', 'Todos os packs', page, false, true)) return;
  const results = catalogList.closest('.catalog-results');
  appShell.scrollTop += results.getBoundingClientRect().top - appShell.getBoundingClientRect().top - 16;
  catalogStatus.focus({ preventScroll: true });
  return true;
}

catalogMoreButton.addEventListener('click', () => {
  if (globalSearchMode && globalSearchPage < globalSearchLastPage) {
    searchWavsPacks(catalogSearchInput.value.trim(), globalSearchPage + 1, true);
    return;
  }
  if (genreFilterId && genreFilterPage < genreFilterLastPage) {
    loadDiscoveryPacks(genreFilterId, genreFilterName, genreFilterPage + 1, true);
    return;
  }
  if (!genreFilterId && catalogPageError && catalogPage < catalogLastPage) {
    loadCatalogPage(catalogPage + 1);
    return;
  }
  if (visiblePackCount < filteredCatalogPacks.length) {
    visiblePackCount += 12;
    renderCatalog();
    return;
  }
  if (!genreFilterId && catalogPage < catalogLastPage) loadCatalogPage(catalogPage + 1);
});
window.setInterval(() => {
  if (document.visibilityState === 'visible') loadNewPacks({ quiet: true });
}, catalogRefreshInterval);
window.addEventListener('focus', () => {
  if (Date.now() - lastCatalogRefreshAt >= 30_000) loadNewPacks({ quiet: true });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    cancelAnimationFrame(playerAnimationFrame);
    playerAnimationFrame = 0;
  } else if (!bottomPlayerAudio.paused && bottomPlayerAudio.src && !playerAnimationFrame) {
    playerAnimationFrame = requestAnimationFrame(animatePlayerFrame);
  }
  if (document.visibilityState === 'visible' && Date.now() - lastCatalogRefreshAt >= 30_000) {
    loadNewPacks({ quiet: true });
  }
});

function syncPlayerVolumeControl() {
  const volume = Math.max(0, Math.min(1, Number(bottomPlayerVolume.value) || 0));
  bottomPlayerVolume.style.setProperty('--volume-level', `${volume * 100}%`);
}
bottomPlayerAudio.volume = Number(bottomPlayerVolume.value);
syncPlayerVolumeControl();
themeToggleButton.addEventListener('click', () => {
  const nextTheme = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  themeChangedBeforePreferencesLoaded = true;
  applyTheme(nextTheme);
  void saveAppPreference('theme', nextTheme);
});
function savePlayerVolumePreference() {
  clearTimeout(playerVolumeSaveTimer);
  const volume = Number(bottomPlayerVolume.value);
  playerVolumeSaveTimer = window.setTimeout(() => {
    void saveAppPreference('playerVolume', volume);
  }, 250);
}
bottomPlayerVolume.addEventListener('input', () => {
  bottomPlayerAudio.volume = Number(bottomPlayerVolume.value);
  syncPlayerVolumeControl();
  volumeChangedBeforePreferencesLoaded = true;
  savePlayerVolumePreference();
});
bottomPlayerVolume.addEventListener('change', () => {
  clearTimeout(playerVolumeSaveTimer);
  void saveAppPreference('playerVolume', Number(bottomPlayerVolume.value));
});
window.wavsResolver.getAppPreferences().then((preferences) => {
  if (!modeChanged) showDownloadMode(preferences.downloadMode);
  if (!volumeChangedBeforePreferencesLoaded && Number.isFinite(preferences.playerVolume)) {
    bottomPlayerVolume.value = String(preferences.playerVolume);
    bottomPlayerAudio.volume = preferences.playerVolume;
    syncPlayerVolumeControl();
  }
  if (!themeChangedBeforePreferencesLoaded) applyTheme(preferences.theme);
}).catch((error) => {
  setStatus(error.message || 'Não foi possível carregar as preferências do app.');
});
bottomPlayerToggle.addEventListener('click', () => {
  if (!bottomPlayerAudio.src) return;
  if (bottomPlayerAudio.paused) bottomPlayerAudio.play().catch((error) => setDownloadStatus(error.message || 'Não foi possível reproduzir esta prévia.'));
  else bottomPlayerAudio.pause();
});
bottomPlayerPrevious.addEventListener('click', () => {
  if (downloadPreviewKey) return void playDownloadedPreview(adjacentDownload(-1));
  const previousIndex = findAdjacentPlayableSample(-1);
  if (previousIndex >= 0) playSample(previousIndex);
});
bottomPlayerNext.addEventListener('click', () => {
  if (downloadPreviewKey) return void playDownloadedPreview(adjacentDownload(1));
  const nextIndex = findAdjacentPlayableSample(1);
  if (nextIndex >= 0) playSample(nextIndex);
});
bottomPlayerRepeat.addEventListener('click', () => {
  bottomPlayerAudio.loop = !bottomPlayerAudio.loop;
  updateBottomPlayer();
  setStatus(bottomPlayerAudio.loop ? 'Repetição da sample ativada.' : 'Repetição da sample desativada.', true);
});
bottomPlayerAudio.addEventListener('play', updateBottomPlayer);
bottomPlayerAudio.addEventListener('pause', updateBottomPlayer);
bottomPlayerAudio.addEventListener('ended', updateBottomPlayer);
bottomPlayerAudio.addEventListener('loadedmetadata', updateBottomPlayer);
bottomPlayerAudio.addEventListener('seeked', updateBottomPlayer);
bottomPlayerAudio.addEventListener('error', () => setDownloadStatus('Esta prévia MP3 está indisponível.'));
bottomPlayerWaveform.addEventListener('keydown', (event) => {
  if (!Number.isFinite(bottomPlayerAudio.duration) || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Home') bottomPlayerAudio.currentTime = 0;
  else if (event.key === 'End') bottomPlayerAudio.currentTime = bottomPlayerAudio.duration;
  else bottomPlayerAudio.currentTime = Math.min(bottomPlayerAudio.duration, Math.max(0, bottomPlayerAudio.currentTime + (event.key === 'ArrowRight' ? 5 : -5)));
  updateBottomPlayer();
});
window.addEventListener('keydown', (event) => {
  if (appLayout.inert || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select, button, a'))) return;
  if (target === bottomPlayerWaveform || target.matches?.('.sample-waveform, .download-waveform, audio')) return;
  if (downloadPreviewKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    void playDownloadedPreview(adjacentDownload(event.key === 'ArrowRight' ? 1 : -1));
    return;
  }
  const listVisible = artistList.getClientRects().length || (!creatorProfile && (currentPack || sampleSearchList.getClientRects().length));
  if (listVisible && !event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    const index = activeSampleIndex < 0 && direction > 0
      ? playableSamples().findIndex((sample) => sample.mp3) : findAdjacentPlayableSample(direction);
    if (index >= 0) { event.preventDefault(); void playSample(index); }
    return;
  }
  if (!bottomPlayerAudio.src) {
    if (event.code === 'Space' && listVisible) {
      const index = playableSamples().findIndex((sample) => sample.mp3);
      if (index >= 0) { event.preventDefault(); void playSample(index); }
    }
    return;
  }
  if (event.code === 'Space') {
    event.preventDefault();
    if (bottomPlayerAudio.paused) bottomPlayerAudio.play().catch((error) => setDownloadStatus(error.message || 'Não foi possível reproduzir esta prévia.'));
    else bottomPlayerAudio.pause();
  } else if (event.altKey && event.key === 'ArrowLeft' && findAdjacentPlayableSample(-1) >= 0) {
    event.preventDefault();
    playSample(findAdjacentPlayableSample(-1));
  } else if (event.altKey && event.key === 'ArrowRight' && findAdjacentPlayableSample(1) >= 0) {
    event.preventDefault();
    playSample(findAdjacentPlayableSample(1));
  } else if (!event.altKey && event.key === 'ArrowLeft' && Number.isFinite(bottomPlayerAudio.duration)) {
    event.preventDefault();
    bottomPlayerAudio.currentTime = Math.max(0, bottomPlayerAudio.currentTime - 5);
    updateBottomPlayer();
  } else if (!event.altKey && event.key === 'ArrowRight' && Number.isFinite(bottomPlayerAudio.duration)) {
    event.preventDefault();
    bottomPlayerAudio.currentTime = Math.min(bottomPlayerAudio.duration, bottomPlayerAudio.currentTime + 5);
    updateBottomPlayer();
  } else if (event.key.toLocaleLowerCase() === 'r') {
    bottomPlayerAudio.loop = !bottomPlayerAudio.loop;
    updateBottomPlayer();
  }
});
bottomPlayerDownload.addEventListener('click', () => downloadSample(bottomPlayerDownload));
dismissDownloadStatusButton.addEventListener('click', () => {
  clearTimeout(downloadStatusDismissTimer);
  dismissDownloadStatus();
});
cancelDownloadButton.addEventListener('click', async () => {
  if (activePackDownload) activePackDownload.cancelled = true;
  const downloadId = activePackDownload ? activePackDownload.currentDownloadId : activeDownloadId;
  if (!downloadId) return;
  if (cancellingDownloadIds.has(downloadId)) return;
  const presentation = downloadPresentations.get(downloadId);
  cancellingDownloadIds.add(downloadId);
  cancelDownloadButton.disabled = true;
  const job = activeDownloadJobs.get(downloadId);
  if (job) updateDownloadStatus(job);
  try {
    const result = await window.wavsResolver.cancelSamplePreviewDownload(downloadId);
    if (!result.ok) {
      if (activePackDownload) activePackDownload.cancelled = false;
      cancellingDownloadIds.delete(downloadId);
      setDownloadStatus(result.message || 'Não foi possível cancelar este download.', false, { cover: presentation?.cover });
      cancelDownloadButton.disabled = false;
    }
  } catch (error) {
    if (activePackDownload) activePackDownload.cancelled = false;
    cancellingDownloadIds.delete(downloadId);
    setDownloadStatus(error.message || 'Não foi possível cancelar este download.', false, { cover: presentation?.cover });
    cancelDownloadButton.disabled = false;
  }
});
window.wavsResolver.loadCatalogGenres().then((genres) => {
  catalogGenres = Array.isArray(genres) ? genres : [];
  updateCatalogGenreOptions();
  renderHomeHighlights();
}).catch(() => {});
function removeUnavailableDownload(key) {
  downloadedUrls.delete(key);
  for (const entry of downloadQueue.values()) {
    if (entry.key === key && ['completed', 'existing'].includes(entry.state)) downloadQueue.delete(entry.id);
  }
  updateDownloadedSampleControls(key);
}

let historyRequest = 0;
async function refreshDownloadHistory() {
  const request = ++historyRequest;
  const previous = new Map([...downloadQueue.values()].map(entry => [entry.key, entry]));
  const entries = await window.wavsResolver.getDownloadedSamples();
  if (request !== historyRequest) return;
  const available = new Set(entries.map(entry => downloadUrlKey(entry.url)));
  let changed = false;
  for (const [key, entry] of previous) {
    if (!available.has(key) && downloadedUrls.has(key) && downloadQueue.get(entry.id) === entry
        && !downloadsByUrl.has(key)) {
      removeUnavailableDownload(key);
      changed = true;
    }
  }
  for (const metadata of entries.reverse()) {
    const key = downloadUrlKey(metadata.url);
    if (downloadedUrls.has(key) || downloadsByUrl.has(key)) continue;
    downloadedUrls.add(key);
    const id = ++nextDownloadQueueId;
    downloadQueue.set(id, { ...metadata, title: metadata.title || 'Prévia WAVS', id, key, state: 'completed' });
    changed = true;
  }
  if (changed) {
    updateDownloadedSampleControls();
    renderDownloadQueue();
  }
}

function syncDownloadHistory() {
  refreshDownloadHistory().catch(() => setStatus('Não foi possível conferir os downloads.'));
}
syncDownloadHistory();
window.addEventListener('focus', syncDownloadHistory);

window.wavsResolver.onDownloadProgress((data) => {
  const entry = downloadsByUrl.get(data.downloadId);
  if (entry && (entry.received !== data.received || entry.total !== data.total)) {
    entry.received = data.received;
    entry.total = data.total;
    const status = downloadQueueList.querySelector('[data-download-entry="' + entry.id + '"] .download-list-status');
    if (status && entry.total) {
      const row = status.closest('.download-queue-row');
      let progress = row.querySelector('progress');
      if (!progress) { progress = document.createElement('progress'); progress.setAttribute('aria-label', 'Progresso do download'); status.after(progress); }
      progress.max = entry.total;
      progress.value = entry.received;
    }
    if (status && entry.total) status.textContent = 'Baixando · ' + Math.floor(100 * entry.received / entry.total) + '%';
  }
  updateDownloadStatus(data);
});
window.wavsResolver.onDownloadFinished((data) => {
  const entry = downloadsByUrl.get(data.downloadId);
  if (entry && data.metadata) Object.assign(entry, data.metadata);
  if (entry) finishQueuedDownload(entry, ['completed', 'cancelled'].includes(data.state) ? data.state : 'failed');
  const isPackBatchItem = Boolean(activePackDownload?.currentSampleUrl === data.downloadId);
  if (isPackBatchItem && data.downloadId) {
    const waiter = packDownloadWaiters.get(data.downloadId);
    if (waiter) {
      packDownloadWaiters.delete(data.downloadId);
      waiter(data);
    } else completedPackDownloadEvents.set(data.downloadId, data);
  }
  const presentation = downloadPresentations.get(data.downloadId);
  const name = presentation?.title || String(data.filename || 'Download').replace(/\.mp3$/i, '');
  if (data.downloadId) {
    activeDownloadJobs.delete(data.downloadId);
    cancellingDownloadIds.delete(data.downloadId);
    downloadPresentations.delete(data.downloadId);
  }
  if (activeDownloadId === data.downloadId) activeDownloadId = [...activeDownloadJobs.keys()].pop() || '';
  if (isPackBatchItem) {
    cancelDownloadButton.classList.add('hidden');
    return;
  }
  if (activeDownloadJobs.size) {
    const latestJob = activeDownloadJobs.get(activeDownloadId);
    if (latestJob) {
      updateDownloadStatus(latestJob);
      return;
    }
  }
  downloadProgressBar.classList.add('hidden');
  cancelDownloadButton.classList.add('hidden');
  cancelDownloadButton.disabled = false;
  if (data.state === 'completed') playNotificationBubble();
  setDownloadStatus(name, data.state === 'completed', presentation);
});
document.addEventListener('visibilitychange', () => scheduleCoverChange());

function openCatalogAfterUpdateCheck() {
  appLayout.inert = false;
  appUpdateOverlay.classList.add('hidden');
  appUpdateOverlay.setAttribute('aria-hidden', 'true');
  appUpdatePreviousFocus?.focus();
  appUpdatePreviousFocus = null;
  if (catalogStarted) return showPendingPackNotice();
  catalogStarted = true;
  const intro = document.getElementById('startup');
  const loading = Promise.allSettled([loadNewPacks(), loadDiscoveryPacks('all', 'Todos os packs')]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Contour lines printed on the sleeve. Draw once, animate only the outer layers.
  const print = intro.querySelector('.startup-sleeve svg');
  if (print) {
    for (let i = 0; i < 38; i++) {
      const y = 32 + i * 2.2;
      const peak = 9 + 42 * Math.sin(i / 37 * Math.PI);
      const x = 58 + i * 2.7;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', `M-3 ${y} C32 ${y} ${x-40} ${y+peak*.5} ${x} ${y-peak*.7} S180 ${y+peak*.25} 223 ${y-8}`);
      line.setAttribute('stroke', '#121212');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke-width', '1.45');
      print.append(line);
    }
    appUpdateCard.querySelector('.update-art').append(print.closest('.startup-art').cloneNode(true));
  }
  intro.hidden = false;
  const label = intro.querySelector('small');
  const dismiss = () => {
    clearTimeout(limit);
    window.removeEventListener('keydown', dismiss);
    document.removeEventListener('visibilitychange', dismiss);
    intro.remove();
    showPendingPackNotice();
  };
  const limit = setTimeout(dismiss, 8000);
  intro.addEventListener('pointerdown', dismiss, { once: true });
  window.addEventListener('keydown', dismiss, { once: true });
  document.addEventListener('visibilitychange', dismiss, { once: true });
  if (reduced) {
    label.textContent = 'Carregando packs';
    loading.then(dismiss);
    return;
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const stage = text => {
    label.textContent = text;
    label.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: .72, transform: 'none' }], { duration: 340, easing: 'ease-out' });
  };
  async function playIntro() {
    await wait(750);
    if (!intro.isConnected) return;
    stage('Carregando packs');
    await Promise.all([loading, wait(1130)]);
    if (!intro.isConnected) return;
    if (catalogPacks.length || discoveryPacks.length) {
      stage('Bem-vindo ao WavsResolver');
      await wait(600);
    }
    if (intro.isConnected) intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-in' }).onfinish = dismiss;
  }
  void playIntro();
}

let pendingPackNotice;
function showPendingPackNotice() {
  if (!pendingPackNotice || document.getElementById('startup') || document.hidden ||
      !appUpdateOverlay.classList.contains('hidden') || !downloadStatus.classList.contains('hidden') ||
      activeDownloadJobs.size || activePackDownload) return;
  const show = pendingPackNotice;
  pendingPackNotice = null;
  show();
}
document.addEventListener('visibilitychange', showPendingPackNotice);

const downloadsUpdateNotes = [
  '- Tela de Downloads com botões alinhados, busca e ordenação por data, nome ou BPM',
  '- Mostra tamanho, data, hora do download e BPM quando identificado',
  '- Prévia da música baixada no painel da lista e arraste o arquivo pelo ícone da linha'
].join('\n');

function renderAppUpdateStatus(data) {
  const previousState = appUpdateState;
  appUpdateState = data.state;
  appUpdateOverlay.dataset.state = data.state;
  if (['checking', 'check-error', 'current', 'applied'].includes(data.state)) {
    openCatalogAfterUpdateCheck();
    if (data.state === 'applied') window.wavsResolver.acknowledgeAppUpdate().catch(() => {});
    return;
  }

  if (appUpdateOverlay.classList.contains('hidden')) appUpdatePreviousFocus = document.activeElement;
  appLayout.inert = true;
  appUpdateOverlay.classList.remove('hidden');
  appUpdateOverlay.setAttribute('aria-hidden', 'false');
  if (data.version) appUpdateVersion.textContent = 'Versão ' + formatDisplayVersion(data.version);
  const manual = data.state === 'manual';
  const downloadFailed = data.state === 'download-error';
  const installFailed = data.state === 'install-error';
  const installing = data.state === 'downloaded';
  const downloading = ['download-started', 'progress'].includes(data.state);
  const busy = downloading || installing;
  appUpdateKicker.textContent = installing ? 'Instalando' : downloadFailed || installFailed ? 'Falha na atualização'
    : downloading ? 'Download em andamento' : 'Nova versão';
  appUpdateTitle.textContent = 'Atualização obrigatória';
  appUpdateNotesPanel.classList.remove('hidden');
  appUpdateNotesHeading.textContent = 'Novidades';
  const notes = data.version === '1.2.37' ? downloadsUpdateNotes : data.releaseNotes;
  if (typeof notes === 'string' && notes !== appUpdateNotes.dataset.releaseNotes) {
    appUpdateNotes.innerHTML = formatReleaseNotes(notes);
    const heading = appUpdateNotes.firstElementChild;
    if (heading?.matches('h4') && /^novidades:?$/i.test(heading.textContent.trim())) heading.remove();
    appUpdateNotes.dataset.releaseNotes = notes;
  }

  const percent = installing || installFailed ? 100 : Math.max(0, Math.min(100, Number(data.percent) || 0));
  appUpdateCard.style.setProperty('--update-scale', String(percent / 100));
  if (data.state === 'download-started') appUpdateProgress.removeAttribute('value');
  else appUpdateProgress.value = percent;
  appUpdateProgressWrap.classList.toggle('hidden', !busy);
  appUpdateProgressText.textContent = data.state === 'download-started' ? 'Preparando o download…' : `${Math.round(percent)}%`;
  appUpdateMessage.textContent = data.message || (manual ? 'Instale a versão mais recente pelo GitHub para entrar no app.'
    : installing ? 'Instalando a atualização e reiniciando…'
    : installFailed ? 'A instalação falhou. Tente novamente para continuar.'
    : downloadFailed ? 'O download falhou. Tente novamente para continuar.'
    : downloading ? 'Aguarde enquanto baixamos a atualização.'
    : 'Atualize para continuar usando o WavsResolver.');

  appUpdateNowButton.disabled = busy;
  appUpdateNowButton.textContent = manual ? 'Abrir GitHub'
    : installing ? 'Instalando...'
    : downloading ? 'Baixando...'
    : downloadFailed || installFailed ? 'Tentar novamente' : 'Atualizar agora';
  if (previousState !== data.state || !appUpdateCard.contains(document.activeElement)) {
    (busy ? appUpdateCard : appUpdateNowButton).focus();
  }
}

window.wavsResolver.onAppUpdateStatus(renderAppUpdateStatus);
openCatalogAfterUpdateCheck();
appUpdateNowButton.addEventListener('click', async () => {
  if (appUpdateNowButton.disabled) return;
  const state = appUpdateState;
  const manual = state === 'manual';
  const pending = state === 'install-error' ? 'downloaded' : 'download-started';
  if (manual) appUpdateNowButton.disabled = true;
  else renderAppUpdateStatus({ state: pending });
  try {
    if (manual) {
      await window.wavsResolver.openAppUpdateRelease();
    } else {
      const result = await window.wavsResolver.downloadAppUpdate();
      if (!result?.ok) throw new Error('Não foi possível iniciar a atualização.');
    }
  } catch {
    if (manual) appUpdateMessage.textContent = 'Não foi possível abrir o GitHub. Tente novamente.';
    else if (appUpdateState === pending || appUpdateState === 'progress') {
      renderAppUpdateStatus({ state: state === 'install-error' ? 'install-error' : 'download-error' });
    }
  } finally {
    if (manual && appUpdateState === state) appUpdateNowButton.disabled = false;
  }
});
document.addEventListener('keydown', (event) => {
  if (appUpdateOverlay.classList.contains('hidden')) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    return;
  }
  if (event.key !== 'Tab') return;
  const controls = [appUpdateNotes, appUpdateNowButton].filter((control) => !control.disabled && control.getClientRects().length);
  const index = controls.indexOf(document.activeElement);
  const next = index < 0 ? (event.shiftKey ? controls.length - 1 : 0) : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
  event.preventDefault();
  (controls[next] || appUpdateCard).focus();
});
window.wavsResolver.getAppVersion().then((version) => {
  appVersionLabel.textContent = `v${formatDisplayVersion(version)}`;
}).catch(() => {
  appVersionLabel.textContent = 'Versão indisponível';
});
updateSampleDownloadDirectory().catch((error) => {
  sampleDestinationPath.textContent = 'Pasta indisponível';
  sampleDestinationPath.setAttribute('aria-busy', 'false');
  setStatus(error.message || 'Não foi possível carregar a pasta das samples.');
});
window.wavsResolver.getFavoritePacks().then((packs) => {
  favoritePacks = Array.isArray(packs) ? packs.filter((pack) => pack && typeof pack.id === 'string' && pack.title) : [];
  updateFavoriteCount();
  updateCatalogNavigation();
  updateCatalogGenreOptions();
  renderCatalog();
}).catch((error) => setStatus(error.message || 'Não foi possível carregar os packs salvos.'));

function prepareCoverHalo(event) {
  const card = event.target.closest('.catalog-card');
  const cover = card?.querySelector('img.catalog-cover');
  const source = cover?.currentSrc;
  if (!source || !cover.naturalWidth || card.dataset.haloSource === source) return;
  card.dataset.haloSource = source;
  card.classList.remove('has-cover-halo-image');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const context = canvas.getContext('2d');
  try {
    context.drawImage(cover, 0, 0, 16, 16);
    const pixels = context.getImageData(0, 0, 16, 16).data;
    const colors = new Map();
    for (let i = 0; i < pixels.length; i += 4) {
      const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const saturation = Math.max(...rgb) - Math.min(...rgb);
      if (pixels[i + 3] < 128 || saturation < 24) continue;
      const bucket = rgb.map(channel => channel >> 5).join(' ');
      const weight = (colors.get(bucket)?.weight || 0) + 32 + saturation;
      colors.set(bucket, { rgb, weight });
    }
    const dominant = [...colors.values()].sort((a, b) => b.weight - a.weight)[0];
    card.style.setProperty('--cover-light', dominant ? dominant.rgb.join(' ') : '160 160 160');
  } catch {
    // A remote image can be displayed even when its pixels cannot be read.
    card.style.setProperty('--cover-halo-image', 'url(' + JSON.stringify(source) + ')');
    card.classList.add('has-cover-halo-image');
  }
}
document.addEventListener('pointerover', prepareCoverHalo);
document.addEventListener('focusin', prepareCoverHalo);
