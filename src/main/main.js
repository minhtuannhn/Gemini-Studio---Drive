const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, nativeImage, clipboard } = require('electron');
const { loadSettings, saveSettings } = require('./settings');
const { loginWithGoogle, getUserInfo, logout, isLoggedIn, getValidAccessToken } = require('./oauth');
const { getAbout, listFiles, createFolder, renameFile, setFolderColor, trashFile, restoreFile, deletePermanentFile, emptyTrash, moveFile, getFileMeta, copyDriveFile, copyDriveFolderRecursive, shareAnyoneViewer, getFolderPreviewThumbnail, fetchThumbnailDataUrl } = require('./drive-api');
const { TransferManager } = require('./transfer-manager');

const thumbnailCache = new Map();
const folderPreviewCache = new Map();

let mainWindow = null;
let transferManager = null;
let tray = null;
let isQuitting = false;
let latestStats = { activeCount: 0, queuedCount: 0, uploadSpeedBps: 0, downloadSpeedBps: 0 };
let mediaServer = null;
let mediaPort = 0;
const mediaSecret = crypto.randomBytes(16).toString('hex');

function ensureMediaServer() {
  if (mediaServer) return Promise.resolve(mediaPort);
  return new Promise((resolve, reject) => {
    mediaServer = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname !== '/stream' || u.searchParams.get('secret') !== mediaSecret) {
          res.writeHead(403);
          return res.end('Forbidden');
        }
        const fileId = u.searchParams.get('id');
        if (!fileId) {
          res.writeHead(400);
          return res.end('Missing fileId');
        }
        const token = await getValidAccessToken();
        const headers = { Authorization: `Bearer ${token}` };
        if (req.headers.range) {
          headers.Range = req.headers.range;
        }

        const driveReq = https.request(
          {
            hostname: 'www.googleapis.com',
            path: `/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
            method: 'GET',
            headers
          },
          (driveRes) => {
            const passHeaders = {};
            for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
              if (driveRes.headers[k]) passHeaders[k] = driveRes.headers[k];
            }
            res.writeHead(driveRes.statusCode || 200, passHeaders);
            driveRes.pipe(res);
          }
        );
        driveReq.on('error', () => {
          if (!res.headersSent) res.writeHead(502);
          res.end();
        });
        req.on('close', () => driveReq.destroy());
        driveReq.end();
      } catch {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      }
    });
    mediaServer.listen(0, '127.0.0.1', () => {
      mediaPort = mediaServer.address().port;
      resolve(mediaPort);
    });
    mediaServer.on('error', reject);
  });
}

function getAppIconPath() {
  return path.join(__dirname, '..', '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
}

function createTrayIcon() {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'tray.png';
  const img = nativeImage.createFromPath(path.join(__dirname, '..', '..', 'assets', iconFile));
  if (process.platform === 'darwin') {
    return img.resize({ width: 18, height: 18 });
  }
  return img;
}

function formatTraySpeed(bps) {
  if (!bps || bps < 1024) return `${Math.round(bps || 0)} B/s`;
  if (bps < 1024 * 1024) return `${(bps / 1024).toFixed(1)} KB/s`;
  return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
}

function updateTrayMenu() {
  if (!tray) return;
  const active = latestStats.activeCount || 0;
  const queued = latestStats.queuedCount || 0;
  const up = formatTraySpeed(latestStats.uploadSpeedBps);
  const down = formatTraySpeed(latestStats.downloadSpeedBps);
  const statusLabel = active > 0
    ? `Đang chạy: ${active} (${queued} chờ) • ↑${up} ↓${down}`
    : 'Đang chạy ngầm • Sẵn sàng';

  tray.setToolTip(`Gemini Studio - Drive\n${statusLabel}`);
  const menu = Menu.buildFromTemplate([
    { label: 'Gemini Studio - Drive', enabled: false },
    { label: statusLabel, enabled: false },
    { type: 'separator' },
    {
      label: 'Mở cửa sổ chính',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
        }
      }
    },
    {
      label: 'Tạm dừng tất cả',
      enabled: active > 0 || queued > 0,
      click: () => transferManager?.pauseAll()
    },
    {
      label: 'Tiếp tục tất cả',
      click: () => transferManager?.resumeAll()
    },
    { type: 'separator' },
    {
      label: 'Thoát hoàn toàn',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  if (tray) return;
  tray = new Tray(createTrayIcon());
  updateTrayMenu();
  tray.on('click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
  tray.on('double-click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'Gemini Studio - Drive',
    icon: getAppIconPath(),
    backgroundColor: '#0b0f19',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  transferManager = new TransferManager();
  transferManager.on('state', (snapshot) => {
    latestStats = snapshot.stats || latestStats;
    updateTrayMenu();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('transfer:state', snapshot);
    }
  });
  transferManager.on('notice', (notice) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:notice', notice);
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (isQuitting) {
    if (transferManager) transferManager.destroy();
    if (mediaServer) mediaServer.close();
    if (process.platform !== 'darwin') app.quit();
  }
});

ipcMain.handle('media:getPreviewUrl', async (_event, fileId) => {
  const port = await ensureMediaServer();
  return `http://127.0.0.1:${port}/stream?id=${encodeURIComponent(fileId)}&secret=${mediaSecret}`;
});

// --- Settings IPC ---
ipcMain.handle('settings:get', () => loadSettings());

ipcMain.handle('settings:save', (_event, partial) => {
  const next = saveSettings(partial);
  if (transferManager) {
    transferManager.updateConfig(next);
  }
  return next;
});

ipcMain.handle('dialog:chooseDownloadDir', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled || !res.filePaths.length) return null;
  return res.filePaths[0];
});

