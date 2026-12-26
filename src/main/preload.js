const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // File path resolution for drag & drop in Electron >= 32
  getPathForFile: (file) => webUtils.getPathForFile(file),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
  chooseDownloadDir: () => ipcRenderer.invoke('dialog:chooseDownloadDir'),
  chooseBackgroundImage: () => ipcRenderer.invoke('dialog:chooseBackgroundImage'),
  getBackgroundImage: () => ipcRenderer.invoke('background:getImage'),
  chooseUploadFiles: () => ipcRenderer.invoke('dialog:chooseUploadFiles'),
  chooseUploadFolders: () => ipcRenderer.invoke('dialog:chooseUploadFolders'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),

  // Local computer
  listLocalDrives: () => ipcRenderer.invoke('local:listDrives'),
  listUserFolders: () => ipcRenderer.invoke('local:listUserFolders'),

  // Auth
  getAuthStatus: () => ipcRenderer.invoke('auth:status'),
  login: () => ipcRenderer.invoke('auth:login'),
  logout: () => ipcRenderer.invoke('auth:logout'),

  // Drive
  listFiles: (params) => ipcRenderer.invoke('drive:list', params),
  createFolder: (name, parentId) => ipcRenderer.invoke('drive:createFolder', { name, parentId }),
  renameFile: (fileId, newName) => ipcRenderer.invoke('drive:rename', { fileId, newName }),
  setFolderColor: (fileId, folderColorRgb) =>
    ipcRenderer.invoke('drive:setFolderColor', { fileId, folderColorRgb }),
  trashFile: (fileId) => ipcRenderer.invoke('drive:trash', { fileId }),
  restoreFile: (fileId) => ipcRenderer.invoke('drive:restore', { fileId }),
  deletePermanentFile: (fileId) => ipcRenderer.invoke('drive:deletePermanent', { fileId }),
  emptyTrash: () => ipcRenderer.invoke('drive:emptyTrash'),
  moveFile: (fileId, newParentId, oldParents) =>
    ipcRenderer.invoke('drive:move', { fileId, newParentId, oldParents }),
  shareAnyoneViewer: (fileId) =>
    ipcRenderer.invoke('drive:shareAnyoneViewer', { fileId }),
  getThumbnail: (fileId, thumbnailLink, size = 0) =>
    ipcRenderer.invoke('drive:getThumbnail', { fileId, thumbnailLink, size }),
  getFolderPreview: (folderId) =>
    ipcRenderer.invoke('drive:getFolderPreview', folderId),
  clearThumbnailCache: () => ipcRenderer.invoke('drive:clearThumbnailCache'),
  getMediaPreviewUrl: (fileId) => ipcRenderer.invoke('media:getPreviewUrl', fileId),

  // Link Downloader
  downloadFromLinksToPc: (links, targetLocalDir) =>
    ipcRenderer.invoke('link:downloadToPc', { links, targetLocalDir }),
  saveLinksToDrive: (links, targetFolderId) =>
    ipcRenderer.invoke('link:saveToDrive', { links, targetFolderId }),

  // Transfers
  getTransferState: () => ipcRenderer.invoke('transfer:getState'),
  uploadPaths: (paths, targetFolderId) =>
    ipcRenderer.invoke('transfer:uploadPaths', { paths, targetFolderId }),
  downloadItems: (items, targetLocalDir) =>
    ipcRenderer.invoke('transfer:downloadItems', { items, targetLocalDir }),
  pauseTransfer: (id) => ipcRenderer.invoke('transfer:pause', id),
  resumeTransfer: (id) => ipcRenderer.invoke('transfer:resume', id),
  cancelTransfer: (id) => ipcRenderer.invoke('transfer:cancel', id),
  pauseAll: () => ipcRenderer.invoke('transfer:pauseAll'),
  resumeAll: () => ipcRenderer.invoke('transfer:resumeAll'),
  cancelAll: () => ipcRenderer.invoke('transfer:cancelAll'),
  clearCompleted: () => ipcRenderer.invoke('transfer:clearCompleted'),

  // Events
  onTransferState: (cb) => ipcRenderer.on('transfer:state', (_e, data) => cb(data)),
  onNotice: (cb) => ipcRenderer.on('app:notice', (_e, data) => cb(data))
});
