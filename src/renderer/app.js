const FOLDER_MIME = 'application/vnd.google-apps.folder';

const state = {
  loggedIn: false,
  breadcrumbs: [{ id: 'root', name: 'My Drive' }],
  files: [],
  selectedIds: new Set(),
  searchQuery: '',
  filterType: 'all',
  filterColor: '',
  sortBy: 'name_asc',
  viewMode: localStorage.getItem('gdrive_view_mode') || 'list',
  thumbZoom: Math.min(2.6, Math.max(0.6, parseFloat(localStorage.getItem('gdrive_thumb_zoom')) || 1)),
  multiSelectMode: false,
  lastSelectedIndex: -1,
  clipboard: null,
  queueVisible: localStorage.getItem('gdrive_queue_visible') !== 'false',
  queueTab: 'all',
  theme: localStorage.getItem('gdrive_theme') || 'dark',
  favorites: JSON.parse(localStorage.getItem('gdrive_favorites') || '[]'),
  settings: null
};

// Elements
const navBackBtn = document.getElementById('navBackBtn');
const navForwardBtn = document.getElementById('navForwardBtn');
const navUpBtn = document.getElementById('navUpBtn');
const sideMyDriveBtn = document.getElementById('sideMyDriveBtn');
const sideLinkDownloadBtn = document.getElementById('sideLinkDownloadBtn');
const linkDownloadView = document.getElementById('linkDownloadView');
const linkInputArea = document.getElementById('linkInputArea');
const ldPcDest = document.getElementById('ldPcDest');
const ldDriveDest = document.getElementById('ldDriveDest');
const ldChoosePcDirBtn = document.getElementById('ldChoosePcDirBtn');
const ldChooseDriveDirBtn = document.getElementById('ldChooseDriveDirBtn');
const ldDownloadPcBtn = document.getElementById('ldDownloadPcBtn');
const ldSaveDriveBtn = document.getElementById('ldSaveDriveBtn');
const ldClearBtn = document.getElementById('ldClearBtn');
const ldStatusBox = document.getElementById('ldStatusBox');
const ldProgressWrap = document.getElementById('ldProgressWrap');
const ldProgressBar = document.getElementById('ldProgressBar');
const ldProgressText = document.getElementById('ldProgressText');
const drivePickerModal = document.getElementById('drivePickerModal');
const closeDrivePickerBtn = document.getElementById('closeDrivePickerBtn');
const cancelDrivePickerBtn = document.getElementById('cancelDrivePickerBtn');
const confirmDrivePickerBtn = document.getElementById('confirmDrivePickerBtn');
const dpBreadcrumbs = document.getElementById('dpBreadcrumbs');
const dpFolderList = document.getElementById('dpFolderList');
const folderHeroEl = document.querySelector('.folder-hero');
const sortBarEl = document.querySelector('.sort-bar');
const tableWrapEl = document.querySelector('.table-wrap');
const storageBarFill = document.getElementById('storageBarFill');
const storageLoggedOut = document.getElementById('storageLoggedOut');
const heroIcon = document.getElementById('heroIcon');
const heroTitle = document.getElementById('heroTitle');
const heroMeta = document.getElementById('heroMeta');

const authBtn = document.getElementById('authBtn');
const themeSelect = document.getElementById('themeSelect');
const toggleQueueBtn = document.getElementById('toggleQueueBtn');
const queuePanelEl = document.querySelector('.queue-panel');
const workspaceEl = document.querySelector('.workspace');
const userChip = document.getElementById('userChip');
const userEmail = document.getElementById('userEmail');
const quotaText = document.getElementById('quotaText');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const quickThreadInput = document.getElementById('quickThreadInput');
const activeThreadBadge = document.getElementById('activeThreadBadge');
const totalUploadSpeed = document.getElementById('totalUploadSpeed');
const totalDownloadSpeed = document.getElementById('totalDownloadSpeed');

const dropOverlay = document.getElementById('dropOverlay');
const dropOverlayTarget = document.getElementById('dropOverlayTarget');
const breadcrumbsEl = document.getElementById('breadcrumbs');
const searchInput = document.getElementById('searchInput');
const filterTypeSelect = document.getElementById('filterTypeSelect');
const sortSelect = document.getElementById('sortSelect');
const newFolderBtn = document.getElementById('newFolderBtn');
const emptyTrashBtn = document.getElementById('emptyTrashBtn');
const refreshBtn = document.getElementById('refreshBtn');
const multiSelectBtn = document.getElementById('multiSelectBtn');
const explorerPanelEl = document.querySelector('.explorer-panel');
const downloadSelectedBtn = document.getElementById('downloadSelectedBtn');
const openDownloadDirBtn = document.getElementById('openDownloadDirBtn');
const selectAllCheck = document.getElementById('selectAllCheck');
const fileTable = document.getElementById('fileTable');
const fileListBody = document.getElementById('fileListBody');
const fileGrid = document.getElementById('fileGrid');
const fileCompact = document.getElementById('fileCompact');
const viewListBtn = document.getElementById('viewListBtn');
const viewCompactBtn = document.getElementById('viewCompactBtn');
const viewGridBtn = document.getElementById('viewGridBtn');

const transferListEl = document.getElementById('transferList');
const queueSummaryEl = document.getElementById('queueSummary');
const pauseAllBtn = document.getElementById('pauseAllBtn');
const resumeAllBtn = document.getElementById('resumeAllBtn');
const clearDoneBtn = document.getElementById('clearDoneBtn');

const bpDot = document.getElementById('bpDot');
const bpLabel = document.getElementById('bpLabel');
const bpBytes = document.getElementById('bpBytes');
const bpPercent = document.getElementById('bpPercent');
const bpFill = document.getElementById('bpFill');
const bpPauseBtn = document.getElementById('bpPauseBtn');
const bpResumeBtn = document.getElementById('bpResumeBtn');
const bpCancelBtn = document.getElementById('bpCancelBtn');

// Settings inputs
const setConcurrency = document.getElementById('setConcurrency');
const setConcurrencyVal = document.getElementById('setConcurrencyVal');
const setSegments = document.getElementById('setSegments');
const setSegmentsVal = document.getElementById('setSegmentsVal');
const setChunkSize = document.getElementById('setChunkSize');
const setDownloadDir = document.getElementById('setDownloadDir');
const chooseDownloadDirBtn = document.getElementById('chooseDownloadDirBtn');
const setClientId = document.getElementById('setClientId');
const setClientSecret = document.getElementById('setClientSecret');

// Background & glass effect
const appBackgroundEl = document.getElementById('appBackground');
const setBackgroundPath = document.getElementById('setBackgroundPath');
const chooseBackgroundBtn = document.getElementById('chooseBackgroundBtn');
const removeBackgroundBtn = document.getElementById('removeBackgroundBtn');
const setGlassBlur = document.getElementById('setGlassBlur');
const clearThumbCacheBtn = document.getElementById('clearThumbCacheBtn');

// New folder modal
const newFolderModal = document.getElementById('newFolderModal');
const newFolderNameInput = document.getElementById('newFolderNameInput');
const closeNewFolderBtn = document.getElementById('closeNewFolderBtn');
const confirmNewFolderBtn = document.getElementById('confirmNewFolderBtn');

const renameModal = document.getElementById('renameModal');
const renameInput = document.getElementById('renameInput');
const closeRenameBtn = document.getElementById('closeRenameBtn');
const confirmRenameBtn = document.getElementById('confirmRenameBtn');