ipcMain.handle('dialog:chooseBackgroundImage', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn hình nền',
    properties: ['openFile'],
    filters: [{ name: 'Hình ảnh', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] }]
  });
  if (res.canceled || !res.filePaths.length) return null;
  const fs = require('fs');
  const src = res.filePaths[0];
  const ext = path.extname(src).toLowerCase() || '.png';
  const dir = path.join(app.getPath('userData'), 'background');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, 'background' + ext);
  fs.copyFileSync(src, dest);
  // Xóa các file hình nền cũ (phần mở rộng khác)
  for (const f of fs.readdirSync(dir)) {
    if (f !== path.basename(dest)) {
      try { fs.unlinkSync(path.join(dir, f)); } catch (_) { /* bỏ qua */ }
    }
  }
  saveSettings({ backgroundImagePath: dest });
  return dest;
});

ipcMain.handle('background:getImage', () => {
  try {
    const fs = require('fs');
    const p = loadSettings().backgroundImagePath;
    if (!p || !fs.existsSync(p)) return null;
    const buf = fs.readFileSync(p);
    const ext = path.extname(p).toLowerCase();
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
      : ext === '.gif' ? 'image/gif'
      : ext === '.webp' ? 'image/webp'
      : ext === '.bmp' ? 'image/bmp'
      : 'image/png';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch (_) {
    return null;
  }
});

ipcMain.handle('dialog:chooseUploadFiles', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections']
  });
  return res.canceled ? [] : res.filePaths;
});

ipcMain.handle('dialog:chooseUploadFolders', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'multiSelections']
  });
  return res.canceled ? [] : res.filePaths;
});

ipcMain.handle('shell:openExternal', (_event, url) => shell.openExternal(url));
ipcMain.handle('shell:openPath', (_event, targetPath) => shell.openPath(targetPath));

// --- Local computer (drives & shell folders) ---
ipcMain.handle('local:listDrives', async () => {
  const fs = require('fs');
  const fsp = fs.promises;
  const out = [];
  try {
    if (process.platform === 'win32') {
      for (let code = 67; code <= 90; code++) {
        const letter = String.fromCharCode(code);
        const root = letter + ':\\';
        if (!fs.existsSync(root)) continue;
        const entry = { name: letter + ':', path: root, total: 0, free: 0 };
        try {
          const st = await fsp.statfs(root);
          entry.total = Number(st.bsize) * Number(st.blocks);
          entry.free = Number(st.bsize) * Number(st.bavail);
        } catch (_) {}
        out.push(entry);
      }
    } else if (process.platform === 'darwin') {
      out.push({ name: 'Macintosh HD', path: '/', total: 0, free: 0 });
      let vols = [];
      try { vols = await fsp.readdir('/Volumes'); } catch (_) {}
      for (const v of vols) out.push({ name: v, path: '/Volumes/' + v, total: 0, free: 0 });
    } else {
      out.push({ name: '/', path: '/', total: 0, free: 0 });
    }
  } catch (_) {}
  return out;
});

