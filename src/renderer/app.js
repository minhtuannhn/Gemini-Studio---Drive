const FOLDER_MIME = 'application/vnd.google-apps.folder';

const state = {
  loggedIn: false,
  breadcrumbs: [{ id: 'root', name: 'My Drive' }],
  files: [],
  selectedIds: new Set(),
  searchQuery: '',
  filterType: 'all',
  sortBy: 'name_asc',
  viewMode: localStorage.getItem('gdrive_view_mode') || 'list',
  queueVisible: localStorage.getItem('gdrive_queue_visible') !== 'false',
  theme: localStorage.getItem('gdrive_theme') || 'dark',
  settings: null
};

// Elements
const authBtn = document.getElementById('authBtn');
const toggleThemeBtn = document.getElementById('toggleThemeBtn');
const toggleQueueBtn = document.getElementById('toggleQueueBtn');
const workspaceEl = document.querySelector('.workspace');
const queuePanelEl = document.querySelector('.queue-panel');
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

const dropZone = document.getElementById('dropZone');
const dropOverlay = document.getElementById('dropOverlay');
const pickFilesBtn = document.getElementById('pickFilesBtn');
const pickFoldersBtn = document.getElementById('pickFoldersBtn');
const breadcrumbsEl = document.getElementById('breadcrumbs');
const searchInput = document.getElementById('searchInput');
const filterTypeSelect = document.getElementById('filterTypeSelect');
const sortSelect = document.getElementById('sortSelect');
const newFolderBtn = document.getElementById('newFolderBtn');
const refreshBtn = document.getElementById('refreshBtn');
const downloadSelectedBtn = document.getElementById('downloadSelectedBtn');
const openDownloadDirBtn = document.getElementById('openDownloadDirBtn');
const selectAllCheck = document.getElementById('selectAllCheck');
const fileTable = document.getElementById('fileTable');
const fileListBody = document.getElementById('fileListBody');
const fileGrid = document.getElementById('fileGrid');
const viewListBtn = document.getElementById('viewListBtn');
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

// New folder modal
const newFolderModal = document.getElementById('newFolderModal');
const newFolderNameInput = document.getElementById('newFolderNameInput');
const closeNewFolderBtn = document.getElementById('closeNewFolderBtn');
const confirmNewFolderBtn = document.getElementById('confirmNewFolderBtn');

const contextMenu = document.getElementById('contextMenu');
const ctxDownloadBtn = document.getElementById('ctxDownloadBtn');
const ctxDownloadText = document.getElementById('ctxDownloadText');
const ctxOpenFolderBtn = document.getElementById('ctxOpenFolderBtn');
const ctxToggleSelectBtn = document.getElementById('ctxToggleSelectBtn');
const ctxToggleSelectText = document.getElementById('ctxToggleSelectText');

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

function currentFolderId() {
  return state.breadcrumbs[state.breadcrumbs.length - 1].id;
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
  applyQueueVisibilityUI();
  applyThemeUI();
}