const deleteModal = document.getElementById('deleteModal');
const deleteConfirmMsg = document.getElementById('deleteConfirmMsg');
const closeDeleteBtn = document.getElementById('closeDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const confirmPermanentDeleteBtn = document.getElementById('confirmPermanentDeleteBtn');
const openTrashBtn = document.getElementById('openTrashBtn');

const mediaModal = document.getElementById('mediaModal');
const mediaBackdrop = document.getElementById('mediaBackdrop');
const mediaTitle = document.getElementById('mediaTitle');
const mediaLoading = document.getElementById('mediaLoading');
const mediaImg = document.getElementById('mediaImg');
const mediaVideo = document.getElementById('mediaVideo');
const mediaDownloadBtn = document.getElementById('mediaDownloadBtn');
const mediaOpenDriveBtn = document.getElementById('mediaOpenDriveBtn');
const closeMediaBtn = document.getElementById('closeMediaBtn');
const mediaPrevBtn = document.getElementById('mediaPrevBtn');
const mediaNextBtn = document.getElementById('mediaNextBtn');

const contextMenu = document.getElementById('contextMenu');
const ctxDownloadBtn = document.getElementById('ctxDownloadBtn');
const ctxDownloadText = document.getElementById('ctxDownloadText');
const ctxOpenFolderBtn = document.getElementById('ctxOpenFolderBtn');
const ctxNewFolderBtn = document.getElementById('ctxNewFolderBtn');
const ctxOpenDriveBtn = document.getElementById('ctxOpenDriveBtn');
const ctxShareLinkBtn = document.getElementById('ctxShareLinkBtn');
const ctxToggleFavBtn = document.getElementById('ctxToggleFavBtn');
const ctxToggleFavText = document.getElementById('ctxToggleFavText');
const ctxColorSection = document.getElementById('ctxColorSection');
const ctxColorPalette = document.getElementById('ctxColorPalette');
const colorFilterBar = document.getElementById('colorFilterBar');
const ctxCutBtn = document.getElementById('ctxCutBtn');
const ctxCutText = document.getElementById('ctxCutText');
const ctxPasteBtn = document.getElementById('ctxPasteBtn');
const ctxCopyBtn = document.getElementById('ctxCopyBtn');
const ctxCopyText = document.getElementById('ctxCopyText');
const driveProgress = document.getElementById('driveProgress');
const driveProgressBar = document.getElementById('driveProgressBar');
const driveProgressText = document.getElementById('driveProgressText');
const driveProgressPct = document.getElementById('driveProgressPct');
const ctxPasteText = document.getElementById('ctxPasteText');
const ctxRenameBtn = document.getElementById('ctxRenameBtn');
const ctxDeleteBtn = document.getElementById('ctxDeleteBtn');
const ctxDeleteText = document.getElementById('ctxDeleteText');
const ctxRestoreBtn = document.getElementById('ctxRestoreBtn');
const ctxPermanentDeleteBtn = document.getElementById('ctxPermanentDeleteBtn');
const ctxPermanentDeleteText = document.getElementById('ctxPermanentDeleteText');
const favoritesListEl = document.getElementById('favoritesList');
const favCountEl = document.getElementById('favCount');
const favRefreshBtn = document.getElementById('favRefreshBtn');

let pendingActionFile = null;
let pendingDeleteTargets = [];
let pendingEmptyTrash = false;

const DOWNLOAD_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

let contextTargetFile = null;

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(n) / Math.log(1024));
  return `${(n / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatSpeed(bps) {
  if (!bps || bps < 1024) return `${Math.round(bps || 0)} B/s`;
  if (bps < 1024 * 1024) return `${(bps / 1024).toFixed(1)} KB/s`;
  return `${(bps / (1024 * 1024)).toFixed(2)} MB/s`;
}

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function currentFolder() {
  return state.breadcrumbs[state.breadcrumbs.length - 1] || { id: 'root', name: 'My Drive' };
}

function currentFolderId() {
  return currentFolder().id;
}

// --- Init ---
async function init() {
  state.settings = await window.api.getSettings();
  syncSettingsUI(state.settings);

  const auth = await window.api.getAuthStatus();
  updateAuthUI(auth);

  const snapshot = await window.api.getTransferState();
  renderTransfers(snapshot);

  window.api.onTransferState(renderTransfers);
  window.api.onNotice((n) => showToast(n.message, n.level || 'info'));

  if (auth.loggedIn) {
    await loadDriveFiles();
  }
  applyViewModeUI();
  applyThumbZoom();
  applyQueueVisibilityUI();
  applyThemeUI();
  applyAppearanceUI(state.settings);
  renderFavorites();
  renderLocalPc();
}

// --- Local computer (drives & shell folders) ---
const LOCAL_FOLDER_ICONS = {
  Desktop: '🖥️',
  Documents: '📄',
  Downloads: '⬇️',
  Pictures: '🖼️'
};

function formatBytesGB(bytes) {
  if (!bytes || bytes <= 0) return '';
  return (bytes / (1024 ** 3)).toFixed(1) + ' GB';
}

function makeLocalPcRow(icon, label, metaText, path) {
  const btn = document.createElement('button');
  btn.className = 'sidebar-item';
  btn.title = path;
  const ic = document.createElement('span');
  ic.className = 'si-icon';
  ic.textContent = icon;
  const nm = document.createElement('span');
  nm.textContent = label;
  btn.appendChild(ic);
  btn.appendChild(nm);
  if (metaText) {
    const mt = document.createElement('span');
    mt.className = 'si-meta';
    mt.textContent = metaText;
    btn.appendChild(mt);
  }
  btn.addEventListener('click', () => {
    if (window.openLocalBrowser) {
      window.openLocalBrowser(path);
      return;
    }
    window.api.openPath(path).then((err) => {
      if (err) showToast('Không mở được: ' + err, 'error');
    });
  });
  btn.addEventListener('contextmenu', (e) => {
    if (window.showLocalSidebarMenu) window.showLocalSidebarMenu(e, path);
  });
  return btn;
}

async function renderLocalPc() {
  const list = document.getElementById('localPcList');
  if (!list || !window.api.listLocalDrives) return;
  list.textContent = '';
  try {
    const [drives, folders] = await Promise.all([
      window.api.listLocalDrives(),
      window.api.listUserFolders()
    ]);
    for (const d of drives) {
      const meta = d.total ? formatBytesGB(d.free) + '/' + formatBytesGB(d.total) : '';
      list.appendChild(makeLocalPcRow('💽', d.name, meta, d.path));
    }
    for (const f of folders) {
      list.appendChild(makeLocalPcRow(LOCAL_FOLDER_ICONS[f.name] || '📁', f.name, '', f.path));
    }
    if (!list.children.length) {
      const empty = document.createElement('div');
      empty.className = 'muted small';
      empty.style.padding = '4px 8px';
      empty.textContent = 'Không có mục nào';
      list.appendChild(empty);
    }
  } catch (_) {}
}

function applyThumbZoom() {
  const z = state.thumbZoom;
  fileGrid.style.setProperty('--grid-col-min', `${Math.round(128 * z)}px`);
  fileGrid.style.setProperty('--grid-icon-h', `${Math.round(76 * z)}px`);
  fileGrid.style.setProperty('--grid-icon-font', `${Math.round(58 * z)}px`);
  document.documentElement.style.setProperty('--list-thumb-size', `${Math.round(24 * Math.min(2.2, Math.max(0.8, z)))}px`);
}

function applyThemeUI() {
  const validThemes = ['dark', 'light', 'noel'];
  const theme = validThemes.includes(state.theme) ? state.theme : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  themeSelect.value = theme;
}

// --- Background image & glassmorphism ---
function applyGlassUI(enabled) {
  document.documentElement.classList.toggle('glass-enabled', Boolean(enabled));
}

async function refreshBackground() {
  try {
    const dataUrl = await window.api.getBackgroundImage();
    if (dataUrl) {
      appBackgroundEl.style.backgroundImage = `url("${dataUrl}")`;
      appBackgroundEl.classList.add('active');
    } else {
      appBackgroundEl.style.backgroundImage = '';
      appBackgroundEl.classList.remove('active');
    }
    document.documentElement.classList.toggle('has-background', Boolean(dataUrl));
  } catch (_) {
    appBackgroundEl.style.backgroundImage = '';
    appBackgroundEl.classList.remove('active');
    document.documentElement.classList.remove('has-background');
  }
}

function applyAppearanceUI(s) {
  applyGlassUI(s?.glassBlurEnabled);
  refreshBackground();
}

function applyQueueVisibilityUI() {
  queuePanelEl.classList.toggle('hidden', !state.queueVisible);
  workspaceEl.classList.toggle('queue-hidden', !state.queueVisible);
  toggleQueueBtn.textContent = state.queueVisible ? '📋 Ẩn hàng đợi' : '📋 Hiện hàng đợi';
}

function getFileExt(name = '') {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function getFileCategory(f) {
  if (f.mimeType === FOLDER_MIME) return 'folder';
  const m = (f.mimeType || '').toLowerCase();
  const ext = getFileExt(f.name);

  if (m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'heic', 'raw', 'cr2', 'nef', 'arw', 'dng', 'psd', 'ai'].includes(ext)) {
    return 'image';
  }
  if (m.startsWith('video/') || ['mp4', 'mov', 'mkv', 'avi', 'webm', 'flv', 'wmv', 'm4v'].includes(ext)) {
    return 'video';
  }
  if (m.startsWith('audio/') || ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma'].includes(ext)) {
    return 'audio';
  }
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'].includes(ext) || m.includes('zip') || m.includes('compressed') || m.includes('archive')) {
    return 'archive';
  }
  if (
    m.includes('pdf') ||
    m.includes('word') ||
    m.includes('document') ||
    m.includes('spreadsheet') ||
    m.includes('excel') ||
    m.includes('presentation') ||
    m.includes('powerpoint') ||
    m.startsWith('text/') ||
    ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'md', 'rtf'].includes(ext)
  ) {
    return 'document';
  }
  return 'other';
}

function getFileIcon(f) {
  if (f.mimeType === FOLDER_MIME) return '📁';
  const m = (f.mimeType || '').toLowerCase();
  const ext = getFileExt(f.name);

  if (m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'heic', 'raw', 'cr2', 'nef', 'arw', 'dng', 'psd', 'ai'].includes(ext)) {
    return '🖼️';
  }
  if (m.startsWith('video/') || ['mp4', 'mov', 'mkv', 'avi', 'webm', 'flv', 'wmv', 'm4v'].includes(ext)) {
    return '🎬';
  }
  if (m.startsWith('audio/') || ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma'].includes(ext)) {
    return '🎵';
  }
  if (m.includes('pdf') || ext === 'pdf') return '📕';
  if (m.includes('word') || m.includes('google-apps.document') || ['doc', 'docx'].includes(ext)) return '📘';
  if (m.includes('spreadsheet') || m.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext)) return '📗';
  if (m.includes('presentation') || m.includes('powerpoint') || ['ppt', 'pptx'].includes(ext)) return '📙';
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'].includes(ext) || m.includes('zip') || m.includes('compressed') || m.includes('archive')) {
    return '📦';
  }
  if (['js', 'ts', 'py', 'html', 'css', 'json', 'xml', 'sh', 'bat', 'exe', 'msi', 'dmg', 'pkg', 'apk'].includes(ext)) {
    return '💻';
  }
  if (['txt', 'md', 'log', 'rtf'].includes(ext) || m.startsWith('text/')) return '📝';
  return '📄';
}

const thumbCache = new Map();
const folderPreviewThumbCache = new Map();

// Standard Google Drive Folder Palette
const DRIVE_FOLDER_COLORS = [
  { hex: '#8f8f8f', name: 'Mặc định (Xám)' },
  { hex: '#ac725e', name: 'Nâu đất' },
  { hex: '#d06b64', name: 'Đỏ san hô' },
  { hex: '#f83a22', name: 'Đỏ tươi' },
  { hex: '#fa573c', name: 'Đỏ cam' },
  { hex: '#ff7537', name: 'Cam' },
  { hex: '#ffad46', name: 'Vàng cam' },
  { hex: '#fad165', name: 'Vàng' },
  { hex: '#16a765', name: 'Xanh lá' },
  { hex: '#42d692', name: 'Xanh bạc hà' },
  { hex: '#9fe1e7', name: 'Xanh ngọc' },
  { hex: '#4986e7', name: 'Xanh dương' },
  { hex: '#9fc6e7', name: 'Xanh da trời' },
  { hex: '#9a9cff', name: 'Tím oải hương' },
  { hex: '#b99aff', name: 'Tím' },
  { hex: '#f691b2', name: 'Hồng' },
  { hex: '#cd74e6', name: 'Tím hồng' },
  { hex: '#cabdbf', name: 'Xám tro' }
];

function darkenHex(hex, amount = 0.2) {
  const clean = (hex || '').replace('#', '');
  if (clean.length !== 6) return '#E5A91C';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function getFolderDisplayColors(folderColorRgb) {
  const normalized = (folderColorRgb || '').toLowerCase();
  if (!normalized || normalized === '#8f8f8f' || normalized === '#5f6368') {
    return { back: '#E5A91C', front: '#FFD666', raw: normalized || '#8f8f8f' };
  }
  return { back: darkenHex(normalized, 0.22), front: normalized, raw: normalized };
}

function createFolderSvgElement(folderColorRgb, width = 68, height = 60, previewDataUrl = null, clipId = '') {
  const { back, front } = getFolderDisplayColors(folderColorRgb);
  const wrap = document.createElement('span');
  wrap.style.display = 'inline-flex';
  wrap.style.alignItems = 'center';
  wrap.style.justifyContent = 'center';
  wrap.style.flexShrink = '0';

  if (previewDataUrl) {
    const safeId = clipId || `fclip_${Math.random().toString(36).slice(2, 9)}`;
    wrap.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 68 60" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${safeId}"><rect x="7" y="12" width="54" height="40" rx="3"/></clipPath></defs><path d="M4 10C4 6.68629 6.68629 4 10 4H24.3431C25.9344 4 27.4606 4.63214 28.5858 5.75736L32.8284 10H58C61.3137 10 64 12.6863 64 16V50C64 53.3137 61.3137 56 58 56H10C6.68629 56 4 53.3137 4 50V10Z" fill="${back}"/><image href="${previewDataUrl}" x="7" y="12" width="54" height="40" preserveAspectRatio="xMidYMid slice" clip-path="url(#${safeId})"/><path d="M4 47C4 45.3431 5.34315 44 7 44H24L29 41H61C62.6569 41 64 42.3431 64 44V50C64 53.3137 61.3137 56 58 56H10C6.68629 56 4 53.3137 4 50V47Z" fill="${front}"/></svg>`;
  } else {
    wrap.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 68 60" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 10C4 6.68629 6.68629 4 10 4H24.3431C25.9344 4 27.4606 4.63214 28.5858 5.75736L32.8284 10H58C61.3137 10 64 12.6863 64 16V50C64 53.3137 61.3137 56 58 56H10C6.68629 56 4 53.3137 4 50V10Z" fill="${back}"/><path d="M4 18C4 15.7909 5.79086 14 8 14H24L29 18H60C62.2091 18 64 19.7909 64 22V50C64 53.3137 61.3137 56 58 56H10C6.68629 56 4 53.3137 4 50V18Z" fill="${front}"/></svg>`;
  }
  return wrap;
}

function createFileVisual(f, mode) {
  if (f.mimeType === FOLDER_MIME) {
    if (mode === 'grid') {
      if (folderPreviewThumbCache.has(f.id)) {
        return createFolderSvgElement(f.folderColorRgb, 68, 60, folderPreviewThumbCache.get(f.id), `fclip_${f.id}`);
      }
      const el = createFolderSvgElement(f.folderColorRgb, 68, 60);
      window.api.getFolderPreview(f.id).then((dataUrl) => {
        folderPreviewThumbCache.set(f.id, dataUrl || null);
        if (!dataUrl || !el.isConnected) return;
        el.replaceWith(createFolderSvgElement(f.folderColorRgb, 68, 60, dataUrl, `fclip_${f.id}`));
      }).catch(() => {});
      return el;
    }
    if (mode === 'list') return createFolderSvgElement(f.folderColorRgb, 22, 19);
    if (mode === 'compact') return createFolderSvgElement(f.folderColorRgb, 16, 14);
  }

  const span = document.createElement('span');
  span.textContent = getFileIcon(f);

  const cat = getFileCategory(f);
  const canPreviewThumb = (cat === 'image' || cat === 'video') && Boolean(f.thumbnailLink);
  if (!canPreviewThumb) {
    return span;
  }

  const buildThumbEl = (src) => {
    const img = document.createElement('img');
    img.src = src;
    img.alt = f.name;
    img.className = mode === 'grid' ? 'grid-thumb' : 'list-thumb';
    if (cat === 'video' && mode === 'grid') {
      const box = document.createElement('div');
      box.className = 'video-thumb-wrap';
      const badge = document.createElement('span');
      badge.className = 'video-play-badge';
      badge.textContent = '▶';
      box.append(img, badge);
      return box;
    }
    return img;
  };

  const cached = thumbCache.get(f.id);
  if (cached) {
    return buildThumbEl(cached);
  }

  // Load thumbnail via main process (handles Google OAuth & avoids 403)
  window.api.getThumbnail(f.id, f.thumbnailLink).then((dataUrl) => {
    if (!dataUrl || !span.isConnected) return;
    thumbCache.set(f.id, dataUrl);
    span.replaceWith(buildThumbEl(dataUrl));
  }).catch(() => {});

  return span;
}

function getDisplayedFiles() {
  let list = state.files.slice();
  if (state.filterType !== 'all') {
    list = list.filter((f) => getFileCategory(f) === state.filterType);
  }
  if (state.filterColor) {
    list = list.filter(
      (f) => f.mimeType === FOLDER_MIME && (f.folderColorRgb || '#8f8f8f').toLowerCase() === state.filterColor
    );
  }

  list.sort((a, b) => {
    const aFolder = a.mimeType === FOLDER_MIME ? 0 : 1;
    const bFolder = b.mimeType === FOLDER_MIME ? 0 : 1;
    if (aFolder !== bFolder) return aFolder - bFolder; // Folders always stay grouped on top

    switch (state.sortBy) {
      case 'name_desc':
        return (b.name || '').localeCompare(a.name || '', 'vi');
      case 'date_desc':
        return new Date(b.modifiedTime || 0) - new Date(a.modifiedTime || 0);
      case 'date_asc':
        return new Date(a.modifiedTime || 0) - new Date(b.modifiedTime || 0);
      case 'size_desc':
        return (Number(b.size) || 0) - (Number(a.size) || 0);
      case 'size_asc':
        return (Number(a.size) || 0) - (Number(b.size) || 0);
      case 'type_asc': {
        const extA = getFileExt(a.name) || a.mimeType || '';
        const extB = getFileExt(b.name) || b.mimeType || '';
        return extA.localeCompare(extB) || (a.name || '').localeCompare(b.name || '', 'vi');
      }
      case 'name_asc':
      default:
        return (a.name || '').localeCompare(b.name || '', 'vi');
    }
  });

  return list;
}

function applyViewModeUI() {
  const isGrid = state.viewMode === 'grid';
  const isCompact = state.viewMode === 'compact';
  const isList = !isGrid && !isCompact;
  viewListBtn.classList.toggle('active', isList);
  viewCompactBtn.classList.toggle('active', isCompact);
  viewGridBtn.classList.toggle('active', isGrid);
  fileTable.classList.toggle('hidden', !isList);
  fileCompact.classList.toggle('hidden', !isCompact);
  fileGrid.classList.toggle('hidden', !isGrid);
}

function syncSettingsUI(s) {
  quickThreadInput.value = s.concurrency;
  setConcurrency.value = s.concurrency;
  setConcurrencyVal.textContent = s.concurrency;
  setSegments.value = s.downloadSegments;
  setSegmentsVal.textContent = s.downloadSegments;
  setChunkSize.value = String(s.uploadChunkSizeMB);
  setDownloadDir.value = s.downloadDir;
  if (ldPcDest) ldPcDest.textContent = s.downloadDir || '';
  setClientId.value = s.clientId || '';
  setClientSecret.value = s.clientSecret || '';
  setBackgroundPath.value = s.backgroundImagePath || '';
  setGlassBlur.checked = Boolean(s.glassBlurEnabled);
}

function updateAuthUI(auth) {
  state.loggedIn = Boolean(auth.loggedIn);
  if (state.loggedIn) {
    authBtn.textContent = 'Đăng xuất';
    authBtn.className = 'btn btn-secondary btn-sm';
    userChip.classList.remove('hidden');
    storageLoggedOut.classList.add('hidden');
    userEmail.textContent = auth.user?.email || 'Đã kết nối';
    if (auth.storageQuota?.limit) {
      const limit = Number(auth.storageQuota.limit);
      const usage = Number(auth.storageQuota.usage) || 0;
      const free = Math.max(0, limit - usage);
      const pct = limit > 0 ? Math.min(100, (usage / limit) * 100) : 0;
      storageBarFill.style.width = `${pct.toFixed(1)}%`;
      quotaText.textContent = `Trống: ${formatBytes(free)} (${formatBytes(usage)} / ${formatBytes(limit)})`;
    } else if (auth.storageQuota?.usage) {
      storageBarFill.style.width = '10%';
      quotaText.textContent = `Đã dùng: ${formatBytes(auth.storageQuota.usage)} (Không giới hạn)`;
    }
  } else {
    authBtn.textContent = 'Đăng nhập';
    authBtn.className = 'btn btn-primary btn-sm';
    userChip.classList.add('hidden');
    storageLoggedOut.classList.remove('hidden');
    fileListBody.innerHTML =
      '<tr><td colspan="4" class="empty-state">Nhấn "Đăng nhập" để duyệt và truyền tải file Google Drive.</td></tr>';
    fileGrid.innerHTML =
      '<div class="empty-state" style="grid-column: 1 / -1;">Nhấn "Đăng nhập" để duyệt và truyền tải file Google Drive.</div>';
    fileCompact.innerHTML =
      '<div class="empty-state" style="grid-column: 1 / -1;">Nhấn "Đăng nhập" để duyệt và truyền tải file Google Drive.</div>';
  }
}

// --- Auth Actions ---
authBtn.addEventListener('click', async () => {
  if (state.loggedIn) {
    await window.api.logout();
    updateAuthUI({ loggedIn: false });
    showToast('Đã đăng xuất Google Drive.');
  } else {
    try {
      authBtn.disabled = true;
      authBtn.textContent = 'Đang mở trình duyệt...';
      const res = await window.api.login();
      updateAuthUI(res);
      showToast('Đăng nhập thành công!', 'success');
      await loadDriveFiles();
    } catch (err) {
      showToast(err.message, 'error');
      if (err.message.includes('Client ID')) {
        settingsModal.classList.remove('hidden');
      }
      updateAuthUI({ loggedIn: false });
    } finally {
      authBtn.disabled = false;
    }
  }
});

// --- Drive Browser ---
function showExplorerView() {
  document.querySelector('.addr-icon').textContent = '☁️';
  searchInput.placeholder = '🔍 Tìm trên Drive...';
  linkDownloadView.classList.add('hidden');
  document.getElementById('localView')?.classList.add('hidden');
  sideLinkDownloadBtn.classList.remove('active');
  folderHeroEl.classList.remove('hidden');
  sortBarEl.classList.remove('hidden');
  tableWrapEl.classList.remove('hidden');
}

function showLinkDownloadView() {
  folderHeroEl.classList.add('hidden');
  sortBarEl.classList.add('hidden');
  tableWrapEl.classList.add('hidden');
  document.getElementById('localView')?.classList.add('hidden');
  linkDownloadView.classList.remove('hidden');
  sideMyDriveBtn.classList.remove('active');
  openTrashBtn.classList.remove('active');
  sideLinkDownloadBtn.classList.add('active');
  if (ldPcDest && !state.linkPcDir && state.settings?.downloadDir) {
    state.linkPcDir = state.settings.downloadDir;
  }
  if (ldPcDest) {
    ldPcDest.textContent = state.linkPcDir || state.settings?.downloadDir || '';
  }
  if (!state.linkDriveTarget) {
    const folder = currentFolder();
    state.linkDriveTarget = folder.id === 'trash'
      ? { id: 'root', name: 'My Drive' }
      : { id: folder.id, name: folder.name };
  }
  if (ldDriveDest) {
    ldDriveDest.textContent = state.linkDriveTarget.name;
  }
  linkInputArea.focus();
}

ldChoosePcDirBtn.addEventListener('click', async () => {
  const dir = await window.api.chooseDownloadDir();
  if (dir) {
    state.linkPcDir = dir;
    ldPcDest.textContent = dir;
  }
});

let dpBreadcrumbsStack = [{ id: 'root', name: 'My Drive' }];
let dpSelectedFolder = null;

async function loadDrivePickerFolder() {
  const cur = dpBreadcrumbsStack[dpBreadcrumbsStack.length - 1];
  dpSelectedFolder = null;
  confirmDrivePickerBtn.textContent = `Chọn "${cur.name}"`;

  dpBreadcrumbs.innerHTML = '';
  dpBreadcrumbsStack.forEach((b, idx) => {
    const span = document.createElement('span');
    span.className = `crumb ${idx === dpBreadcrumbsStack.length - 1 ? 'active' : ''}`;
    span.textContent = b.name;
    span.addEventListener('click', () => {
      dpBreadcrumbsStack = dpBreadcrumbsStack.slice(0, idx + 1);
      loadDrivePickerFolder();
    });
    dpBreadcrumbs.appendChild(span);
    if (idx < dpBreadcrumbsStack.length - 1) {
      const sep = document.createElement('span');
      sep.className = 'muted';
      sep.textContent = '/';
      dpBreadcrumbs.appendChild(sep);
    }
  });

  dpFolderList.innerHTML = '<div class="muted small" style="padding:12px;">Đang tải thư mục...</div>';
  try {
    const res = await window.api.listFiles({ folderId: cur.id });
    const folders = (res.files || []).filter((f) => f.mimeType === FOLDER_MIME);
    if (!folders.length) {
      dpFolderList.innerHTML = '<div class="muted small" style="padding:12px;">Không có thư mục con.</div>';
      return;
    }
    dpFolderList.innerHTML = '';
    for (const f of folders) {
      const btn = document.createElement('button');
      btn.className = 'dp-folder-item';
      btn.innerHTML = `<span>📁</span><span></span>`;
      btn.querySelector('span:last-child').textContent = f.name;
      btn.addEventListener('click', () => {
        dpFolderList.querySelectorAll('.dp-folder-item').forEach((el) => el.classList.remove('selected'));
        btn.classList.add('selected');
        dpSelectedFolder = { id: f.id, name: f.name };
        confirmDrivePickerBtn.textContent = `Chọn "${f.name}"`;
      });
      btn.addEventListener('dblclick', () => {
        dpBreadcrumbsStack.push({ id: f.id, name: f.name });
        loadDrivePickerFolder();
      });
      dpFolderList.appendChild(btn);
    }
  } catch (err) {
    dpFolderList.innerHTML = `<div class="muted small" style="padding:12px;">Lỗi: ${err.message}</div>`;
  }
}

ldChooseDriveDirBtn.addEventListener('click', () => {
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập Google Drive trước.', 'error');
  dpBreadcrumbsStack = [{ id: 'root', name: 'My Drive' }];
  drivePickerModal.classList.remove('hidden');
  loadDrivePickerFolder();
});

closeDrivePickerBtn.addEventListener('click', () => drivePickerModal.classList.add('hidden'));
cancelDrivePickerBtn.addEventListener('click', () => drivePickerModal.classList.add('hidden'));
confirmDrivePickerBtn.addEventListener('click', () => {
  const chosen = dpSelectedFolder || dpBreadcrumbsStack[dpBreadcrumbsStack.length - 1];
  state.linkDriveTarget = chosen;
  ldDriveDest.textContent = chosen.name;
  drivePickerModal.classList.add('hidden');
});

sideLinkDownloadBtn.addEventListener('click', showLinkDownloadView);

// --- Tiến trình xử lý link (phân tích / liệt kê / sao chép / xếp hàng) ---
function resetLinkProgress() {
  ldProgressWrap.classList.add('hidden');
  ldProgressWrap.classList.remove('is-indeterminate');
  ldProgressBar.style.width = '0%';
  ldProgressText.classList.add('hidden');
  ldProgressText.textContent = '';
}

/**
 * percent: undefined = giữ nguyên thanh, null = chạy vô định, số = phần trăm cụ thể
 */
function setLinkProgress(percent, text) {
  ldProgressWrap.classList.remove('hidden');
  if (percent !== undefined) {
    if (percent === null) {
      ldProgressWrap.classList.add('is-indeterminate');
    } else {
      ldProgressWrap.classList.remove('is-indeterminate');
      const clamped = Math.max(0, Math.min(100, percent));
      ldProgressBar.style.width = `${clamped.toFixed(1)}%`;
    }
  }
  if (text !== undefined) {
    ldProgressText.classList.remove('hidden');
    ldProgressText.textContent = text;
  }
}

function handleLinkProgress(p) {
  if (!p) return;
  const total = p.total || 1;
  const idx = p.index || 0;
  const label = p.action === 'saveToDrive' ? 'Lưu vào Drive' : 'Tải về PC';

  const lines = [];
  lines.push(idx > 0 ? `${label} • liên kết ${Math.min(idx, total)}/${total}` : `${label} • ${total} liên kết`);
  if (p.message) lines.push(p.message);
  if (p.errors?.length) lines.push(`⚠ ${p.errors.length} lỗi`);
  const text = lines.join('\n');

  let percent;
  if (p.phase === 'start') {
    percent = 0;
  } else if (p.phase === 'done') {
    percent = 100;
  } else if (p.phase === 'copy' && p.fileTotal > 0) {
    percent = ((Math.max(idx - 1, 0) + (p.fileCopied || 0) / p.fileTotal) / total) * 100;
  } else if (p.phase === 'queued' || p.phase === 'queue') {
    percent = (Math.min(idx, total) / total) * 100;
  } else if (p.phase === 'error') {
    percent = undefined; // giữ nguyên thanh khi báo lỗi
  } else {
    percent = null; // đang liệt kê / chưa xác định
  }

  setLinkProgress(percent, text);
}

window.api.onLinkProgress(handleLinkProgress);

ldClearBtn.addEventListener('click', () => {
  linkInputArea.value = '';
  ldStatusBox.classList.add('hidden');
  resetLinkProgress();
  linkInputArea.focus();
});

ldDownloadPcBtn.addEventListener('click', async () => {
  // Link ngoài Google Drive (host bất kỳ) tải được mà không cần đăng nhập;
  // link Drive sẽ được main process báo lỗi rõ ràng nếu chưa đăng nhập.
  const links = linkInputArea.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!links.length) return showToast('Vui lòng dán ít nhất 1 liên kết.', 'error');

  try {
    ldDownloadPcBtn.disabled = true;
    ldSaveDriveBtn.disabled = true;
    ldStatusBox.classList.add('hidden');
    ldStatusBox.textContent = '';
    resetLinkProgress();
    setLinkProgress(0, `Tải về PC • ${links.length} liên kết\nĐang phân tích liên kết...`);
    const res = await window.api.downloadFromLinksToPc(links, state.linkPcDir || state.settings?.downloadDir);
    const msgs = [];
    if (res.count > 0) msgs.push(`✓ Đã thêm ${res.count} tệp vào hàng đợi tải về PC.`);
    if (res.errors?.length) msgs.push(`⚠ Lỗi:\n${res.errors.join('\n')}`);
    setLinkProgress(100, `Tải về PC • hoàn tất\n${res.count || 0} tệp trong hàng đợi${res.errors?.length ? ` • ⚠ ${res.errors.length} lỗi` : ''}`);
    ldStatusBox.classList.remove('hidden');
    ldStatusBox.textContent = msgs.join('\n\n') || 'Không có tệp nào được thêm.';
    if (res.count > 0) showToast(`Đã thêm ${res.count} tệp vào hàng đợi tải về PC.`, 'success');
  } catch (err) {
    setLinkProgress(undefined, `Tải về PC • lỗi\n${err.message}`);
    ldStatusBox.classList.remove('hidden');
    ldStatusBox.textContent = `Lỗi: ${err.message}`;
    showToast(err.message, 'error');
  } finally {
    ldDownloadPcBtn.disabled = false;
    ldSaveDriveBtn.disabled = false;
  }
});

ldSaveDriveBtn.addEventListener('click', async () => {
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập Google Drive trước.', 'error');
  const links = linkInputArea.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!links.length) return showToast('Vui lòng dán ít nhất 1 liên kết.', 'error');

  const targetFolderId = state.linkDriveTarget?.id || (currentFolderId() === 'trash' ? 'root' : currentFolderId());
  try {
    ldDownloadPcBtn.disabled = true;
    ldSaveDriveBtn.disabled = true;
    ldStatusBox.classList.add('hidden');
    ldStatusBox.textContent = '';
    resetLinkProgress();
    setLinkProgress(0, `Lưu vào Drive • ${links.length} liên kết\nĐang phân tích liên kết...`);
    const res = await window.api.saveLinksToDrive(links, targetFolderId);
    const msgs = [];
    if (res.copiedCount > 0) {
      msgs.push(`✓ Đã sao chép trực tiếp ${res.copiedCount} tệp vào Google Drive.`);
      loadDriveFiles();
    }
    if (res.queuedCount > 0) {
      msgs.push(`✓ Đã thêm ${res.queuedCount} liên kết tải và upload vào Google Drive.`);
    }
    if (res.errors?.length) msgs.push(`⚠ Lỗi:\n${res.errors.join('\n')}`);
    setLinkProgress(
      100,
      `Lưu vào Drive • hoàn tất\n${res.copiedCount || 0} tệp sao chép trên server • ${res.queuedCount || 0} tệp qua hàng đợi${res.errors?.length ? ` • ⚠ ${res.errors.length} lỗi` : ''}`
    );
    ldStatusBox.classList.remove('hidden');
    ldStatusBox.textContent = msgs.join('\n\n') || 'Không có tệp nào được lưu.';
    if (res.copiedCount > 0 || res.queuedCount > 0) {
      showToast('Đã xử lý lưu liên kết vào Google Drive.', 'success');
    }
  } catch (err) {
    setLinkProgress(undefined, `Lưu vào Drive • lỗi\n${err.message}`);
    ldStatusBox.classList.remove('hidden');
    ldStatusBox.textContent = `Lỗi: ${err.message}`;
    showToast(err.message, 'error');
  } finally {
    ldDownloadPcBtn.disabled = false;
    ldSaveDriveBtn.disabled = false;
  }
});

async function loadDriveFiles() {
  showExplorerView();
  if (!state.loggedIn) return;
  fileListBody.innerHTML = '<tr><td colspan="4" class="empty-state">Đang tải danh sách...</td></tr>';
  fileGrid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;">Đang tải danh sách...</div>';
  fileCompact.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;">Đang tải danh sách...</div>';
  state.selectedIds.clear();
  selectAllCheck.checked = false;
  updateDownloadBtn();

  try {
    const res = await window.api.listFiles({
      folderId: currentFolderId(),
      search: state.searchQuery
    });
    state.files = res.files || [];
    renderBreadcrumbs();
    renderFileList();
  } catch (err) {
    const errHtml = `Lỗi: ${err.message}`;
    fileListBody.innerHTML = `<tr><td colspan="4" class="empty-state">${errHtml}</td></tr>`;
    fileGrid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${errHtml}</div>`;
    fileCompact.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${errHtml}</div>`;
    showToast(errHtml, 'error');
  }
}

const navHistory = [[{ id: 'root', name: 'My Drive' }]];
let navHistoryIdx = 0;

function pushNavHistory() {
  const snap = state.breadcrumbs.map((b) => ({ ...b }));
  const cur = navHistory[navHistoryIdx];
  if (cur && cur.length === snap.length && cur[cur.length - 1].id === snap[snap.length - 1].id) {
    return;
  }
  navHistory.splice(navHistoryIdx + 1);
  navHistory.push(snap);
  navHistoryIdx = navHistory.length - 1;
}

function updateNavButtons() {
  navBackBtn.disabled = navHistoryIdx <= 0;
  navForwardBtn.disabled = navHistoryIdx >= navHistory.length - 1;
  navUpBtn.disabled = state.breadcrumbs.length <= 1;
}

function updateHeroAndCategoryCounts() {
  const folder = currentFolder();
  const isTrash = folder.id === 'trash';
  heroIcon.textContent = isTrash ? '🗑️' : (folder.id === 'root' ? '☁️' : '📁');
  heroTitle.textContent = state.searchQuery ? `Tìm kiếm: "${state.searchQuery}"` : folder.name;

  let folderCount = 0;
  let imageCount = 0;
  let videoCount = 0;
  let docCount = 0;
  let archCount = 0;
  let totalBytes = 0;

  for (const f of state.files) {
    const cat = getFileCategory(f);
    if (cat === 'folder') folderCount++;
    else {
      totalBytes += Number(f.size) || 0;
      if (cat === 'image') imageCount++;
      else if (cat === 'video') videoCount++;
      else if (cat === 'document') docCount++;
      else if (cat === 'archive') archCount++;
    }
  }
  const fileCount = state.files.length - folderCount;
  heroMeta.textContent = `${folderCount} thư mục • ${fileCount} tệp • ${formatBytes(totalBytes)}`;

  document.getElementById('catCountAll').textContent = String(state.files.length);
  document.getElementById('catCountFolder').textContent = String(folderCount);
  document.getElementById('catCountImage').textContent = String(imageCount);
  document.getElementById('catCountVideo').textContent = String(videoCount);
  document.getElementById('catCountDoc').textContent = String(docCount);
  document.getElementById('catCountArch').textContent = String(archCount);
  renderColorFilterBar();
}

function renderColorFilterBar() {
  if (!colorFilterBar) return;
  const usedColors = new Map();
  for (const f of state.files) {
    if (f.mimeType !== FOLDER_MIME) continue;
    const raw = (f.folderColorRgb || '').toLowerCase();
    if (raw && raw !== '#8f8f8f' && raw !== '#5f6368') {
      usedColors.set(raw, (usedColors.get(raw) || 0) + 1);
    }
  }
  if (usedColors.size === 0) {
    colorFilterBar.classList.add('hidden');
    if (state.filterColor) state.filterColor = '';
    return;
  }

  colorFilterBar.classList.remove('hidden');
  colorFilterBar.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.className = `color-filter-all ${!state.filterColor ? 'active' : ''}`;
  allBtn.title = 'Hiện tất cả màu';
  allBtn.addEventListener('click', () => {
    state.filterColor = '';
    renderColorFilterBar();
    renderFileList();
  });
  colorFilterBar.appendChild(allBtn);

  for (const [hex, count] of usedColors.entries()) {
    const btn = document.createElement('button');
    btn.className = `color-filter-btn ${state.filterColor === hex ? 'active' : ''}`;
    btn.style.background = hex;
    const colorInfo = DRIVE_FOLDER_COLORS.find((c) => c.hex === hex);
    btn.title = `${colorInfo ? colorInfo.name : hex} (${count} thư mục)`;
    btn.addEventListener('click', () => {
      state.filterColor = state.filterColor === hex ? '' : hex;
      renderColorFilterBar();
      renderFileList();
    });
    colorFilterBar.appendChild(btn);
  }
}

function renderBreadcrumbs() {
  if (window.localNavActive && window.localNavActive()) {
    window.renderLocalBreadcrumbs();
    return;
  }
  pushNavHistory();
  updateNavButtons();
  const isTrash = currentFolderId() === 'trash';
  openTrashBtn.classList.toggle('active', isTrash);
  sideMyDriveBtn.classList.toggle('active', !isTrash && state.filterType === 'all');
  if (newFolderBtn) newFolderBtn.classList.toggle('hidden', isTrash);
  emptyTrashBtn.classList.toggle('hidden', !isTrash);
  updateHeroAndCategoryCounts();
  breadcrumbsEl.innerHTML = '';
  state.breadcrumbs.forEach((b, idx) => {
    const span = document.createElement('span');
    span.className = `crumb ${idx === state.breadcrumbs.length - 1 ? 'active' : ''}`;
    span.textContent = b.name;
    span.addEventListener('click', () => {
      state.breadcrumbs = state.breadcrumbs.slice(0, idx + 1);
      state.searchQuery = '';
      searchInput.value = '';
      loadDriveFiles();
    });
    breadcrumbsEl.appendChild(span);
    if (idx < state.breadcrumbs.length - 1) {
      const sep = document.createElement('span');
      sep.className = 'muted';
      sep.textContent = '/';
      breadcrumbsEl.appendChild(sep);
    }
  });
}

function isPreviewableMedia(f) {
  const cat = getFileCategory(f);
  return cat === 'image' || cat === 'video';
}

let previewMediaList = [];
let previewMediaIndex = -1;

async function openMediaPreview(file) {
  const visible = getDisplayedFiles();
  previewMediaList = visible.filter(isPreviewableMedia);
  previewMediaIndex = previewMediaList.findIndex((item) => item.id === file.id);
  if (previewMediaIndex < 0) {
    previewMediaList = [file];
    previewMediaIndex = 0;
  }
  await showMediaAtIndex(previewMediaIndex);
}

async function showMediaAtIndex(index) {
  if (index < 0 || index >= previewMediaList.length) return;
  previewMediaIndex = index;
  const file = previewMediaList[index];
  const isVideo = getFileCategory(file) === 'video';

  mediaTitle.textContent = `${file.name}${file.size ? ` (${formatBytes(file.size)})` : ''} — ${index + 1}/${previewMediaList.length}`;
  mediaPrevBtn.disabled = index <= 0;
  mediaNextBtn.disabled = index >= previewMediaList.length - 1;

  mediaVideo.pause();
  mediaVideo.removeAttribute('src');
  mediaVideo.load();
  mediaImg.classList.add('hidden');
  mediaVideo.classList.add('hidden');
  mediaLoading.classList.remove('hidden');
  mediaModal.classList.remove('hidden');

  try {
    if (isVideo) {
      const streamUrl = await window.api.getMediaPreviewUrl(file.id);
      if (previewMediaList[previewMediaIndex]?.id !== file.id) return;
      mediaVideo.src = streamUrl;
      mediaVideo.onloadeddata = () => mediaLoading.classList.add('hidden');
      mediaVideo.onerror = () => {
        mediaLoading.classList.add('hidden');
        showToast('Không thể phát trực tiếp định dạng video này.', 'error');
      };
      mediaVideo.classList.remove('hidden');
    } else {
      // Show small cached thumbnail immediately while fetching crisp 1600px preview
      const smallCached = thumbCache.get(file.id);
      if (smallCached) {
        mediaImg.src = smallCached;
        mediaImg.classList.remove('hidden');
      }

      let previewSrc = null;
      if (file.thumbnailLink) {
        previewSrc = await window.api.getThumbnail(file.id, file.thumbnailLink, 1600);
      }
      if (!previewSrc) {
        previewSrc = await window.api.getMediaPreviewUrl(file.id);
      }
      if (previewMediaList[previewMediaIndex]?.id !== file.id) return;

      mediaImg.onload = () => mediaLoading.classList.add('hidden');
      mediaImg.onerror = () => {
        mediaLoading.classList.add('hidden');
        showToast('Không thể tải ảnh xem trước.', 'error');
      };
      mediaImg.src = previewSrc;
      mediaImg.classList.remove('hidden');

      // Preload adjacent images in background for instant next/prev
      [index + 1, index - 1].forEach((adjIdx) => {
        const adj = previewMediaList[adjIdx];
        if (adj && adj.thumbnailLink && getFileCategory(adj) === 'image') {
          window.api.getThumbnail(adj.id, adj.thumbnailLink, 1600).catch(() => {});
        }
      });
    }
  } catch (err) {
    mediaLoading.classList.add('hidden');
    showToast(`Lỗi xem trước: ${err.message}`, 'error');
  }
}

function closeMediaPreview() {
  mediaVideo.pause();
  mediaVideo.removeAttribute('src');
  mediaVideo.load();
  mediaImg.removeAttribute('src');
  mediaModal.classList.add('hidden');
}

closeMediaBtn.addEventListener('click', closeMediaPreview);
mediaBackdrop.addEventListener('click', closeMediaPreview);
mediaPrevBtn.addEventListener('click', () => showMediaAtIndex(previewMediaIndex - 1));
mediaNextBtn.addEventListener('click', () => showMediaAtIndex(previewMediaIndex + 1));
mediaDownloadBtn.addEventListener('click', () => {
  const file = previewMediaList[previewMediaIndex];
  if (file) startDownload([file]);
});
mediaOpenDriveBtn.addEventListener('click', () => {
  const file = previewMediaList[previewMediaIndex];
  if (!file) return;
  const url = file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;
  window.api.openExternal(url);
});

function isCutId(id) {
  return Boolean(state.clipboard && state.clipboard.items.some((it) => it.id === id));
}

function handleItemSelectionClick(e, f, idx, visibleFiles) {
  const isToggle = e.ctrlKey || e.metaKey || state.multiSelectMode;
  if (e.shiftKey && state.lastSelectedIndex >= 0 && state.lastSelectedIndex < visibleFiles.length) {
    const start = Math.min(state.lastSelectedIndex, idx);
    const end = Math.max(state.lastSelectedIndex, idx);
    if (!e.ctrlKey && !e.metaKey && !state.multiSelectMode) {
      state.selectedIds.clear();
    }
    for (let i = start; i <= end; i++) {
      state.selectedIds.add(visibleFiles[i].id);
    }
  } else if (isToggle) {
    if (state.selectedIds.has(f.id)) state.selectedIds.delete(f.id);
    else state.selectedIds.add(f.id);
    state.lastSelectedIndex = idx;
  } else {
    state.selectedIds.clear();
    state.selectedIds.add(f.id);
    state.lastSelectedIndex = idx;
  }
  updateDownloadBtn();
  renderFileList();
}

function renderFileList() {
  applyViewModeUI();
  const visibleFiles = getDisplayedFiles();
  if (!visibleFiles.length) {
    const msg = state.files.length ? 'Không có file nào khớp bộ lọc.' : 'Thư mục trống.';
    fileListBody.innerHTML = `<tr><td colspan="4" class="empty-state">${msg}</td></tr>`;
    fileGrid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${msg}</div>`;
    fileCompact.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${msg}</div>`;
    return;
  }

  if (state.viewMode === 'compact') {
    fileCompact.innerHTML = '';
    visibleFiles.forEach((f, idx) => {
      const isFolder = f.mimeType === FOLDER_MIME;
      const item = document.createElement('div');
      item.className = `compact-item ${state.selectedIds.has(f.id) ? 'selected' : ''} ${isCutId(f.id) ? 'is-cut' : ''}`;
      item.title = `${f.name}${isFolder ? ' (Thư mục)' : f.size ? ` (${formatBytes(f.size)})` : ''}`;

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'compact-check';
      cb.checked = state.selectedIds.has(f.id);
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        if (cb.checked) state.selectedIds.add(f.id);
        else state.selectedIds.delete(f.id);
        state.lastSelectedIndex = idx;
        item.classList.toggle('selected', cb.checked);
        updateDownloadBtn();
      });

      const iconEl = createFileVisual(f, 'compact');
      iconEl.classList.add('compact-icon');

      const nameEl = document.createElement('span');
      nameEl.className = 'compact-name';
      nameEl.textContent = f.name;

      item.addEventListener('click', (e) => {
        handleItemSelectionClick(e, f, idx, visibleFiles);
      });

      if (isFolder) {
        item.addEventListener('dblclick', () => {
          state.breadcrumbs.push({ id: f.id, name: f.name });
          state.searchQuery = '';
          searchInput.value = '';
          loadDriveFiles();
        });
      } else if (isPreviewableMedia(f)) {
        item.addEventListener('dblclick', () => openMediaPreview(f));
      }

      item.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!state.selectedIds.has(f.id)) {
          state.selectedIds.clear();
          state.selectedIds.add(f.id);
          state.lastSelectedIndex = idx;
          updateDownloadBtn();
          renderFileList();
        }
        openContextMenu(e.clientX, e.clientY, f);
      });

      item.append(cb, iconEl, nameEl);
      fileCompact.appendChild(item);
    });
    return;
  }

  if (state.viewMode === 'grid') {
    fileGrid.innerHTML = '';
    visibleFiles.forEach((f, idx) => {
      const isFolder = f.mimeType === FOLDER_MIME;
      const card = document.createElement('div');
      card.className = `grid-card ${state.selectedIds.has(f.id) ? 'selected' : ''} ${isCutId(f.id) ? 'is-cut' : ''}`;

      const top = document.createElement('div');
      top.className = 'grid-card-top';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.selectedIds.has(f.id);
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        if (cb.checked) state.selectedIds.add(f.id);
        else state.selectedIds.delete(f.id);
        state.lastSelectedIndex = idx;
        card.classList.toggle('selected', cb.checked);
        updateDownloadBtn();
      });

      top.append(cb);

      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!state.selectedIds.has(f.id)) {
          state.selectedIds.clear();
          state.selectedIds.add(f.id);
          state.lastSelectedIndex = idx;
          updateDownloadBtn();
          renderFileList();
        }
        openContextMenu(e.clientX, e.clientY, f);
      });

      const iconEl = document.createElement('div');
      iconEl.className = 'grid-card-icon';
      iconEl.appendChild(createFileVisual(f, 'grid'));

      const nameEl = document.createElement('div');
      nameEl.className = 'grid-card-name';
      nameEl.textContent = f.name;
      nameEl.title = f.name;

      card.addEventListener('click', (e) => {
        handleItemSelectionClick(e, f, idx, visibleFiles);
      });

      if (isFolder) {
        card.addEventListener('dblclick', () => {
          state.breadcrumbs.push({ id: f.id, name: f.name });
          state.searchQuery = '';
          searchInput.value = '';
          loadDriveFiles();
        });
        card.append(top, iconEl, nameEl);
      } else {
        if (isPreviewableMedia(f)) {
          card.addEventListener('dblclick', () => openMediaPreview(f));
        }
        const metaEl = document.createElement('div');
        metaEl.className = 'grid-card-meta';
        metaEl.textContent = f.size ? formatBytes(f.size) : 'Google Doc';
        card.append(top, iconEl, nameEl, metaEl);
      }
      fileGrid.appendChild(card);
    });
    return;
  }

  fileListBody.innerHTML = '';
  visibleFiles.forEach((f, idx) => {
    const isFolder = f.mimeType === FOLDER_MIME;
    const tr = document.createElement('tr');
    tr.className = `${state.selectedIds.has(f.id) ? 'selected' : ''} ${isCutId(f.id) ? 'is-cut' : ''}`;

    const tdCheck = document.createElement('td');
    tdCheck.className = 'col-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.selectedIds.has(f.id);
    cb.addEventListener('click', (e) => e.stopPropagation());
    cb.addEventListener('change', () => {
      if (cb.checked) state.selectedIds.add(f.id);
      else state.selectedIds.delete(f.id);
      state.lastSelectedIndex = idx;
      tr.classList.toggle('selected', cb.checked);
      updateDownloadBtn();
    });
    tdCheck.appendChild(cb);

    const tdName = document.createElement('td');
    const nameWrap = document.createElement('div');
    nameWrap.className = 'file-name-cell';
    const nameText = document.createElement('span');
    nameText.className = 'name-text';
    nameText.textContent = f.name;
    nameWrap.append(createFileVisual(f, 'list'), nameText);
    if (isFolder) {
      tr.addEventListener('dblclick', () => {
        state.breadcrumbs.push({ id: f.id, name: f.name });
        state.searchQuery = '';
        searchInput.value = '';
        loadDriveFiles();
      });
    } else if (isPreviewableMedia(f)) {
      tr.addEventListener('dblclick', () => openMediaPreview(f));
    }
    tdName.appendChild(nameWrap);

    const tdSize = document.createElement('td');
    tdSize.className = 'col-size';
    tdSize.textContent = isFolder ? 'Thư mục' : f.size ? formatBytes(f.size) : 'Google Doc';

    const tdDate = document.createElement('td');
    tdDate.className = 'col-date';
    tdDate.textContent = f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString('vi-VN') : '';

    tr.addEventListener('click', (e) => {
      handleItemSelectionClick(e, f, idx, visibleFiles);
    });

    tr.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!state.selectedIds.has(f.id)) {
        state.selectedIds.clear();
        state.selectedIds.add(f.id);
        state.lastSelectedIndex = idx;
        updateDownloadBtn();
        renderFileList();
      }
      openContextMenu(e.clientX, e.clientY, f);
    });

    tr.append(tdCheck, tdName, tdSize, tdDate);
    fileListBody.appendChild(tr);
  });
}

function updateDownloadBtn() {
  if (!downloadSelectedBtn) return;
  downloadSelectedBtn.disabled = state.selectedIds.size === 0;
  downloadSelectedBtn.textContent = state.selectedIds.size
    ? `↓ Tải (${state.selectedIds.size})`
    : '↓ Tải đã chọn';
}

selectAllCheck.addEventListener('change', () => {
  if (selectAllCheck.checked) {
    state.files.forEach((f) => state.selectedIds.add(f.id));
  } else {
    state.selectedIds.clear();
  }
  renderFileList();
  updateDownloadBtn();
});

async function startDownload(items) {
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập trước.', 'error');
  try {
    const count = await window.api.downloadItems(items, state.settings?.downloadDir);
    showToast(`Đã thêm ${count} file vào hàng đợi tải xuống.`, 'success');
  } catch (err) {
    showToast(`Lỗi tải xuống: ${err.message}`, 'error');
  }
}

downloadSelectedBtn?.addEventListener('click', () => {
  const items = state.files.filter((f) => state.selectedIds.has(f.id));
  if (items.length) startDownload(items);
});

refreshBtn.addEventListener('click', () => {
  if (window.localNavActive && window.localNavActive()) return window.localNav('refresh');
  loadDriveFiles();
});

multiSelectBtn.addEventListener('click', () => {
  state.multiSelectMode = !state.multiSelectMode;
  multiSelectBtn.classList.toggle('active', state.multiSelectMode);
  explorerPanelEl.classList.toggle('multi-select-active', state.multiSelectMode);
  if (!state.multiSelectMode) {
    state.selectedIds.clear();
    selectAllCheck.checked = false;
    updateDownloadBtn();
    renderFileList();
  }
});

viewListBtn.addEventListener('click', () => {
  state.viewMode = 'list';
  localStorage.setItem('gdrive_view_mode', 'list');
  renderFileList();
});

viewCompactBtn.addEventListener('click', () => {
  state.viewMode = 'compact';
  localStorage.setItem('gdrive_view_mode', 'compact');
  renderFileList();
});

viewGridBtn.addEventListener('click', () => {
  state.viewMode = 'grid';
  localStorage.setItem('gdrive_view_mode', 'grid');
  renderFileList();
});

function setCategoryFilter(cat) {
  state.filterType = cat || 'all';
  document.querySelectorAll('#categoryPills .cat-pill').forEach((p) => {
    p.classList.toggle('active', p.getAttribute('data-cat') === state.filterType);
  });
  document.querySelectorAll('.sidebar-item[data-filter]').forEach((s) => {
    s.classList.toggle('active', s.getAttribute('data-filter') === state.filterType);
  });
  sideMyDriveBtn.classList.toggle('active', currentFolderId() !== 'trash' && state.filterType === 'all');
  renderFileList();
}

document.querySelectorAll('#categoryPills .cat-pill').forEach((btn) => {
  btn.addEventListener('click', () => setCategoryFilter(btn.getAttribute('data-cat')));
});

document.querySelectorAll('.sidebar-item[data-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const f = btn.getAttribute('data-filter');
    setCategoryFilter(state.filterType === f ? 'all' : f);
  });
});

sideMyDriveBtn.addEventListener('click', () => {
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập trước.', 'error');
  state.breadcrumbs = [{ id: 'root', name: 'My Drive' }];
  state.searchQuery = '';
  searchInput.value = '';
  state.filterType = 'all';
  setCategoryFilter('all');
  loadDriveFiles();
});

const SORT_LABELS = {
  name: 'Tên',
  date: 'Thời gian',
  size: 'Kích thước',
  type: 'Định dạng'
};

function updateSortPillsUI() {
  const [field, dir] = state.sortBy.split('_');
  document.querySelectorAll('#sortPills .sort-pill').forEach((b) => {
    const f = b.getAttribute('data-field');
    const isActive = f === field;
    b.classList.toggle('active', isActive);
    if (isActive && f !== 'type') {
      b.textContent = `${SORT_LABELS[f]} ${dir === 'asc' ? '↑' : '↓'}`;
    } else {
      b.textContent = SORT_LABELS[f] || f;
    }
  });
}

document.querySelectorAll('#sortPills .sort-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    const field = btn.getAttribute('data-field');
    const [curField, curDir] = state.sortBy.split('_');
    if (field === 'type') {
      state.sortBy = 'type_asc';
    } else if (curField === field) {
      state.sortBy = `${field}_${curDir === 'asc' ? 'desc' : 'asc'}`;
    } else {
      state.sortBy = field === 'name' ? 'name_asc' : `${field}_desc`;
    }
    updateSortPillsUI();
    renderFileList();
  });
});

navBackBtn.addEventListener('click', () => {
  if (window.localNavActive && window.localNavActive()) return window.localNav('back');
  if (navHistoryIdx > 0) {
    navHistoryIdx--;
    state.breadcrumbs = navHistory[navHistoryIdx].map((b) => ({ ...b }));
    state.searchQuery = '';
    searchInput.value = '';
    loadDriveFiles();
  }
});

navForwardBtn.addEventListener('click', () => {
  if (window.localNavActive && window.localNavActive()) return window.localNav('forward');
  if (navHistoryIdx < navHistory.length - 1) {
    navHistoryIdx++;
    state.breadcrumbs = navHistory[navHistoryIdx].map((b) => ({ ...b }));
    state.searchQuery = '';
    searchInput.value = '';
    loadDriveFiles();
  }
});

navUpBtn.addEventListener('click', () => {
  if (window.localNavActive && window.localNavActive()) return window.localNav('up');
  if (state.breadcrumbs.length > 1) {
    state.breadcrumbs.pop();
    state.searchQuery = '';
    searchInput.value = '';
    loadDriveFiles();
  }
});

filterTypeSelect.addEventListener('change', () => {
  setCategoryFilter(filterTypeSelect.value);
});

sortSelect.addEventListener('change', () => {
  state.sortBy = sortSelect.value;
  renderFileList();
});

openDownloadDirBtn.addEventListener('click', async () => {
  if (state.settings?.downloadDir) {
    await window.api.openPath(state.settings.downloadDir);
  }
});

function renderContextColorPalette(file) {
  const targets = getSelectedItemsOrTarget(file).filter((it) => it.mimeType === FOLDER_MIME);
  if (!targets.length) {
    ctxColorSection.classList.add('hidden');
    return;
  }
  ctxColorSection.classList.remove('hidden');
  ctxColorPalette.innerHTML = '';
  const currentHex = (file.folderColorRgb || '#8f8f8f').toLowerCase();

  for (const c of DRIVE_FOLDER_COLORS) {
    const btn = document.createElement('button');
    btn.className = `ctx-color-swatch ${currentHex === c.hex ? 'active' : ''}`;
    btn.style.background = c.hex;
    btn.title = c.name;
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      closeContextMenu();
      try {
        await Promise.all(targets.map((t) => window.api.setFolderColor(t.id, c.hex)));
        for (const t of targets) {
          t.folderColorRgb = c.hex;
        }
        renderColorFilterBar();
        renderFileList();
        showToast(`Đã đổi màu ${targets.length} thư mục → ${c.name}.`, 'success');
      } catch (err) {
        showToast(`Lỗi gắn màu: ${err.message}`, 'error');
      }
    });
    ctxColorPalette.appendChild(btn);
  }
}

// --- Context Menu ---
function openContextMenu(x, y, file) {
  contextTargetFile = file;
  const localClip = state.localClipboard && state.localClipboard.items
    ? state.localClipboard
    : null;
  const hasPaste = Boolean((state.clipboard && state.clipboard.items.length) || localClip);

  if (!file) {
    if (!state.loggedIn) return;
    const isTrash = currentFolderId() === 'trash';
    if (isTrash && !hasPaste) return;

    ctxOpenFolderBtn.classList.add('hidden');
    ctxNewFolderBtn.classList.toggle('hidden', isTrash);
    ctxOpenDriveBtn.classList.toggle('hidden', isTrash);
    ctxShareLinkBtn.classList.add('hidden');
    ctxDownloadBtn.classList.add('hidden');
    ctxToggleFavBtn.classList.add('hidden');
    ctxColorSection.classList.add('hidden');
    ctxCopyBtn.classList.add('hidden');
    ctxCutBtn.classList.add('hidden');
    ctxRenameBtn.classList.add('hidden');
    ctxDeleteBtn.classList.add('hidden');
    ctxRestoreBtn.classList.add('hidden');
    ctxPermanentDeleteBtn.classList.add('hidden');
    ctxPasteBtn.classList.toggle('hidden', !hasPaste);
    if (hasPaste) {
      ctxPasteText.textContent = localClip
        ? `${localClip.mode === 'cut' ? 'Chuyển' : 'Tải'} ${localClip.items.length} mục từ máy tính lên đây (Ctrl+V)`
        : `Dán ${state.clipboard.items.length} mục vào đây (Ctrl+V)`;
    }
  } else if (currentFolderId() === 'trash') {
    const multiSelected = state.selectedIds.size > 1 && state.selectedIds.has(file.id);
    ctxNewFolderBtn.classList.add('hidden');
    ctxOpenFolderBtn.classList.add('hidden');
    ctxOpenDriveBtn.classList.add('hidden');
    ctxShareLinkBtn.classList.add('hidden');
    ctxDownloadBtn.classList.add('hidden');
    ctxToggleFavBtn.classList.add('hidden');
    ctxColorSection.classList.add('hidden');
    ctxCopyBtn.classList.add('hidden');
    ctxCutBtn.classList.add('hidden');
    ctxPasteBtn.classList.add('hidden');
    ctxRenameBtn.classList.add('hidden');
    ctxDeleteBtn.classList.add('hidden');
    ctxRestoreBtn.classList.remove('hidden');
    ctxPermanentDeleteBtn.classList.remove('hidden');
    ctxPermanentDeleteText.textContent = multiSelected
      ? `Xóa vĩnh viễn (${state.selectedIds.size} mục)`
      : 'Xóa vĩnh viễn';
  } else {
    const isFolder = file.mimeType === FOLDER_MIME;
    const multiSelected = state.selectedIds.size > 1 && state.selectedIds.has(file.id);

    ctxNewFolderBtn.classList.add('hidden');
    ctxOpenDriveBtn.classList.remove('hidden');
    ctxShareLinkBtn.classList.remove('hidden');
    ctxDownloadBtn.classList.remove('hidden');
    ctxToggleFavBtn.classList.remove('hidden');
    ctxCopyBtn.classList.remove('hidden');
    ctxCutBtn.classList.remove('hidden');
    ctxRenameBtn.classList.remove('hidden');
    ctxDeleteBtn.classList.remove('hidden');
    ctxRestoreBtn.classList.add('hidden');
    ctxPermanentDeleteBtn.classList.add('hidden');

    ctxDownloadText.textContent = multiSelected
      ? `Tải xuống (${state.selectedIds.size} mục đã chọn)`
      : 'Tải xuống';
    ctxOpenFolderBtn.classList.toggle('hidden', !isFolder);
    const isFav = state.favorites.some((fav) => fav.id === file.id);
    ctxToggleFavText.textContent = isFav ? 'Bỏ khỏi yêu thích' : 'Thêm vào yêu thích';
    renderContextColorPalette(file);
    ctxCopyText.textContent = multiSelected
      ? `Sao chép (${state.selectedIds.size} mục)`
      : 'Sao chép (Ctrl+C)';
    ctxCutText.textContent = multiSelected
      ? `Cắt (${state.selectedIds.size} mục)`
      : 'Cắt (Ctrl+X)';
    ctxPasteBtn.classList.toggle('hidden', !hasPaste);
    if (hasPaste) {
      ctxPasteText.textContent = localClip
        ? `${localClip.mode === 'cut' ? 'Chuyển' : 'Tải'} ${localClip.items.length} mục từ máy tính lên đây (Ctrl+V)`
        : `Dán ${state.clipboard.items.length} mục vào đây (Ctrl+V)`;
    }
    ctxDeleteText.textContent = multiSelected
      ? `Xóa (${state.selectedIds.size} mục đã chọn)`
      : 'Xóa';
  }

  contextMenu.classList.remove('hidden');
  const rect = contextMenu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - 8);
  const top = Math.min(y, window.innerHeight - rect.height - 8);
  contextMenu.style.left = `${Math.max(8, left)}px`;
  contextMenu.style.top = `${Math.max(8, top)}px`;
}

function closeContextMenu() {
  contextMenu.classList.add('hidden');
  contextTargetFile = null;
}

function getSelectedItemsOrTarget(targetFile) {
  if (state.selectedIds.size > 0 && (!targetFile || state.selectedIds.has(targetFile.id))) {
    return state.files.filter((f) => state.selectedIds.has(f.id));
  }
  return targetFile ? [targetFile] : [];
}

function cutItems(items) {
  if (!items.length) return;
  state.localClipboard = null; // clipboard Drive thay thế clipboard máy tính
  state.clipboard = { mode: 'cut', items };
  showToast(`Đã cắt ${items.length} mục. Vào thư mục đích và bấm Ctrl+V (hoặc Chuột phải → Dán).`, 'info');
  renderFileList();
}

function copyDriveItems(items) {
  if (!items.length) return;
  state.localClipboard = null;
  state.clipboard = { mode: 'copy', items };
  showToast(`Đã sao chép ${items.length} mục. Vào thư mục đích và bấm Ctrl+V (hoặc Chuột phải → Dán).`, 'info');
  renderFileList();
}

function showDriveProgress(percent, text) {
  if (!driveProgress) return;
  driveProgress.classList.remove('hidden');
  if (text !== undefined) driveProgressText.textContent = text || '';
  const track = driveProgressBar.parentElement;
  if (percent === undefined) return;
  if (percent === null) {
    track.classList.add('is-indeterminate');
    driveProgressPct.textContent = '';
    return;
  }
  const clamped = Math.max(0, Math.min(100, percent));
  track.classList.remove('is-indeterminate');
  driveProgressBar.style.width = `${clamped.toFixed(1)}%`;
  driveProgressPct.textContent = `${Math.round(clamped)}%`;
}

window.api.onDriveProgress((p) => {
  if (!p) return;
  const total = p.itemsTotal || 1;
  let percent = null;
  if (p.phase === 'start') {
    percent = 0;
  } else if (p.phase === 'done') {
    percent = 100;
  } else if (p.fileTotal > 0) {
    percent = (((p.itemsDone || 0) + (p.fileCopied || 0) / p.fileTotal) / total) * 100;
  }
  const errSuffix = p.errors && p.errors.length ? ` • ⚠ ${p.errors.length} lỗi` : '';
  showDriveProgress(percent, `${p.message || 'Đang sao chép...'}${errSuffix}`);
  if (p.phase === 'done') {
    setTimeout(() => driveProgress.classList.add('hidden'), 2500);
  }
});

async function pasteItems() {
  if (!state.loggedIn) return;
  const targetParentId = currentFolderId();
  if (targetParentId === 'trash') return showToast('Không thể dán vào Thùng rác.', 'error');

  // A) Clipboard đến từ Máy tính -> upload lên Drive (cut thì xoá bản local sau khi xong)
  const localClip = state.localClipboard;
  if (localClip && localClip.items.length) {
    const paths = localClip.items.map((it) => it.path);
    const isCut = localClip.mode === 'cut';
    try {
      const count = await window.api.uploadPaths(paths, targetParentId, isCut);
      state.localClipboard = null;
      if (typeof window.refreshLocalClipboardUI === 'function') window.refreshLocalClipboardUI();
      showToast(
        isCut
          ? `Đang chuyển ${count} tệp lên "${currentFolder().name}" — tệp local sẽ bị xoá sau khi upload xong.`
          : `Đã thêm ${count} tệp vào hàng đợi upload lên "${currentFolder().name}".`,
        'success'
      );
      if (isCut && typeof window.watchLocalMove === 'function') window.watchLocalMove();
    } catch (err) {
      showToast(`Lỗi upload: ${err.message}`, 'error');
    }
    return;
  }

  // B) Clipboard Drive (copy/cut)
  if (!state.clipboard || !state.clipboard.items.length) return;
  const items = state.clipboard.items.filter((it) => it.id !== targetParentId);
  if (!items.length) {
    return showToast('Không thể dán thư mục vào chính nó.', 'error');
  }

  const isCopy = state.clipboard.mode === 'copy';
  try {
    showToast(`Đang ${isCopy ? 'sao chép' : 'di chuyển'} ${items.length} mục...`, 'info');
    if (isCopy) {
      showDriveProgress(0, `Đang sao chép ${items.length} mục vào "${currentFolder().name}"...`);
      const res = await window.api.copyDriveItems(items, targetParentId);
      state.clipboard = null;
      state.selectedIds.clear();
      updateDownloadBtn();
      if (res.errors && res.errors.length) {
        showToast(`Đã sao chép ${res.copiedCount}/${items.length} mục. Lỗi: ${res.errors.join('; ')}`, 'error');
      } else {
        showToast(`Đã sao chép ${res.copiedCount} mục vào "${currentFolder().name}".`, 'success');
      }
    } else {
      await Promise.all(items.map((it) => window.api.moveFile(it.id, targetParentId, it.parents)));
      state.clipboard = null;
      state.selectedIds.clear();
      updateDownloadBtn();
      showToast(`Đã di chuyển ${items.length} mục vào "${currentFolder().name}".`, 'success');
    }
    loadDriveFiles();
  } catch (err) {
    showDriveProgress(null, `Lỗi sao chép: ${err.message}`);
    showToast(`Lỗi ${isCopy ? 'sao chép' : 'di chuyển'}: ${err.message}`, 'error');
  }
}

window.addEventListener('click', () => closeContextMenu());
document.querySelector('.table-wrap')?.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.grid-card, .compact-item, tr')) return;
  e.preventDefault();
  openContextMenu(e.clientX, e.clientY, null);
});

window.addEventListener('keydown', (e) => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  const isEditingText = tag === 'input' || tag === 'textarea' || tag === 'select';

  if (e.key === 'Escape') {
    if (!mediaModal.classList.contains('hidden')) {
      closeMediaPreview();
      return;
    }
    closeContextMenu();
    if (!isEditingText) {
      if (state.clipboard) {
        state.clipboard = null;
        renderFileList();
      } else if (state.selectedIds.size > 0) {
        state.selectedIds.clear();
        updateDownloadBtn();
        renderFileList();
      }
    }
    return;
  }

  if (!mediaModal.classList.contains('hidden')) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showMediaAtIndex(previewMediaIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      showMediaAtIndex(previewMediaIndex + 1);
    }
    return;
  }

  if (isEditingText || !state.loggedIn) return;
  // Đang duyệt máy tính thì nhường phím tắt cho trình duyệt tệp
  if (window.localNavActive && window.localNavActive()) return;
  const isMod = e.ctrlKey || e.metaKey;

  if (isMod && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    const visible = getDisplayedFiles();
    state.selectedIds.clear();
    visible.forEach((f) => state.selectedIds.add(f.id));
    updateDownloadBtn();
    renderFileList();
    return;
  }

  if (isMod && e.key.toLowerCase() === 'c') {
    const items = getSelectedItemsOrTarget(null);
    if (items.length) {
      e.preventDefault();
      copyDriveItems(items);
    }
    return;
  }

  if (isMod && e.key.toLowerCase() === 'x') {
    const items = getSelectedItemsOrTarget(null);
    if (items.length) {
      e.preventDefault();
      cutItems(items);
    }
    return;
  }

  if (isMod && e.key.toLowerCase() === 'v') {
    if (state.clipboard?.items?.length || state.localClipboard?.items?.length) {
      e.preventDefault();
      pasteItems();
    }
    return;
  }

  if (e.key === 'Delete' || (e.metaKey && e.key === 'Backspace')) {
    const items = getSelectedItemsOrTarget(null);
    if (items.length) {
      e.preventDefault();
      pendingDeleteTargets = items;
      deleteConfirmMsg.textContent = items.length > 1
        ? `Bạn có chắc muốn xóa ${items.length} mục đã chọn?`
        : `Bạn có chắc muốn xóa "${items[0].name}"?`;
      confirmDeleteBtn.classList.toggle('hidden', currentFolderId() === 'trash');
      deleteModal.classList.remove('hidden');
    }
    return;
  }

  if (e.key === 'F2' && state.selectedIds.size === 1) {
    const onlyId = Array.from(state.selectedIds)[0];
    const target = state.files.find((f) => f.id === onlyId);
    if (target) {
      e.preventDefault();
      pendingActionFile = target;
      renameInput.value = target.name;
      renameModal.classList.remove('hidden');
      renameInput.focus();
      renameInput.select();
    }
    return;
  }

  if (e.key === 'Backspace' && !e.metaKey && state.breadcrumbs.length > 1) {
    e.preventDefault();
    state.breadcrumbs.pop();
    state.searchQuery = '';
    searchInput.value = '';
    loadDriveFiles();
  }
});
document.querySelector('.table-wrap')?.addEventListener('scroll', () => closeContextMenu());

document.querySelector('.table-wrap')?.addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.12 : -0.12;
  state.thumbZoom = Math.min(2.6, Math.max(0.6, Math.round((state.thumbZoom + delta) * 100) / 100));
  localStorage.setItem('gdrive_thumb_zoom', String(state.thumbZoom));
  applyThumbZoom();
}, { passive: false });

ctxDownloadBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  if (state.selectedIds.size > 1 && state.selectedIds.has(contextTargetFile.id)) {
    const items = state.files.filter((f) => state.selectedIds.has(f.id));
    startDownload(items);
  } else {
    startDownload([contextTargetFile]);
  }
  closeContextMenu();
});

ctxOpenFolderBtn.addEventListener('click', () => {
  if (!contextTargetFile || contextTargetFile.mimeType !== FOLDER_MIME) return;
  state.breadcrumbs.push({ id: contextTargetFile.id, name: contextTargetFile.name });
  state.searchQuery = '';
  searchInput.value = '';
  closeContextMenu();
  loadDriveFiles();
});

ctxNewFolderBtn.addEventListener('click', () => {
  closeContextMenu();
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập trước.', 'error');
  newFolderNameInput.value = '';
  newFolderModal.classList.remove('hidden');
  newFolderNameInput.focus();
});

ctxOpenDriveBtn.addEventListener('click', () => {
  if (!contextTargetFile) {
    const folderId = currentFolderId();
    const url = folderId === 'root'
      ? 'https://drive.google.com/drive/my-drive'
      : `https://drive.google.com/drive/folders/${folderId}`;
    window.api.openExternal(url);
    closeContextMenu();
    return;
  }
  const isFolder = contextTargetFile.mimeType === FOLDER_MIME;
  const url = contextTargetFile.webViewLink ||
    (isFolder
      ? `https://drive.google.com/drive/folders/${contextTargetFile.id}`
      : `https://drive.google.com/file/d/${contextTargetFile.id}/view`);
  window.api.openExternal(url);
  closeContextMenu();
});