ipcMain.handle('local:listUserFolders', async () => {
  const entries = [
    { name: 'Desktop', key: 'desktop', path: '' },
    { name: 'Documents', key: 'documents', path: '' },
    { name: 'Downloads', key: 'downloads', path: '' },
    { name: 'Pictures', key: 'pictures', path: '' }
  ];
  const out = [];
  for (const item of entries) {
    try {
      const p = app.getPath(item.key);
      if (p) out.push({ name: item.name, path: p });
    } catch (_) {}
  }
  return out;
});

// --- Auth IPC ---
ipcMain.handle('auth:status', async () => {
  if (!isLoggedIn()) return { loggedIn: false };
  try {
    const [user, about] = await Promise.all([getUserInfo(), getAbout()]);
    return { loggedIn: true, user, storageQuota: about.storageQuota };
  } catch (err) {
    return { loggedIn: false, error: err.message };
  }
});

ipcMain.handle('auth:login', async () => {
  const result = await loginWithGoogle();
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
  const about = await getAbout().catch(() => ({}));
  return { loggedIn: true, user: result.user, storageQuota: about.storageQuota };
});

ipcMain.handle('auth:logout', () => {
  logout();
  return { loggedIn: false };
});

// --- Drive Browser IPC ---
ipcMain.handle('drive:list', async (_event, params) => {
  return listFiles(params || {});
});

ipcMain.handle('drive:createFolder', async (_event, { name, parentId }) => {
  return createFolder(name, parentId || 'root');
});

ipcMain.handle('drive:rename', async (_event, { fileId, newName }) => {
  return renameFile(fileId, newName);
});

ipcMain.handle('drive:setFolderColor', async (_event, { fileId, folderColorRgb }) => {
  return setFolderColor(fileId, folderColorRgb);
});

ipcMain.handle('drive:trash', async (_event, { fileId }) => {
  return trashFile(fileId);
});

ipcMain.handle('drive:restore', async (_event, { fileId }) => {
  return restoreFile(fileId);
});

ipcMain.handle('drive:deletePermanent', async (_event, { fileId }) => {
  return deletePermanentFile(fileId);
});

ipcMain.handle('drive:emptyTrash', async () => {
  return emptyTrash();
});

ipcMain.handle('drive:move', async (_event, { fileId, newParentId, oldParents }) => {
  return moveFile(fileId, newParentId, oldParents);
});

ipcMain.handle('drive:shareAnyoneViewer', async (_event, { fileId }) => {
  const url = await shareAnyoneViewer(fileId);
  clipboard.writeText(url);
  return url;
});

ipcMain.handle('drive:getThumbnail', async (_event, { fileId, thumbnailLink, size = 0 }) => {
  const cacheKey = `${fileId}:${size || 'default'}`;
  if (thumbnailCache.has(cacheKey)) return thumbnailCache.get(cacheKey);
  const dataUrl = await fetchThumbnailDataUrl(fileId, thumbnailLink, size);
  if (dataUrl) {
    if (thumbnailCache.size > 500) {
      const firstKey = thumbnailCache.keys().next().value;
      thumbnailCache.delete(firstKey);
    }
    thumbnailCache.set(cacheKey, dataUrl);
  }
  return dataUrl;
});

ipcMain.handle('drive:getFolderPreview', async (_event, folderId) => {
  if (folderPreviewCache.has(folderId)) return folderPreviewCache.get(folderId);
  try {
    const dataUrl = await getFolderPreviewThumbnail(folderId);
    if (folderPreviewCache.size > 300) {
      const firstKey = folderPreviewCache.keys().next().value;
      folderPreviewCache.delete(firstKey);
    }
    folderPreviewCache.set(folderId, dataUrl || null);
    return dataUrl || null;
  } catch {
    return null;
  }
});

ipcMain.handle('drive:clearThumbnailCache', () => {
  const count = thumbnailCache.size + folderPreviewCache.size;
  thumbnailCache.clear();
  folderPreviewCache.clear();
  return count;
});

