const path = require('path');
const { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, nativeImage } = require('electron');
const { loadSettings, saveSettings } = require('./settings');
const { loginWithGoogle, getUserInfo, logout, isLoggedIn } = require('./oauth');
const { getAbout, listFiles, createFolder, fetchThumbnailDataUrl } = require('./drive-api');
const { TransferManager } = require('./transfer-manager');

const thumbnailCache = new Map();

let mainWindow = null;
let transferManager = null;
let tray = null;
let isQuitting = false;
let latestStats = { activeCount: 0, queuedCount: 0, uploadSpeedBps: 0, downloadSpeedBps: 0 };

function createTrayIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2563eb"/><path d="M17.5 5L8 18h7l-1.5 9L24 14h-7l.5-9z" fill="#ffffff"/></svg>`;
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`).resize({ width: 16, height: 16 });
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
    if (process.platform !== 'darwin') app.quit();
  }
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

ipcMain.handle('drive:getThumbnail', async (_event, { fileId, thumbnailLink }) => {
  if (thumbnailCache.has(fileId)) return thumbnailCache.get(fileId);
  const dataUrl = await fetchThumbnailDataUrl(fileId, thumbnailLink);
  if (dataUrl) {
    if (thumbnailCache.size > 400) {
      const firstKey = thumbnailCache.keys().next().value;
      thumbnailCache.delete(firstKey);
    }
    thumbnailCache.set(fileId, dataUrl);
  }
  return dataUrl;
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
ipcMain.handle('transfer:clearCompleted', () => transferManager?.clearCompleted());