ctxShareLinkBtn.addEventListener('click', async () => {
  if (!contextTargetFile) return;
  const target = contextTargetFile;
  closeContextMenu();
  try {
    showToast(`Đang tạo link chia sẻ cho "${target.name}"...`, 'info');
    const shareUrl = await window.api.shareAnyoneViewer(target.id);
    showToast(`Đã sao chép link chia sẻ (Chế độ xem): ${shareUrl}`, 'success');
  } catch (err) {
    showToast(`Lỗi chia sẻ: ${err.message}`, 'error');
  }
});

ctxCopyBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  const items = getSelectedItemsOrTarget(contextTargetFile);
  closeContextMenu();
  copyDriveItems(items);
});

ctxCutBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  const items = getSelectedItemsOrTarget(contextTargetFile);
  closeContextMenu();
  cutItems(items);
});

ctxPasteBtn.addEventListener('click', () => {
  closeContextMenu();
  pasteItems();
});

ctxRenameBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  pendingActionFile = contextTargetFile;
  renameInput.value = contextTargetFile.name;
  closeContextMenu();
  renameModal.classList.remove('hidden');
  renameInput.focus();
  renameInput.select();
});

closeRenameBtn.addEventListener('click', () => renameModal.classList.add('hidden'));
confirmRenameBtn.addEventListener('click', async () => {
  const newName = renameInput.value.trim();
  if (!newName || !pendingActionFile) return;
  try {
    confirmRenameBtn.disabled = true;
    await window.api.renameFile(pendingActionFile.id, newName);
    const fav = state.favorites.find((item) => item.id === pendingActionFile.id);
    if (fav) {
      fav.name = newName;
      localStorage.setItem('gdrive_favorites', JSON.stringify(state.favorites));
      renderFavorites();
    }
    renameModal.classList.add('hidden');
    showToast(`Đã đổi tên thành "${newName}"`, 'success');
    loadDriveFiles();
  } catch (err) {
    showToast(`Lỗi đổi tên: ${err.message}`, 'error');
  } finally {
    confirmRenameBtn.disabled = false;
  }
});

ctxDeleteBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  if (state.selectedIds.size > 1 && state.selectedIds.has(contextTargetFile.id)) {
    pendingDeleteTargets = state.files.filter((f) => state.selectedIds.has(f.id));
  } else {
    pendingDeleteTargets = [contextTargetFile];
  }
  deleteConfirmMsg.textContent = pendingDeleteTargets.length > 1
    ? `Bạn có chắc muốn xóa ${pendingDeleteTargets.length} mục đã chọn?`
    : `Bạn có chắc muốn xóa "${pendingDeleteTargets[0].name}"?`;
  confirmDeleteBtn.classList.toggle('hidden', currentFolderId() === 'trash');
  closeContextMenu();
  deleteModal.classList.remove('hidden');
});

closeDeleteBtn.addEventListener('click', () => {
  pendingEmptyTrash = false;
  deleteModal.classList.add('hidden');
});
cancelDeleteBtn.addEventListener('click', () => {
  pendingEmptyTrash = false;
  deleteModal.classList.add('hidden');
});

async function executeDelete(permanent) {
  if (pendingEmptyTrash) {
    try {
      confirmDeleteBtn.disabled = true;
      confirmPermanentDeleteBtn.disabled = true;
      await window.api.emptyTrash();
      deleteModal.classList.add('hidden');
      showToast('Đã dọn sạch toàn bộ Thùng rác Google Drive.', 'success');
      pendingEmptyTrash = false;
      loadDriveFiles();
    } catch (err) {
      showToast(`Lỗi dọn thùng rác: ${err.message}`, 'error');
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmPermanentDeleteBtn.disabled = false;
    }
    return;
  }

  if (!pendingDeleteTargets.length) return;
  try {
    confirmDeleteBtn.disabled = true;
    confirmPermanentDeleteBtn.disabled = true;
    await Promise.all(
      pendingDeleteTargets.map((item) =>
        permanent ? window.api.deletePermanentFile(item.id) : window.api.trashFile(item.id)
      )
    );
    const deletedIds = new Set(pendingDeleteTargets.map((item) => item.id));
    state.favorites = state.favorites.filter((item) => !deletedIds.has(item.id));
    localStorage.setItem('gdrive_favorites', JSON.stringify(state.favorites));
    renderFavorites();
    deleteModal.classList.add('hidden');
    showToast(
      permanent
        ? `Đã xóa vĩnh viễn ${pendingDeleteTargets.length} mục.`
        : `Đã chuyển ${pendingDeleteTargets.length} mục vào thùng rác.`,
      'success'
    );
    pendingDeleteTargets = [];
    loadDriveFiles();
  } catch (err) {
    showToast(`Lỗi xóa: ${err.message}`, 'error');
  } finally {
    confirmDeleteBtn.disabled = false;
    confirmPermanentDeleteBtn.disabled = false;
  }
}