function parseLinkEntry(raw) {
  const line = (raw || '').trim();
  if (!line) return null;
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/,
    /docs\.google\.com\/(?:document|spreadsheets|presentation|drawings)\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/
  ];
  for (const re of patterns) {
    const m = line.match(re);
    if (m && m[1]) {
      return { kind: 'drive', id: m[1], raw: line };
    }
  }
  if (/^https?:\/\//i.test(line)) {
    let name = 'downloaded_file';
    try {
      const u = new URL(line);
      const base = path.basename(u.pathname);
      if (base && base !== '/') name = decodeURIComponent(base);
    } catch {}
    return { kind: 'url', url: line, name };
  }
  return null;
}

ipcMain.handle('link:downloadToPc', async (_event, { links, targetLocalDir }) => {
  if (!transferManager) return { count: 0, errors: [] };
  const settings = loadSettings();
  const destDir = targetLocalDir || settings.downloadDir;
  let count = 0;
  const errors = [];

  for (const raw of links || []) {
    const parsed = parseLinkEntry(raw);
    if (!parsed) {
      if (raw && raw.trim()) errors.push(`Link không hợp lệ: ${raw.trim()}`);
      continue;
    }
    try {
      if (parsed.kind === 'drive') {
        const meta = await getFileMeta(parsed.id);
        count += await transferManager.enqueueDriveItems([meta], destDir);
      } else {
        count += transferManager.enqueueDirectUrlDownload(parsed.url, parsed.name, destDir);
      }
    } catch (err) {
      errors.push(`${raw}: ${err.message}`);
    }
  }
  return { count, errors };
});

ipcMain.handle('link:saveToDrive', async (_event, { links, targetFolderId }) => {
  const destFolderId = targetFolderId && targetFolderId !== 'trash' ? targetFolderId : 'root';
  let copiedCount = 0;
  let queuedCount = 0;
  const errors = [];

  for (const raw of links || []) {
    const parsed = parseLinkEntry(raw);
    if (!parsed) {
      if (raw && raw.trim()) errors.push(`Link không hợp lệ: ${raw.trim()}`);
      continue;
    }
    try {
      if (parsed.kind === 'drive') {
        const meta = await getFileMeta(parsed.id);
        if (meta.mimeType === 'application/vnd.google-apps.folder') {
          copiedCount += await copyDriveFolderRecursive(meta.id, destFolderId, meta.name);
        } else {
          await copyDriveFile(meta.id, destFolderId, meta.name);
          copiedCount++;
        }
      } else if (transferManager) {
        queuedCount += transferManager.enqueueUrlToDrive(parsed.url, parsed.name, destFolderId);
      }
    } catch (err) {
      errors.push(`${raw}: ${err.message}`);
    }
  }
  return { copiedCount, queuedCount, errors };
});

// --- Transfer Manager IPC ---
ipcMain.handle('transfer:getState', () => {
  return transferManager ? transferManager.getSnapshot() : { tasks: [], stats: {} };
});

ipcMain.handle('transfer:uploadPaths', async (_event, { paths, targetFolderId }) => {
  if (!transferManager) return 0;
  return transferManager.enqueueLocalPaths(paths, targetFolderId || 'root');
});

ipcMain.handle('transfer:downloadItems', async (_event, { items, targetLocalDir }) => {
  if (!transferManager) return 0;
  const settings = loadSettings();
  return transferManager.enqueueDriveItems(items, targetLocalDir || settings.downloadDir);
});

ipcMain.handle('transfer:pause', (_event, id) => transferManager?.pauseTask(id));
ipcMain.handle('transfer:resume', (_event, id) => transferManager?.resumeTask(id));
ipcMain.handle('transfer:cancel', (_event, id) => transferManager?.cancelTask(id));
ipcMain.handle('transfer:pauseAll', () => transferManager?.pauseAll());
ipcMain.handle('transfer:resumeAll', () => transferManager?.resumeAll());
ipcMain.handle('transfer:cancelAll', () => transferManager?.cancelAll());
ipcMain.handle('transfer:clearCompleted', () => transferManager?.clearCompleted());