function applyThemeUI() {
  const isLight = state.theme === 'light';
  document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
  toggleThemeBtn.textContent = isLight ? '🌙 Tối' : '☀️ Sáng';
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

function createFileVisual(f, mode) {
  const span = document.createElement('span');
  span.textContent = getFileIcon(f);

  const isImage = getFileCategory(f) === 'image';
  if (!isImage || !f.thumbnailLink) {
    return span;
  }

  const cached = thumbCache.get(f.id);
  if (cached) {
    const img = document.createElement('img');
    img.src = cached;
    img.alt = f.name;
    img.className = mode === 'grid' ? 'grid-thumb' : 'list-thumb';
    return img;
  }

  // Load thumbnail via main process (handles Google OAuth & avoids 403)
  window.api.getThumbnail(f.id, f.thumbnailLink).then((dataUrl) => {
    if (!dataUrl || !span.isConnected) return;
    thumbCache.set(f.id, dataUrl);
    const img = document.createElement('img');
    img.src = dataUrl;
    img.alt = f.name;
    img.className = mode === 'grid' ? 'grid-thumb' : 'list-thumb';
    span.replaceWith(img);
  }).catch(() => {});

  return span;
}

function getDisplayedFiles() {
  let list = state.files.slice();
  if (state.filterType !== 'all') {
    list = list.filter((f) => getFileCategory(f) === state.filterType);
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
  viewListBtn.classList.toggle('active', !isGrid);
  viewGridBtn.classList.toggle('active', isGrid);
  fileTable.classList.toggle('hidden', isGrid);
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
  setClientId.value = s.clientId || '';
  setClientSecret.value = s.clientSecret || '';
}

function updateAuthUI(auth) {
  state.loggedIn = Boolean(auth.loggedIn);
  if (state.loggedIn) {
    authBtn.textContent = 'Đăng xuất';
    authBtn.className = 'btn btn-secondary';
    userChip.classList.remove('hidden');
    userEmail.textContent = auth.user?.email || 'Đã kết nối';
    if (auth.storageQuota?.limit) {
      const limit = Number(auth.storageQuota.limit);
      const usage = Number(auth.storageQuota.usage) || 0;
      const free = Math.max(0, limit - usage);
      quotaText.textContent = `Trống: ${formatBytes(free)} (${formatBytes(usage)} / ${formatBytes(limit)})`;
    } else if (auth.storageQuota?.usage) {
      quotaText.textContent = `Đã dùng: ${formatBytes(auth.storageQuota.usage)} (Không giới hạn)`;
    }
  } else {
    authBtn.textContent = 'Đăng nhập Google';
    authBtn.className = 'btn btn-primary';
    userChip.classList.add('hidden');
    fileListBody.innerHTML =
      '<tr><td colspan="5" class="empty-state">Nhấn "Cài đặt" để nhập Google OAuth Client ID/Secret, sau đó nhấn "Đăng nhập Google".</td></tr>';
    fileGrid.innerHTML =
      '<div class="empty-state" style="grid-column: 1 / -1;">Nhấn "Cài đặt" để nhập Google OAuth Client ID/Secret, sau đó nhấn "Đăng nhập Google".</div>';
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
async function loadDriveFiles() {
  if (!state.loggedIn) return;
  fileListBody.innerHTML = '<tr><td colspan="5" class="empty-state">Đang tải danh sách...</td></tr>';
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
    fileListBody.innerHTML = `<tr><td colspan="5" class="empty-state">Lỗi: ${err.message}</td></tr>`;
  }
}

function renderBreadcrumbs() {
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

function renderFileList() {
  applyViewModeUI();
  const visibleFiles = getDisplayedFiles();
  if (!visibleFiles.length) {
    const msg = state.files.length ? 'Không có file nào khớp bộ lọc.' : 'Thư mục trống.';
    fileListBody.innerHTML = `<tr><td colspan="5" class="empty-state">${msg}</td></tr>`;
    fileGrid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${msg}</div>`;
    return;
  }

  if (state.viewMode === 'grid') {
    fileGrid.innerHTML = '';
    for (const f of visibleFiles) {
      const isFolder = f.mimeType === FOLDER_MIME;
      const card = document.createElement('div');
      card.className = `grid-card ${state.selectedIds.has(f.id) ? 'selected' : ''}`;

      const top = document.createElement('div');
      top.className = 'grid-card-top';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.selectedIds.has(f.id);
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        if (cb.checked) state.selectedIds.add(f.id);
        else state.selectedIds.delete(f.id);
        card.classList.toggle('selected', cb.checked);
        updateDownloadBtn();
      });

      const dlBtn = document.createElement('button');
      dlBtn.className = 'btn-dl-icon';
      dlBtn.innerHTML = DOWNLOAD_SVG;
      dlBtn.title = 'Tải xuống';
      dlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        startDownload([f]);
      });
      top.append(cb, dlBtn);

      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        openContextMenu(e.clientX, e.clientY, f);
      });

      const iconEl = document.createElement('div');
      iconEl.className = 'grid-card-icon';
      iconEl.appendChild(createFileVisual(f, 'grid'));

      const nameEl = document.createElement('div');
      nameEl.className = 'grid-card-name';
      nameEl.textContent = f.name;
      nameEl.title = f.name;

      const metaEl = document.createElement('div');
      metaEl.className = 'grid-card-meta';
      metaEl.textContent = isFolder ? 'Thư mục' : f.size ? formatBytes(f.size) : 'Google Doc';

      if (isFolder) {
        card.addEventListener('dblclick', () => {
          state.breadcrumbs.push({ id: f.id, name: f.name });
          state.searchQuery = '';
          searchInput.value = '';
          loadDriveFiles();
        });
      } else {
        card.addEventListener('click', () => {
          cb.checked = !cb.checked;
          cb.dispatchEvent(new Event('change'));
        });
      }

      card.append(top, iconEl, nameEl, metaEl);
      fileGrid.appendChild(card);
    }
    return;
  }

  fileListBody.innerHTML = '';
  for (const f of visibleFiles) {
    const isFolder = f.mimeType === FOLDER_MIME;
    const tr = document.createElement('tr');

    const tdCheck = document.createElement('td');
    tdCheck.className = 'col-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.selectedIds.has(f.id);
    cb.addEventListener('change', () => {
      if (cb.checked) state.selectedIds.add(f.id);
      else state.selectedIds.delete(f.id);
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
      nameWrap.addEventListener('dblclick', () => {
        state.breadcrumbs.push({ id: f.id, name: f.name });
        state.searchQuery = '';
        searchInput.value = '';
        loadDriveFiles();
      });
    }
    tdName.appendChild(nameWrap);

    const tdSize = document.createElement('td');
    tdSize.className = 'col-size';
    tdSize.textContent = isFolder ? 'Thư mục' : f.size ? formatBytes(f.size) : 'Google Doc';

    const tdDate = document.createElement('td');
    tdDate.className = 'col-date';
    tdDate.textContent = f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString('vi-VN') : '';

    const tdAct = document.createElement('td');
    tdAct.className = 'col-act';
    const dlBtn = document.createElement('button');
    dlBtn.className = 'btn-dl-icon';
    dlBtn.innerHTML = DOWNLOAD_SVG;
    dlBtn.title = 'Tải xuống';
    dlBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      startDownload([f]);
    });
    tdAct.appendChild(dlBtn);

    tr.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openContextMenu(e.clientX, e.clientY, f);
    });

    tr.append(tdCheck, tdName, tdSize, tdDate, tdAct);
    fileListBody.appendChild(tr);
  }
}

function updateDownloadBtn() {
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

downloadSelectedBtn.addEventListener('click', () => {
  const items = state.files.filter((f) => state.selectedIds.has(f.id));
  if (items.length) startDownload(items);
});

refreshBtn.addEventListener('click', loadDriveFiles);

viewListBtn.addEventListener('click', () => {
  state.viewMode = 'list';
  localStorage.setItem('gdrive_view_mode', 'list');
  renderFileList();
});

viewGridBtn.addEventListener('click', () => {
  state.viewMode = 'grid';
  localStorage.setItem('gdrive_view_mode', 'grid');
  renderFileList();
});

filterTypeSelect.addEventListener('change', () => {
  state.filterType = filterTypeSelect.value;
  renderFileList();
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

// --- Context Menu ---
function openContextMenu(x, y, file) {
  contextTargetFile = file;
  const isFolder = file.mimeType === FOLDER_MIME;
  const multiSelected = state.selectedIds.size > 1 && state.selectedIds.has(file.id);

  ctxDownloadText.textContent = multiSelected
    ? `Tải xuống (${state.selectedIds.size} mục đã chọn)`
    : `Tải xuống "${file.name}"`;
  ctxOpenFolderBtn.classList.toggle('hidden', !isFolder);
  ctxToggleSelectText.textContent = state.selectedIds.has(file.id) ? 'Bỏ chọn mục này' : 'Chọn mục này';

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

window.addEventListener('click', () => closeContextMenu());
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeContextMenu();
});
document.querySelector('.table-wrap')?.addEventListener('scroll', () => closeContextMenu());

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

ctxToggleSelectBtn.addEventListener('click', () => {
  if (!contextTargetFile) return;
  if (state.selectedIds.has(contextTargetFile.id)) {
    state.selectedIds.delete(contextTargetFile.id);
  } else {
    state.selectedIds.add(contextTargetFile.id);
  }
  closeContextMenu();
  updateDownloadBtn();
  renderFileList();
});

let searchTimer = null;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.searchQuery = searchInput.value.trim();
    loadDriveFiles();
  }, 350);
});

// --- New Folder ---
newFolderBtn.addEventListener('click', () => {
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
  const count = await window.api.uploadPaths(paths, currentFolderId());
  if (count > 0) {
    showToast(`Đã thêm ${count} file vào hàng đợi Upload.`, 'success');
  }
}

pickFilesBtn.addEventListener('click', async () => {
  const paths = await window.api.chooseUploadFiles();
  handleUploadPaths(paths);
});

pickFoldersBtn.addEventListener('click', async () => {
  const paths = await window.api.chooseUploadFolders();
  handleUploadPaths(paths);
});

let dragCounter = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  dropOverlay.classList.remove('hidden');
  dropZone.classList.add('drag-over');
});

window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) {
    dropOverlay.classList.add('hidden');
    dropZone.classList.remove('drag-over');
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
  dropZone.classList.remove('drag-over');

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

// --- Transfer Queue Rendering ---
function renderTransfers(snapshot) {
  const { tasks = [], stats = {} } = snapshot || {};
  totalUploadSpeed.textContent = formatSpeed(stats.uploadSpeedBps);
  totalDownloadSpeed.textContent = formatSpeed(stats.downloadSpeedBps);
  activeThreadBadge.textContent = `(${stats.activeCount || 0} chạy)`;
  queueSummaryEl.textContent = `${stats.activeCount || 0} đang chạy • ${stats.queuedCount || 0} chờ • ${stats.completedCount || 0} xong`;

  updateBottomProgress(tasks, stats);

  if (!tasks.length) {
    transferListEl.innerHTML = '<div class="empty-state">Chưa có tác vụ upload hoặc download nào.</div>';
    return;
  }

  transferListEl.innerHTML = '';
  for (const t of tasks) {
    const pct = t.totalBytes > 0 ? Math.min(100, (t.transferredBytes / t.totalBytes) * 100) : (t.status === 'completed' ? 100 : 0);
    const card = document.createElement('div');
    card.className = `transfer-item ${t.status === 'completed' ? 'is-done' : ''}`;

    const icon = t.type === 'upload' ? '↑' : '↓';
    const statusText = {
      queued: 'Chờ',
      active: `${pct.toFixed(0)}% • ${formatSpeed(t.speedBps)}`,
      paused: `${pct.toFixed(0)}% • Dừng`,
      completed: `${formatBytes(t.totalBytes)} • Xong`,
      error: 'Lỗi',
      cancelled: 'Đã hủy'
    }[t.status] || t.status;

    const sizeDetail = t.status === 'completed'
      ? statusText
      : `${formatBytes(t.transferredBytes)}/${formatBytes(t.totalBytes)} • ${statusText}`;

    card.innerHTML = `
      <div class="ti-top">
        <div class="ti-title">
          <span class="ti-dir ${t.type}">${icon}</span>
          <span class="ti-path" title="${t.relativePath}">${t.relativePath}</span>
        </div>
        <div class="ti-right">
          <span class="ti-stat">${sizeDetail}</span>
          <div class="ti-actions"></div>
        </div>
      </div>
      ${t.status === 'completed' ? '' : `
      <div class="ti-bar-bg">
        <div class="ti-bar-fill ${t.type} ${t.status === 'error' ? 'error' : ''}" style="width: ${pct.toFixed(1)}%"></div>
      </div>`}
      ${t.error ? `<div class="ti-error">${t.error}</div>` : ''}
    `;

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

toggleQueueBtn.addEventListener('click', () => {
  state.queueVisible = !state.queueVisible;
  localStorage.setItem('gdrive_queue_visible', String(state.queueVisible));
  applyQueueVisibilityUI();
});

toggleThemeBtn.addEventListener('click', () => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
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
    clientSecret: setClientSecret.value.trim()
  });
  syncSettingsUI(state.settings);
  settingsModal.classList.add('hidden');
  showToast('Đã lưu cài đặt.', 'success');
});

init();