confirmDeleteBtn.addEventListener('click', () => executeDelete(false));
confirmPermanentDeleteBtn.addEventListener('click', () => executeDelete(true));

ctxPermanentDeleteBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  pendingEmptyTrash = false;
  pendingDeleteTargets = getSelectedItemsOrTarget(contextTargetFile);
  deleteConfirmMsg.textContent = pendingDeleteTargets.length > 1
    ? `Bạn muốn xóa ${pendingDeleteTargets.length} mục đã chọn? (Lưu ý: Xóa vĩnh viễn không thể khôi phục)`
    : `Bạn muốn xóa "${pendingDeleteTargets[0].name}"? (Lưu ý: Xóa vĩnh viễn không thể khôi phục)`;
  confirmDeleteBtn.classList.toggle('hidden', currentFolderId() === 'trash');
  closeContextMenu();
  deleteModal.classList.remove('hidden');
});

ctxRestoreBtn.addEventListener('click', async () => {
  if (!contextTargetFile) return;
  const targets = getSelectedItemsOrTarget(contextTargetFile);
  closeContextMenu();
  try {
    await Promise.all(targets.map((it) => window.api.restoreFile(it.id)));
    showToast(`Đã khôi phục ${targets.length} mục.`, 'success');
    loadDriveFiles();
  } catch (err) {
    showToast(`Lỗi khôi phục: ${err.message}`, 'error');
  }
});

