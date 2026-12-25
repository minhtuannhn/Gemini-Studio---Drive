const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const EventEmitter = require('events');
const {
  FOLDER_MIME,
  ensureFolderPath,
  listFolderRecursive,
  uploadFileResumable,
  downloadFile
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

class TransferManager extends EventEmitter {
  constructor() {
    super();
    this.tasks = new Map(); // id -> task
    this.order = []; // task ids in insertion order
    this.activeIds = new Set();
    this.controllers = new Map(); // id -> AbortController
    this.folderCache = new Map(); // cached Drive folder path promises
    this.pausedAll = false;

    const settings = loadSettings();
    this.concurrency = settings.concurrency || 6;
    this.downloadSegments = settings.downloadSegments || 4;
    this.uploadChunkSizeBytes = (settings.uploadChunkSizeMB || 16) * 1024 * 1024;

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
      this.uploadChunkSizeBytes = (Number(uploadChunkSizeMB) || 16) * 1024 * 1024;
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

  async enqueueLocalPaths(localPaths, targetDriveFolderId = 'root') {
    const added = [];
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
                totalBytes: f.size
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
              totalBytes: stat.size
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

  async enqueueDriveItems(items, targetLocalDir) {
    const added = [];
    for (const item of items) {
      if (item.mimeType === FOLDER_MIME) {
        const files = await listFolderRecursive(item.id, item.name);
        for (const f of files) {
          const destPath = path.join(targetLocalDir, f.relativePath);
          added.push(
            this._createTask({
              type: 'download',
              name: f.name,
              relativePath: f.relativePath,
              fileId: f.id,
              mimeType: f.mimeType,
              destPath,
              totalBytes: Number(f.size) || 0
            })
          );
        }
      } else {
        const destPath = path.join(targetLocalDir, item.name);
        added.push(
          this._createTask({
            type: 'download',
            name: item.name,
            relativePath: item.name,
            fileId: item.id,
            mimeType: item.mimeType,
            destPath,
            totalBytes: Number(item.size) || 0
          })
        );
      }
    }
    this._pump();
    this._emitState();
    return added.length;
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
      if (task.type === 'upload') {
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
      this._pump();
      this._emitState();
    }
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
        error: t.error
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
