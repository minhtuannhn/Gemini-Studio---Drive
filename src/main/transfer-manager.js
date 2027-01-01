const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const EventEmitter = require('events');
const {
  FOLDER_MIME,
  ensureFolderPath,
  listFolderRecursive,
  uploadFileResumable,
  downloadFile,
  trashFile
} = require('./drive-api');
const { loadSettings } = require('./settings');

async function walkLocalDir(dirPath, baseFolderName) {
  const results = [];
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = await walkLocalDir(fullPath, path.join(baseFolderName, entry.name));
      results.push(...sub);
    } else if (entry.isFile()) {
      const stat = await fs.promises.stat(fullPath);
      results.push({
        localPath: fullPath,
        fileName: entry.name,
        relativeDir: baseFolderName,
        size: stat.size
      });
    }
  }
  return results;
}

function parseContentDispositionName(header) {
  if (!header) return '';
  const star = /filename\*\s*=\s*(?:[\w-]+'')?([^;]+)/i.exec(header);
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  const raw = ((star && star[1]) || (plain && plain[1]) || '').trim();
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function resolveServerFileName(destPath, header) {
  const serverName = path.basename(parseContentDispositionName(header).trim());
  if (!serverName || serverName === '.' || serverName === '..' || /[\\/:*?"<>|\r\n]/.test(serverName)) {
    return destPath;
  }
  const current = path.basename(destPath);
  if (serverName === current) return destPath;
  // Chỉ đổi sang tên server khi tên hiện tại thiếu phần mở rộng (link không có đuôi file)
  if (path.extname(current).length > 1) return destPath;
  if (path.extname(serverName).length <= 1) return destPath;
  return path.join(path.dirname(destPath), serverName);
}

function downloadHttpUrl({ url, destPath, onProgress, signal, redirects = 0 }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('ABORTED'));
    if (redirects > 5) return reject(new Error('Too many redirects'));

    let u;
    try {
      u = new URL(url);
    } catch {
      return reject(new Error('URL không hợp lệ'));
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return reject(new Error('Chỉ hỗ trợ liên kết http/https'));
    }

    const client = u.protocol === 'https:' ? https : http;
    const req = client.request(
      {
        hostname: u.hostname,
        port: u.port || undefined,
        path: u.pathname + u.search,
        method: 'GET',
        headers: { 'User-Agent': 'Gemini-Studio-Drive/1.0' }
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          return resolve(downloadHttpUrl({ url: nextUrl, destPath, onProgress, signal, redirects: redirects + 1 }));
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }

        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        const finalPath = resolveServerFileName(destPath, res.headers['content-disposition']);
        const total = Number(res.headers['content-length']) || 0;
        const out = fs.createWriteStream(finalPath, { highWaterMark: 512 * 1024 });
        let downloaded = 0;

        const onAbort = () => {
          res.destroy();
          out.destroy();
          reject(new Error('ABORTED'));
        };
        if (signal) signal.addEventListener('abort', onAbort, { once: true });

        res.on('data', (chunk) => {
          downloaded += chunk.length;
          if (onProgress) onProgress(downloaded, total || downloaded);
          if (!out.write(chunk)) {
            res.pause();
            out.once('drain', () => res.resume());
          }
        });
        res.on('end', () => {
          if (signal) signal.removeEventListener('abort', onAbort);
          out.end(() => resolve({ destPath: finalPath, totalSize: total || downloaded }));
        });
        res.on('error', (err) => {
          if (signal) signal.removeEventListener('abort', onAbort);
          out.destroy();
          reject(err);
        });
        out.on('error', (err) => {
          if (signal) signal.removeEventListener('abort', onAbort);
          res.destroy();
          reject(err);
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

class TransferManager extends EventEmitter {
  constructor() {
    super();
    this.tasks = new Map(); // id -> task
    this.order = []; // task ids in insertion order
    this.activeIds = new Set();
    this.controllers = new Map(); // id -> AbortController
    this.folderCache = new Map(); // cached Drive folder path promises
    this.pendingTrash = new Map(); // driveItemId -> { left, failed } (dán "cut" từ Drive về máy)
    this.pausedAll = false;

    const settings = loadSettings();
    this.concurrency = settings.concurrency || 6;
    this.downloadSegments = settings.downloadSegments || 4;
    const initChunkMB = settings.uploadChunkSizeMB !== undefined ? Number(settings.uploadChunkSizeMB) : 64;
    this.uploadChunkSizeBytes = initChunkMB === 0 ? 0 : initChunkMB * 1024 * 1024;

    this._lastSampleTime = Date.now();
    this._speedTimer = setInterval(() => this._sampleSpeeds(), 350);
  }

  destroy() {
    clearInterval(this._speedTimer);
    for (const ctrl of this.controllers.values()) {
      ctrl.abort();
    }
  }

  updateConfig({ concurrency, downloadSegments, uploadChunkSizeMB }) {
    if (concurrency !== undefined) {
      this.concurrency = Math.max(1, Math.min(32, parseInt(concurrency, 10) || 6));
    }
    if (downloadSegments !== undefined) {
      this.downloadSegments = Math.max(1, Math.min(16, parseInt(downloadSegments, 10) || 4));
    }
    if (uploadChunkSizeMB !== undefined) {
      const mb = Number(uploadChunkSizeMB);
      this.uploadChunkSizeBytes = mb === 0 ? 0 : (mb || 64) * 1024 * 1024;
    }
    this._pump();
    this._emitState();
  }

  _createTask(data) {
    const id = crypto.randomUUID();
    const task = {
      id,
      status: 'queued', // queued | active | paused | completed | error | cancelled
      transferredBytes: 0,
      _lastBytes: 0,
      speedBps: 0,
      error: null,
      createdAt: Date.now(),
      ...data
    };
    this.tasks.set(id, task);
    this.order.unshift(id);
    return task;
  }

  async enqueueLocalPaths(localPaths, targetDriveFolderId = 'root', options = {}) {
    const added = [];
    const deleteLocalOnSuccess = Boolean(options.deleteLocalOnSuccess);
    for (const p of localPaths) {
      try {
        const stat = await fs.promises.stat(p);
        if (stat.isDirectory()) {
          const folderName = path.basename(p);
          const files = await walkLocalDir(p, folderName);
          for (const f of files) {
            added.push(
              this._createTask({
                type: 'upload',
                name: f.fileName,
                relativePath: path.join(f.relativeDir, f.fileName),
                localPath: f.localPath,
                relativeDir: f.relativeDir,
                targetParentId: targetDriveFolderId,
                totalBytes: f.size,
                deleteLocalOnSuccess
              })
            );
          }
        } else if (stat.isFile()) {
          const fileName = path.basename(p);
          added.push(
            this._createTask({
              type: 'upload',
              name: fileName,
              relativePath: fileName,
              localPath: p,
              relativeDir: '',
              targetParentId: targetDriveFolderId,
              totalBytes: stat.size,
              deleteLocalOnSuccess
            })
          );
        }
      } catch (err) {
        this.emit('notice', { level: 'error', message: `Không thể đọc "${p}": ${err.message}` });
      }
    }
    this._pump();
    this._emitState();
    return added.length;
  }

  async enqueueDriveItems(items, targetLocalDir, options = {}) {
    const added = [];
    const trashSource = Boolean(options.trashSource);

    for (const item of items) {
      // Lối tắt Drive không có nội dung để tải
      if (item.mimeType === 'application/vnd.google-apps.shortcut') {
        this.emit('notice', {
          level: 'error',
          message: `Bỏ qua "${item.name}": lối tắt (shortcut) trên Drive không tải trực tiếp được.`
        });
        continue;
      }

      const created = [];
      if (item.mimeType === FOLDER_MIME) {
        const files = await listFolderRecursive(item.id, item.name);
        for (const f of files) {
          const destPath = path.join(targetLocalDir, f.relativePath);
          created.push(
            this._createTask({
              type: 'download',
              name: f.name,
              relativePath: f.relativePath,
              fileId: f.id,
              mimeType: f.mimeType,
              destPath,
              totalBytes: Number(f.size) || 0,
              trashDriveSourceId: trashSource ? item.id : null
            })
          );
        }
      } else {
        const destPath = path.join(targetLocalDir, item.name);
        created.push(
          this._createTask({
            type: 'download',
            name: item.name,
            relativePath: item.name,
            fileId: item.id,
            mimeType: item.mimeType,
            destPath,
            totalBytes: Number(item.size) || 0,
            trashDriveSourceId: trashSource ? item.id : null
          })
        );
      }

      if (trashSource && created.length) {
        const current = this.pendingTrash.get(item.id) || { left: 0, failed: 0 };
        current.left += created.length;
        this.pendingTrash.set(item.id, current);
      }
      added.push(...created);
    }
    this._pump();
    this._emitState();
    return added.length;
  }

  enqueueDirectUrlDownload(url, fileName, targetLocalDir) {
    const destPath = path.join(targetLocalDir, fileName);
    this._createTask({
      type: 'download',
      subtype: 'url-download',
      name: fileName,
      relativePath: fileName,
      url,
      destPath,
      totalBytes: 0
    });
    this._pump();
    this._emitState();
    return 1;
  }

  enqueueUrlToDrive(url, fileName, targetDriveFolderId = 'root') {
    this._createTask({
      type: 'upload',
      subtype: 'url-to-drive',
      name: fileName,
      relativePath: `${fileName} (Link → Drive)`,
      url,
      targetParentId: targetDriveFolderId,
      totalBytes: 0
    });
    this._pump();
    this._emitState();
    return 1;
  }

  _pump() {
    if (this.pausedAll) return;
    while (this.activeIds.size < this.concurrency) {
      // Find oldest queued task (from end of `order` since we unshift)
      let nextTask = null;
      for (let i = this.order.length - 1; i >= 0; i--) {
        const t = this.tasks.get(this.order[i]);
        if (t && t.status === 'queued') {
          nextTask = t;
          break;
        }
      }
      if (!nextTask) break;
      this._startTask(nextTask);
    }
  }

  async _startTask(task) {
    this.activeIds.add(task.id);
    task.status = 'active';
    task.error = null;
    const controller = new AbortController();
    this.controllers.set(task.id, controller);
    this._emitState();

    try {
      if (task.subtype === 'url-to-drive') {
        let tmpDir = '';
        try {
          tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), `gdrive_url_${task.id}_`));
          const tmpBase = path.join(tmpDir, path.basename(task.name || '') || 'download');
          const dlRes = await downloadHttpUrl({
            url: task.url,
            destPath: tmpBase,
            signal: controller.signal,
            onProgress: (downloaded, total) => {
              task.transferredBytes = Math.round(downloaded * 0.5);
              if (total > 0) task.totalBytes = total;
            }
          });
          // Server có thể trả tên tệp khác (Content-Disposition) — dùng tên thật để upload
          const tmpFile = dlRes.destPath || tmpBase;
          const uploadName = path.basename(tmpFile);
          const fileSize = dlRes.totalSize || (await fs.promises.stat(tmpFile)).size;
          task.totalBytes = fileSize;
          await uploadFileResumable({
            filePath: tmpFile,
            fileName: uploadName,
            parentId: task.targetParentId,
            fileSize,
            chunkSizeBytes: this.uploadChunkSizeBytes,
            signal: controller.signal,
            onProgress: (sent, total) => {
              task.transferredBytes = Math.round(fileSize * 0.5 + sent * 0.5);
              if (total > 0) task.totalBytes = total;
            }
          });
        } finally {
          if (tmpDir) fs.rm(tmpDir, { recursive: true, force: true }, () => {});
        }
      } else if (task.subtype === 'url-download') {
        const dlRes = await downloadHttpUrl({
          url: task.url,
          destPath: task.destPath,
          signal: controller.signal,
          onProgress: (downloaded, total) => {
            task.transferredBytes = downloaded;
            if (total > 0) task.totalBytes = total;
          }
        });
        if (dlRes?.destPath && dlRes.destPath !== task.destPath) {
          task.destPath = dlRes.destPath;
          task.name = path.basename(dlRes.destPath);
          task.relativePath = task.name;
        }
      } else if (task.type === 'upload') {
        const parentId = task.relativeDir
          ? await ensureFolderPath(task.relativeDir, task.targetParentId, this.folderCache)
          : task.targetParentId;

        await uploadFileResumable({
          filePath: task.localPath,
          fileName: task.name,
          parentId,
          fileSize: task.totalBytes,
          chunkSizeBytes: this.uploadChunkSizeBytes,
          signal: controller.signal,
          onProgress: (sent, total) => {
            task.transferredBytes = sent;
            if (total > 0) task.totalBytes = total;
          }
        });

        // "Chuyển lên Drive": xoá tệp local sau khi upload thành công
        if (task.deleteLocalOnSuccess && task.localPath) {
          await fs.promises.unlink(task.localPath).catch(() => {});
          task.localDeleted = true;
        }
      } else {
        await downloadFile({
          fileId: task.fileId,
          fileName: task.name,
          mimeType: task.mimeType,
          fileSize: task.totalBytes,
          destPath: task.destPath,
          segments: this.downloadSegments,
          signal: controller.signal,
          onProgress: (downloaded, total) => {
            task.transferredBytes = downloaded;
            if (total > 0) task.totalBytes = total;
          }
        });
      }

      task.status = 'completed';
      task.transferredBytes = task.totalBytes;
      task.speedBps = 0;
    } catch (err) {
      if (err.message === 'ABORTED' || controller.signal.aborted) {
        if (task.status !== 'paused') {
          task.status = 'cancelled';
        }
      } else {
        task.status = 'error';
        task.error = err.message || 'Transfer failed';
      }
      task.speedBps = 0;
    } finally {
      this.activeIds.delete(task.id);
      this.controllers.delete(task.id);
      this._settleDriveTrash(task);
      this._pump();
      this._emitState();
    }
  }

  /**
   * Sau khi tải xong một tệp thuộc mục Drive được "cắt" (dán về máy),
   * khi toàn bộ tệp của mục đó xong và không có lỗi thì chuyển mục gốc vào Thùng rác Drive.
   */
  _settleDriveTrash(task) {
    const sourceId = task.trashDriveSourceId;
    if (!sourceId) return;

    const entry = this.pendingTrash.get(sourceId) || { left: 0, failed: 0 };
    entry.left = Math.max(0, entry.left - 1);
    if (task.status !== 'completed') entry.failed += 1;

    if (entry.left > 0) {
      this.pendingTrash.set(sourceId, entry);
      return;
    }

    this.pendingTrash.delete(sourceId);
    if (entry.failed > 0) {
      this.emit('notice', { level: 'error', message: 'Giữ nguyên mục trên Drive vì có tệp tải về bị lỗi.' });
      return;
    }

    trashFile(sourceId)
      .then(() => this.emit('notice', { level: 'success', message: 'Đã chuyển mục gốc trên Drive vào Thùng rác.' }))
      .catch((err) => this.emit('notice', { level: 'error', message: `Không chuyển được mục trên Drive vào Thùng rác: ${err.message}` }));
  }

  pauseTask(id) {
    const task = this.tasks.get(id);
    if (!task) return;
    if (task.status === 'active') {
      task.status = 'paused';
      task.speedBps = 0;
      this.controllers.get(id)?.abort();
    } else if (task.status === 'queued') {
      task.status = 'paused';
    }
    this._emitState();
  }

  resumeTask(id) {
    const task = this.tasks.get(id);
    if (!task) return;
    if (task.status === 'paused' || task.status === 'error' || task.status === 'cancelled') {
      task.status = 'queued';
      task.error = null;
      task.transferredBytes = 0;
      task._lastBytes = 0;
      this._pump();
      this._emitState();
    }
  }

  cancelTask(id) {
    const task = this.tasks.get(id);
    if (!task) return;
    if (task.status === 'active') {
      task.status = 'cancelled';
      task.speedBps = 0;
      this.controllers.get(id)?.abort();
    } else if (task.status === 'queued' || task.status === 'paused') {
      task.status = 'cancelled';
    }
    this._emitState();
  }

  pauseAll() {
    this.pausedAll = true;
    for (const t of this.tasks.values()) {
      if (t.status === 'active' || t.status === 'queued') {
        t.status = 'paused';
        t.speedBps = 0;
      }
    }
    for (const id of this.activeIds) {
      this.controllers.get(id)?.abort();
    }
    this._emitState();
  }

  resumeAll() {
    this.pausedAll = false;
    for (const t of this.tasks.values()) {
      if (t.status === 'paused' || t.status === 'error') {
        t.status = 'queued';
        t.error = null;
        t.transferredBytes = 0;
        t._lastBytes = 0;
      }
    }
    this._pump();
    this._emitState();
  }

  cancelAll() {
    this.pausedAll = false;
    for (const t of this.tasks.values()) {
      if (t.status === 'active') {
        t.status = 'cancelled';
        t.speedBps = 0;
        this.controllers.get(t.id)?.abort();
      } else if (t.status === 'queued' || t.status === 'paused') {
        t.status = 'cancelled';
        t.speedBps = 0;
      }
    }
    this._emitState();
  }

  clearCompleted() {
    this.order = this.order.filter((id) => {
      const t = this.tasks.get(id);
      if (!t) return false;
      if (t.status === 'completed' || t.status === 'cancelled') {
        this.tasks.delete(id);
        return false;
      }
      return true;
    });
    this._emitState();
  }

  _sampleSpeeds() {
    const now = Date.now();
    const dtSec = Math.max(0.1, (now - this._lastSampleTime) / 1000);
    this._lastSampleTime = now;

    let hasActive = false;
    for (const id of this.activeIds) {
      const t = this.tasks.get(id);
      if (!t) continue;
      hasActive = true;
      const delta = Math.max(0, t.transferredBytes - t._lastBytes);
      t._lastBytes = t.transferredBytes;
      const instSpeed = delta / dtSec;
      // Exponential moving average for smooth UI readout
      t.speedBps = t.speedBps ? t.speedBps * 0.55 + instSpeed * 0.45 : instSpeed;
    }

    if (hasActive) {
      this._emitState();
    }
  }

  getSnapshot() {
    let uploadSpeedBps = 0;
    let downloadSpeedBps = 0;
    let queuedCount = 0;
    let activeCount = 0;
    let completedCount = 0;

    const list = [];
    for (const id of this.order) {
      const t = this.tasks.get(id);
      if (!t) continue;
      if (t.status === 'active') {
        activeCount++;
        if (t.type === 'upload') uploadSpeedBps += t.speedBps;
        else downloadSpeedBps += t.speedBps;
      } else if (t.status === 'queued') {
        queuedCount++;
      } else if (t.status === 'completed') {
        completedCount++;
      }

      list.push({
        id: t.id,
        type: t.type,
        name: t.name,
        relativePath: t.relativePath,
        status: t.status,
        transferredBytes: t.transferredBytes,
        totalBytes: t.totalBytes,
        speedBps: Math.round(t.speedBps),
        error: t.error,
        deleteLocalOnSuccess: Boolean(t.deleteLocalOnSuccess)
      });
    }

    return {
      tasks: list,
      stats: {
        activeCount,
        queuedCount,
        completedCount,
        concurrency: this.concurrency,
        downloadSegments: this.downloadSegments,
        uploadSpeedBps: Math.round(uploadSpeedBps),
        downloadSpeedBps: Math.round(downloadSpeedBps),
        pausedAll: this.pausedAll
      }
    };
  }

  _emitState() {
    this.emit('state', this.getSnapshot());
  }
}

module.exports = { TransferManager };