openTrashBtn.addEventListener('click', () => {
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập trước.', 'error');
  if (currentFolderId() === 'trash') {
    state.breadcrumbs = [{ id: 'root', name: 'My Drive' }];
  } else {
    state.breadcrumbs = [
      { id: 'root', name: 'My Drive' },
      { id: 'trash', name: '🗑️ Thùng rác' }
    ];
  }
  state.searchQuery = '';
  searchInput.value = '';
  loadDriveFiles();
});

emptyTrashBtn.addEventListener('click', () => {
  pendingEmptyTrash = true;
  pendingDeleteTargets = [];
  deleteConfirmMsg.textContent =
    'Bạn có chắc muốn dọn sạch toàn bộ Thùng rác Google Drive? Tất cả tệp trong thùng rác sẽ bị xóa vĩnh viễn và không thể khôi phục.';
  confirmDeleteBtn.classList.add('hidden');
  deleteModal.classList.remove('hidden');
});

ctxToggleFavBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  const idx = state.favorites.findIndex((fav) => fav.id === contextTargetFile.id);
  if (idx >= 0) {
    state.favorites.splice(idx, 1);
    showToast(`Đã bỏ "${contextTargetFile.name}" khỏi yêu thích.`);
  } else {
    state.favorites.unshift({
      id: contextTargetFile.id,
      name: contextTargetFile.name,
      mimeType: contextTargetFile.mimeType,
      size: contextTargetFile.size
    });
    showToast(`Đã thêm "${contextTargetFile.name}" vào yêu thích.`, 'success');
  }
  localStorage.setItem('gdrive_favorites', JSON.stringify(state.favorites));
  closeContextMenu();
  renderFavorites();
});

