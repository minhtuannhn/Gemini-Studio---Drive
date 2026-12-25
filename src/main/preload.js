const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // File path resolution for drag & drop in Electron >= 32
  getPathForFile: (file) => webUtils.getPathForFile(file),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
  chooseDownloadDir: () => ipcRenderer.invoke('dialog:chooseDownloadDir'),
  chooseUploadFiles: () => ipcRenderer.invoke('dialog:chooseUploadFiles'),
  chooseUploadFolders: () => ipcRenderer.invoke('dialog:chooseUploadFolders'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),

  // Auth
  getAuthStatus: () => ipcRenderer.invoke('auth:status'),
  login: () => ipcRenderer.invoke('auth:login'),
  logout: () => ipcRenderer.invoke('auth:logout'),

  // Drive
  listFiles: (params) => ipcRenderer.invoke('drive:list', params),
  createFolder: (name, parentId) => ipcRenderer.invoke('drive:createFolder', { name, parentId }),
  getThumbnail: (fileId, thumbnailLink) =>
    ipcRenderer.invoke('drive:getThumbnail', { fileId, thumbnailLink }),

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
  clearCompleted: () => ipcRenderer.invoke('transfer:clearCompleted'),

  // Events
  onTransferState: (cb) => ipcRenderer.on('transfer:state', (_e, data) => cb(data)),
  onNotice: (cb) => ipcRenderer.on('app:notice', (_e, data) => cb(data))
});