function renderFavorites() {
  favCountEl.textContent = String(state.favorites.length);
  if (!state.favorites.length) {
    favoritesListEl.innerHTML = '<span class="muted small">Chuột phải vào file/thư mục để thêm</span>';
    return;
  }

  favoritesListEl.innerHTML = '';
  for (const fav of state.favorites) {
    const isFolder = fav.mimeType === FOLDER_MIME;
    const chip = document.createElement('div');
    chip.className = 'fav-chip';
    chip.title = isFolder ? `Mở thư mục "${fav.name}"` : `Tải xuống "${fav.name}"`;

    const icon = document.createElement('span');
    icon.className = 'fav-chip-icon';
    icon.textContent = getFileIcon(fav);

    const name = document.createElement('span');
    name.className = 'fav-chip-name';
    name.textContent = fav.name;

    const del = document.createElement('button');
    del.className = 'fav-chip-del';
    del.textContent = '✕';
    del.title = 'Xóa khỏi yêu thích';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      state.favorites = state.favorites.filter((item) => item.id !== fav.id);
      localStorage.setItem('gdrive_favorites', JSON.stringify(state.favorites));
      renderFavorites();
    });

    chip.addEventListener('click', () => {
      if (!state.loggedIn) return showToast('Vui lòng đăng nhập trước.', 'error');
      if (isFolder) {
        state.breadcrumbs = [
          { id: 'root', name: 'My Drive' },
          { id: fav.id, name: fav.name }
        ];
        state.searchQuery = '';
        searchInput.value = '';
        loadDriveFiles();
      } else {
        startDownload([fav]);
      }
    });

    chip.append(icon, name, del);
    favoritesListEl.appendChild(chip);
  }
}

function saveFavoritesToStorage() {
  localStorage.setItem('gdrive_favorites', JSON.stringify(state.favorites));
}

function readFavoritesFromStorage() {
  try {
    const parsed = JSON.parse(localStorage.getItem('gdrive_favorites') || '[]');
    return Array.isArray(parsed) ? parsed.filter((f) => f && typeof f.id === 'string') : [];
  } catch {
    return null;
  }
}

let favRefreshInFlight = false;

/**
 * Làm mới danh sách yêu thích:
 * - đọc lại từ localStorage (đồng bộ với cửa sổ khác / dữ liệu cũ)
 * - nếu đã đăng nhập: lấy lại tên + loại tệp từ Drive, loại bỏ mục đã xoá hoặc mất quyền
 */
async function refreshFavorites({ silent = false } = {}) {
  if (favRefreshInFlight) return;
  favRefreshInFlight = true;
  favRefreshBtn.classList.add('spinning');
  favRefreshBtn.disabled = true;

  try {
    const stored = readFavoritesFromStorage();
    if (stored) state.favorites = stored;

    let renamed = 0;
    let removed = 0;

    if (state.loggedIn && state.favorites.length) {
      const results = await Promise.all(
        state.favorites.map(async (fav) => {
          try {
            const meta = await window.api.getFileMeta(fav.id);
            return { fav, meta };
          } catch (err) {
            return { fav, error: err };
          }
        })
      );

      const next = [];
      for (const { fav, meta, error } of results) {
        if (error) {
          const msg = String(error?.message || error || '');
          // Chỉ loại bỏ khi chắc chắn không còn truy cập được; lỗi mạng thì giữ nguyên
          if (/not found|permission|40[34]/i.test(msg)) {
            removed++;
            continue;
          }
          next.push(fav);
          continue;
        }
        if (meta.name !== fav.name || meta.mimeType !== fav.mimeType) renamed++;
        next.push({
          ...fav,
          name: meta.name,
          mimeType: meta.mimeType,
          size: meta.size ?? fav.size
        });
      }
      state.favorites = next;
    }

    saveFavoritesToStorage();
    renderFavorites();

    if (!silent) {
      const parts = [];
      if (renamed) parts.push(`${renamed} mục đã đổi tên/loại`);
      if (removed) parts.push(`${removed} mục không còn truy cập được`);
      const summary = parts.length ? ` — ${parts.join(', ')}` : '';
      showToast(`Đã làm mới ${state.favorites.length} mục yêu thích${summary}.`, removed ? 'error' : 'success');
    }
  } finally {
    favRefreshInFlight = false;
    favRefreshBtn.classList.remove('spinning');
    favRefreshBtn.disabled = false;
  }
}

favRefreshBtn?.addEventListener('click', () => refreshFavorites());

let searchTimer = null;
searchInput.addEventListener('input', () => {
  if (window.localNavActive && window.localNavActive()) {
    if (window.localSearchInput) window.localSearchInput(searchInput.value.trim());
    return;
  }
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.searchQuery = searchInput.value.trim();
    loadDriveFiles();
  }, 350);
});

// --- New Folder ---
newFolderBtn?.addEventListener('click', () => {
  if (!state.loggedIn) return showToast('Vui lòng đăng nhập trước.', 'error');
  newFolderNameInput.value = '';
  newFolderModal.classList.remove('hidden');
  newFolderNameInput.focus();
});
closeNewFolderBtn.addEventListener('click', () => newFolderModal.classList.add('hidden'));
confirmNewFolderBtn.addEventListener('click', async () => {
  const name = newFolderNameInput.value.trim();
  if (!name) return;
  try {
    await window.api.createFolder(name, currentFolderId());
    newFolderModal.classList.add('hidden');
    showToast(`Đã tạo thư mục "${name}"`, 'success');
    loadDriveFiles();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// --- Upload: Drag & Drop + Pickers ---
async function handleUploadPaths(paths) {
  if (!paths || !paths.length) return;
  if (!state.loggedIn) {
    return showToast('Vui lòng đăng nhập Google Drive trước khi Upload.', 'error');
  }
  const target = currentFolder();
  const count = await window.api.uploadPaths(paths, target.id);
  if (count > 0) {
    showToast(`Đã thêm ${count} file vào hàng đợi Upload → "${target.name}".`, 'success');
  }
}

let dragCounter = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  const target = currentFolder();
  if (dropOverlayTarget) {
    dropOverlayTarget.textContent = `Sẽ upload vào thư mục: "${target.name}" • Giữ nguyên cấu trúc thư mục con`;
  }
  dropOverlay.classList.remove('hidden');
});

window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) {
    dropOverlay.classList.add('hidden');
  }
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});

window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropOverlay.classList.add('hidden');

  const files = Array.from(e.dataTransfer.files || []);
  const paths = files.map((f) => window.api.getPathForFile(f)).filter(Boolean);
  handleUploadPaths(paths);
});

// --- Quick Thread Adjustment ---
quickThreadInput.addEventListener('change', async () => {
  const val = Math.max(1, Math.min(32, parseInt(quickThreadInput.value, 10) || 6));
  quickThreadInput.value = val;
  state.settings = await window.api.saveSettings({ concurrency: val });
  syncSettingsUI(state.settings);
  showToast(`Đã cập nhật số luồng kết nối: ${val}`, 'info');
});

let prevCompletedCount = 0;
let lastTransferSnapshot = { tasks: [], stats: {} };

document.querySelectorAll('#queueTabs .queue-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.queueTab = btn.getAttribute('data-tab') || 'all';
    document.querySelectorAll('#queueTabs .queue-tab').forEach((b) =>
      b.classList.toggle('active', b === btn)
    );
    renderTransfers(lastTransferSnapshot);
  });
});

// --- Transfer Queue Rendering ---
function renderTransfers(snapshot) {
  lastTransferSnapshot = snapshot || { tasks: [], stats: {} };
  const { tasks = [], stats = {} } = lastTransferSnapshot;
  totalUploadSpeed.textContent = formatSpeed(stats.uploadSpeedBps);
  totalDownloadSpeed.textContent = formatSpeed(stats.downloadSpeedBps);
  activeThreadBadge.textContent = `(${stats.activeCount || 0} chạy)`;
  queueSummaryEl.textContent = `${stats.activeCount || 0} đang chạy • ${stats.queuedCount || 0} chờ • ${stats.completedCount || 0} xong`;

  const activeCountTab = tasks.filter((t) => ['active', 'queued', 'paused'].includes(t.status)).length;
  const completedCountTab = tasks.filter((t) => t.status === 'completed').length;
  const errorCountTab = tasks.filter((t) => ['error', 'cancelled'].includes(t.status)).length;

  const badgeAll = document.getElementById('tabCountAll');
  const badgeActive = document.getElementById('tabCountActive');
  const badgeCompleted = document.getElementById('tabCountCompleted');
  const badgeError = document.getElementById('tabCountError');
  if (badgeAll) badgeAll.textContent = String(tasks.length);
  if (badgeActive) badgeActive.textContent = String(activeCountTab);
  if (badgeCompleted) badgeCompleted.textContent = String(completedCountTab);
  if (badgeError) badgeError.textContent = String(errorCountTab);

  const currentCompleted = stats.completedCount || 0;
  if (currentCompleted > prevCompletedCount && state.loggedIn) {
    const hasCompletedUpload = tasks.some(
      (t) => t.type === 'upload' && t.status === 'completed'
    );
    if (hasCompletedUpload && (stats.activeCount || 0) === 0 && (stats.queuedCount || 0) === 0) {
      loadDriveFiles();
    }
  }
  prevCompletedCount = currentCompleted;

  updateBottomProgress(tasks, stats);

  const filteredTasks = tasks.filter((t) => {
    if (state.queueTab === 'active') return ['active', 'queued', 'paused'].includes(t.status);
    if (state.queueTab === 'completed') return t.status === 'completed';
    if (state.queueTab === 'error') return ['error', 'cancelled'].includes(t.status);
    return true;
  });

  if (!filteredTasks.length) {
    const emptyMsg = tasks.length ? 'Không có mục nào trong tab này.' : 'Chưa có tác vụ upload hoặc download nào.';
    transferListEl.innerHTML = `<div class="empty-state">${emptyMsg}</div>`;
    return;
  }

  transferListEl.innerHTML = '';
  for (const t of filteredTasks) {
    const pct = t.totalBytes > 0 ? Math.min(100, (t.transferredBytes / t.totalBytes) * 100) : (t.status === 'completed' ? 100 : 0);
    const card = document.createElement('div');
    card.className = `transfer-item ${t.status === 'completed' ? 'is-done' : ''} ${t.status === 'error' ? 'is-error' : ''}`;
    card.title = `${t.relativePath || t.name}${t.error ? `\nLỗi: ${t.error}` : ''}`;

    const icon = t.type === 'upload' ? '↑' : '↓';
    const statusText = {
      queued: 'Chờ',
      active: `${pct.toFixed(0)}%`,
      paused: `Dừng ${pct.toFixed(0)}%`,
      completed: '✓ Xong',
      error: '✕ Lỗi',
      cancelled: 'Đã hủy'
    }[t.status] || t.status;

    card.innerHTML = `
      <div class="ti-top">
        <span class="ti-dir ${t.type}">${icon}</span>
        <span class="ti-name"></span>
      </div>
      <div class="ti-bottom">
        <span class="ti-status-badge ${t.status}">${statusText}</span>
        <div class="ti-actions"></div>
      </div>
      ${t.status === 'completed' ? '' : `
      <div class="ti-bar-bg">
        <div class="ti-bar-fill ${t.type} ${t.status === 'error' ? 'error' : ''}" style="width: ${pct.toFixed(1)}%"></div>
      </div>`}
    `;
    card.querySelector('.ti-name').textContent = t.name;

    const actions = card.querySelector('.ti-actions');
    if (t.status === 'active' || t.status === 'queued') {
      const pBtn = document.createElement('button');
      pBtn.className = 'btn btn-ghost btn-sm';
      pBtn.textContent = '⏸';
      pBtn.title = 'Tạm dừng';
      pBtn.onclick = () => window.api.pauseTransfer(t.id);
      actions.appendChild(pBtn);
    }
    if (t.status === 'paused' || t.status === 'error' || t.status === 'cancelled') {
      const rBtn = document.createElement('button');
      rBtn.className = 'btn btn-ghost btn-sm';
      rBtn.textContent = '▶';
      rBtn.title = 'Thử lại / Tiếp tục';
      rBtn.onclick = () => window.api.resumeTransfer(t.id);
      actions.appendChild(rBtn);
    }
    if (t.status !== 'completed' && t.status !== 'cancelled') {
      const cBtn = document.createElement('button');
      cBtn.className = 'btn btn-ghost btn-sm';
      cBtn.textContent = '✕';
      cBtn.title = 'Hủy';
      cBtn.onclick = () => window.api.cancelTransfer(t.id);
      actions.appendChild(cBtn);
    }

    transferListEl.appendChild(card);
  }
}

function updateBottomProgress(tasks, stats) {
  const valid = tasks.filter((t) => t.status !== 'cancelled');
  if (!valid.length) {
    bpDot.className = 'bp-dot';
    bpFill.className = 'bp-fill';
    bpFill.style.width = '0%';
    bpLabel.textContent = 'Sẵn sàng';
    bpBytes.textContent = '0 B / 0 B';
    bpPercent.textContent = '0%';
    bpPauseBtn.disabled = true;
    bpResumeBtn.disabled = true;
    bpCancelBtn.disabled = true;
    return;
  }

  let totalBytes = 0;
  let transferredBytes = 0;
  let doneCount = 0;

  for (const t of valid) {
    const size = Number(t.totalBytes) || 0;
    const sent = t.status === 'completed' ? size : Math.min(size, Number(t.transferredBytes) || 0);
    totalBytes += size;
    transferredBytes += sent;
    if (t.status === 'completed') doneCount++;
  }

  const pct = totalBytes > 0
    ? Math.min(100, (transferredBytes / totalBytes) * 100)
    : (doneCount === valid.length ? 100 : (doneCount / valid.length) * 100);

  const isRunning = (stats.activeCount || 0) > 0 || (stats.queuedCount || 0) > 0;
  const isAllDone = !isRunning && doneCount === valid.length;
  const hasPausedOrError = valid.some((t) => t.status === 'paused' || t.status === 'error');
  const hasCancelable = isRunning || hasPausedOrError;
  bpPauseBtn.disabled = !isRunning;
  bpResumeBtn.disabled = !hasPausedOrError && !stats.pausedAll;
  bpCancelBtn.disabled = !hasCancelable;
  const totalSpeed = (stats.uploadSpeedBps || 0) + (stats.downloadSpeedBps || 0);

  bpDot.className = `bp-dot ${isRunning ? 'active' : isAllDone ? 'done' : ''}`;
  bpFill.className = `bp-fill ${isRunning ? 'active' : isAllDone ? 'done' : ''}`;
  bpFill.style.width = `${pct.toFixed(1)}%`;
  bpBytes.textContent = `${formatBytes(transferredBytes)} / ${formatBytes(totalBytes)}`;
  bpPercent.textContent = `${pct.toFixed(0)}%`;

  if (isRunning) {
    bpLabel.textContent = `Đang xử lý ${doneCount}/${valid.length} tệp • ${formatSpeed(totalSpeed)}`;
  } else if (isAllDone) {
    bpLabel.textContent = `Hoàn tất ${doneCount}/${valid.length} tệp`;
  } else if (stats.pausedAll) {
    bpLabel.textContent = `Đã tạm dừng (${doneCount}/${valid.length} tệp)`;
  } else {
    bpLabel.textContent = `Đã xong ${doneCount}/${valid.length} tệp`;
  }
}

pauseAllBtn.addEventListener('click', () => window.api.pauseAll());
resumeAllBtn.addEventListener('click', () => window.api.resumeAll());
clearDoneBtn.addEventListener('click', () => window.api.clearCompleted());

bpPauseBtn.addEventListener('click', () => window.api.pauseAll());
bpResumeBtn.addEventListener('click', () => window.api.resumeAll());
bpCancelBtn.addEventListener('click', () => window.api.cancelAll());

toggleQueueBtn.addEventListener('click', () => {
  state.queueVisible = !state.queueVisible;
  localStorage.setItem('gdrive_queue_visible', String(state.queueVisible));
  applyQueueVisibilityUI();
});

themeSelect.addEventListener('change', () => {
  state.theme = themeSelect.value;
  localStorage.setItem('gdrive_theme', state.theme);
  applyThemeUI();
});

// --- Settings Modal ---
settingsBtn.addEventListener('click', () => settingsModal.classList.remove('hidden'));
closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));

setConcurrency.addEventListener('input', () => {
  setConcurrencyVal.textContent = setConcurrency.value;
});
setSegments.addEventListener('input', () => {
  setSegmentsVal.textContent = setSegments.value;
});

chooseDownloadDirBtn.addEventListener('click', async () => {
  const dir = await window.api.chooseDownloadDir();
  if (dir) setDownloadDir.value = dir;
});

chooseBackgroundBtn.addEventListener('click', async () => {
  const dest = await window.api.chooseBackgroundImage();
  if (dest) {
    setBackgroundPath.value = dest;
    state.settings = await window.api.saveSettings({ backgroundImagePath: dest });
    applyAppearanceUI(state.settings);
    showToast('Đã áp dụng hình nền.', 'success');
  }
});

removeBackgroundBtn.addEventListener('click', async () => {
  state.settings = await window.api.saveSettings({ backgroundImagePath: '' });
  setBackgroundPath.value = '';
  applyAppearanceUI(state.settings);
  showToast('Đã xoá hình nền.', 'success');
});

setGlassBlur.addEventListener('change', async () => {
  state.settings = await window.api.saveSettings({ glassBlurEnabled: setGlassBlur.checked });
  applyGlassUI(setGlassBlur.checked);
});

clearThumbCacheBtn.addEventListener('click', async () => {
  try {
    clearThumbCacheBtn.disabled = true;
    const cleared = await window.api.clearThumbnailCache();
    thumbCache.clear();
    folderPreviewThumbCache.clear();
    showToast(`Đã dọn sạch ${cleared} cache & đang cập nhật lại thumbnail...`, 'success');
    if (state.loggedIn) {
      await loadDriveFiles();
    }
  } catch (err) {
    showToast(`Lỗi xóa cache: ${err.message}`, 'error');
  } finally {
    clearThumbCacheBtn.disabled = false;
  }
});

document.getElementById('openCloudConsoleLink').addEventListener('click', (e) => {
  e.preventDefault();
  window.api.openExternal('https://console.cloud.google.com/auth/clients');
});

document.querySelectorAll('.ext-link').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    const url = el.getAttribute('data-url');
    if (url) window.api.openExternal(url);
  });
});

saveSettingsBtn.addEventListener('click', async () => {
  state.settings = await window.api.saveSettings({
    concurrency: Number(setConcurrency.value),
    downloadSegments: Number(setSegments.value),
    uploadChunkSizeMB: Number(setChunkSize.value),
    downloadDir: setDownloadDir.value,
    clientId: setClientId.value.trim(),
    clientSecret: setClientSecret.value.trim(),
    backgroundImagePath: setBackgroundPath.value.trim(),
    glassBlurEnabled: Boolean(setGlassBlur.checked)
  });
  syncSettingsUI(state.settings);
  applyAppearanceUI(state.settings);
  settingsModal.classList.add('hidden');
  showToast('Đã lưu cài đặt.', 'success');
});

init();
