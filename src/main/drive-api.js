const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL, URLSearchParams } = require('url');
const { getValidAccessToken } = require('./oauth');

// Persistent HTTP/1.1 keep-alive agent with high socket pool and IPv4 for maximum throughput
const httpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 128,
  maxFreeSockets: 32,
  family: 4
});

const FOLDER_MIME = 'application/vnd.google-apps.folder';

const GOOGLE_EXPORT_MAP = {
  'application/vnd.google-apps.document': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: '.docx'
  },
  'application/vnd.google-apps.spreadsheet': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ext: '.xlsx'
  },
  'application/vnd.google-apps.presentation': {
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: '.pptx'
  },
  'application/vnd.google-apps.drawing': {
    mimeType: 'image/png',
    ext: '.png'
  }
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function apiRequest(urlString, { method = 'GET', headers = {}, body = null } = {}) {
  const token = await getValidAccessToken();
  return new Promise((resolve, reject) => {
    const u = new URL(urlString);
    const reqHeaders = {
      Authorization: `Bearer ${token}`,
      ...headers
    };
    if (body && !reqHeaders['Content-Length']) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method,
        headers: reqHeaders,
        agent: httpsAgent
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(text ? JSON.parse(text) : {});
            } catch {
              resolve(text);
            }
          } else {
            let msg = `HTTP ${res.statusCode}`;
            try {
              const parsed = JSON.parse(text);
              msg = parsed.error?.message || msg;
            } catch {
              if (text) msg += `: ${text.slice(0, 200)}`;
            }
            const err = new Error(msg);
            err.statusCode = res.statusCode;
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function getAbout() {
  const data = await apiRequest(
    'https://www.googleapis.com/drive/v3/about?fields=user,storageQuota'
  );
  return data;
}

async function listFiles({ folderId = 'root', pageToken = '', search = '' } = {}) {
  let q = folderId === 'trash' ? 'trashed = true' : 'trashed = false';
  if (search && search.trim()) {
    const escaped = search.trim().replace(/'/g, "\\'");
    q += ` and name contains '${escaped}'`;
  } else if (folderId !== 'trash') {
    q += ` and '${folderId}' in parents`;
  }

  const params = new URLSearchParams({
    q,
    fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,parents,thumbnailLink,webViewLink,folderColorRgb)',
    orderBy: 'folder,name',
    pageSize: '200',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true'
  });
  if (pageToken) params.set('pageToken', pageToken);

  return apiRequest(`https://www.googleapis.com/drive/v3/files?${params.toString()}`);
}

async function findFolderByName(name, parentId = 'root') {
  const escaped = name.replace(/'/g, "\\'");
  const q = `trashed = false and mimeType = '${FOLDER_MIME}' and name = '${escaped}' and '${parentId}' in parents`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name)',
    pageSize: '1',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true'
  });
  const res = await apiRequest(`https://www.googleapis.com/drive/v3/files?${params.toString()}`);
  return res.files?.[0] || null;
}

async function createFolder(name, parentId = 'root') {
  return apiRequest(
    'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,mimeType',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        mimeType: FOLDER_MIME,
        parents: [parentId]
      })
    }
  );
}

async function renameFile(fileId, newName) {
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName })
    }
  );
}

async function setFolderColor(fileId, folderColorRgb) {
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,folderColorRgb`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderColorRgb })
    }
  );
}

async function trashFile(fileId) {
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,trashed`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true })
    }
  );
}

async function restoreFile(fileId) {
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,trashed`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: false })
    }
  );
}

async function deletePermanentFile(fileId) {
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE'
    }
  );
}

async function emptyTrash() {
  return apiRequest('https://www.googleapis.com/drive/v3/files/trash', {
    method: 'DELETE'
  });
}

async function moveFile(fileId, newParentId, oldParents) {
  let removeParents = Array.isArray(oldParents) ? oldParents.join(',') : (oldParents || '');
  if (!removeParents) {
    const meta = await apiRequest(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=parents`
    );
    removeParents = (meta.parents || []).join(',');
  }
  const params = new URLSearchParams({
    addParents: newParentId,
    supportsAllDrives: 'true',
    fields: 'id,name,parents'
  });
  if (removeParents) params.set('removeParents', removeParents);
  return apiRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${params.toString()}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
}

/**
 * Thread-safe folder creation along a relative path (e.g. "Photos/2026/Trip").
 * Uses folderCache (Map<string, Promise<string>>) so parallel upload threads never create duplicate folders.
 */
async function ensureFolderPath(relativeFolderPath, rootParentId = 'root', folderCache = new Map()) {
  if (!relativeFolderPath || relativeFolderPath === '.' || relativeFolderPath === '/') {
    return rootParentId;
  }

  const parts = relativeFolderPath
    .split(/[\\/]/)
    .map((p) => p.trim())
    .filter(Boolean);

  let currentParentId = rootParentId;
  let accumulatedKey = rootParentId;

  for (const part of parts) {
    accumulatedKey += `/${part}`;
    if (!folderCache.has(accumulatedKey)) {
      const parentForThis = currentParentId;
      const promise = (async () => {
        const existing = await findFolderByName(part, parentForThis);
        if (existing) return existing.id;
        const created = await createFolder(part, parentForThis);
        return created.id;
      })();
      folderCache.set(accumulatedKey, promise);
    }
    try {
      currentParentId = await folderCache.get(accumulatedKey);
    } catch (err) {
      folderCache.delete(accumulatedKey);
      throw err;
    }
  }

  return currentParentId;
}

/**
 * Recursively collects all files inside a Google Drive folder for folder download.
 */
async function listFolderRecursive(folderId, basePath = '') {
  const results = [];
  let pageToken = '';

  do {
    const res = await listFiles({ folderId, pageToken });
    for (const item of res.files || []) {
      const relPath = basePath ? path.join(basePath, item.name) : item.name;
      if (item.mimeType === FOLDER_MIME) {
        const sub = await listFolderRecursive(item.id, relPath);
        results.push(...sub);
      } else {
        results.push({
          ...item,
          relativePath: relPath
        });
      }
    }
    pageToken = res.nextPageToken || '';
  } while (pageToken);

  return results;
}

async function initiateResumableUpload({ fileName, parentId, fileSize }) {
  const token = await getValidAccessToken();
  const metadata = JSON.stringify({
    name: fileName,
    parents: [parentId]
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'www.googleapis.com',
        path: '/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,size',
        method: 'POST',
        agent: httpsAgent,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'Content-Length': Buffer.byteLength(metadata),
          'X-Upload-Content-Length': String(fileSize)
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300 && res.headers.location) {
            resolve(res.headers.location);
          } else {
            const text = Buffer.concat(chunks).toString('utf8');
            const err = new Error(`Failed to initiate upload (${res.statusCode}): ${text.slice(0, 200)}`);
            err.statusCode = res.statusCode;
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.write(metadata);
    req.end();
  });
}

function queryUploadOffset(uploadUrl, fileSize) {
  return new Promise((resolve, reject) => {
    const u = new URL(uploadUrl);
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'PUT',
        agent: httpsAgent,
        headers: {
          'Content-Length': '0',
          'Content-Range': `bytes */${fileSize}`
        }
      },
      (res) => {
        res.resume();
        if (res.statusCode === 308) {
          const range = res.headers.range; // e.g., bytes=0-16777215
          if (range) {
            const match = range.match(/bytes=0-(\d+)/);
            if (match) return resolve(Number(match[1]) + 1);
          }
          return resolve(0);
        }
        if (res.statusCode === 200 || res.statusCode === 201) {
          return resolve(fileSize);
        }
        reject(new Error(`Unexpected offset check status: ${res.statusCode}`));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function uploadChunk({ uploadUrl, filePath, start, end, totalSize, onBytesSent, signal }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(new Error('ABORTED'));
    }

    const u = new URL(uploadUrl);
    const chunkLen = end - start + 1;
    let sentInChunk = 0;

    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'PUT',
        agent: httpsAgent,
        headers: {
          'Content-Length': String(chunkLen),
          'Content-Range': `bytes ${start}-${end}/${totalSize}`
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          if (res.statusCode === 308) {
            resolve({ done: false, statusCode: 308 });
          } else if (res.statusCode === 200 || res.statusCode === 201) {
            const text = Buffer.concat(chunks).toString('utf8');
            try {
              resolve({ done: true, file: JSON.parse(text) });
            } catch {
              resolve({ done: true, file: {} });
            }
          } else {
            const text = Buffer.concat(chunks).toString('utf8');
            const err = new Error(`Chunk upload failed (${res.statusCode}): ${text.slice(0, 200)}`);
            err.statusCode = res.statusCode;
            reject(err);
          }
        });
      }
    );

    const onAbort = () => {
      readStream.destroy();
      req.destroy(new Error('ABORTED'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const readStream = fs.createReadStream(filePath, {
      start,
      end,
      highWaterMark: 2 * 1024 * 1024 // 2MB buffer for high-speed streaming
    });

    req.setNoDelay(true);

    readStream.on('data', (buf) => {
      sentInChunk += buf.length;
      if (onBytesSent) onBytesSent(start + sentInChunk);
      const ok = req.write(buf);
      if (!ok) {
        readStream.pause();
        req.once('drain', () => readStream.resume());
      }
    });

    readStream.on('end', () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      req.end();
    });

    readStream.on('error', (err) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      req.destroy(err);
      reject(err);
    });

    req.on('error', (err) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      readStream.destroy();
      reject(err);
    });
  });
}

async function uploadEmptyFile({ fileName, parentId }) {
  const token = await getValidAccessToken();
  const boundary = 'gdrive_turbo_' + Date.now();
  const metadata = JSON.stringify({ name: fileName, parents: [parentId] });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n\r\n--${boundary}--`;

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'www.googleapis.com',
        path: '/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,size',
        method: 'POST',
        agent: httpsAgent,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
          'Content-Length': Buffer.byteLength(body)
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(JSON.parse(text));
          } else {
            reject(new Error(`Empty file upload failed (${res.statusCode}): ${text}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/**
 * Unlimited-speed Resumable Upload with large chunks and automatic retry/resume.
 */
function isRateLimitOrRetryable(err) {
  if (!err) return false;
  if (!err.statusCode || err.statusCode >= 500 || err.statusCode === 429 || err.statusCode === 408) {
    return true;
  }
  if (err.statusCode === 403) {
    const msg = (err.message || '').toLowerCase();
    return msg.includes('rate limit') || msg.includes('ratelimitexceeded') || msg.includes('userratelimitexceeded');
  }
  return false;
}

async function uploadSmallFileMultipart({ filePath, fileName, parentId, fileSize, onProgress, signal }) {
  const token = await getValidAccessToken();
  const boundary = 'gdrive_turbo_' + Date.now() + '_' + Math.random().toString(16).slice(2);
  const metadata = JSON.stringify({ name: fileName, parents: [parentId] });
  const headerPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
      `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`
  );
  const footerPart = Buffer.from(`\r\n--${boundary}--`);
  const fileBuf = await fs.promises.readFile(filePath);
  const totalContentLength = headerPart.length + fileBuf.length + footerPart.length;

  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('ABORTED'));
    const req = https.request(
      {
        hostname: 'www.googleapis.com',
        path: '/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,size',
        method: 'POST',
        agent: httpsAgent,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
          'Content-Length': String(totalContentLength)
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode >= 200 && res.statusCode < 300) {
            if (onProgress) onProgress(fileSize, fileSize);
            try {
              resolve(JSON.parse(text));
            } catch {
              resolve({});
            }
          } else {
            const err = new Error(`Multipart upload failed (${res.statusCode}): ${text.slice(0, 200)}`);
            err.statusCode = res.statusCode;
            reject(err);
          }
        });
      }
    );
    const onAbort = () => req.destroy(new Error('ABORTED'));
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    req.setNoDelay(true);
    req.on('error', (err) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(err);
    });
    req.write(headerPart);
    if (fileBuf.length > 0) req.write(fileBuf);
    req.end(footerPart, () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    });
  });
}

async function uploadFileResumable({
  filePath,
  fileName,
  parentId = 'root',
  fileSize,
  chunkSizeBytes = 64 * 1024 * 1024,
  onProgress,
  signal
}) {
  if (fileSize === 0) {
    const file = await uploadEmptyFile({ fileName, parentId });
    if (onProgress) onProgress(0, 0);
    return file;
  }

  // Fast 1-request multipart upload for files <= 4MB (cuts round-trips in half)
  if (fileSize <= 4 * 1024 * 1024) {
    let mpRetries = 0;
    while (true) {
      try {
        return await uploadSmallFileMultipart({ filePath, fileName, parentId, fileSize, onProgress, signal });
      } catch (err) {
        if (err.message === 'ABORTED' || signal?.aborted) throw new Error('ABORTED');
        if (!isRateLimitOrRetryable(err) || mpRetries >= 5) break; // fallback to resumable if non-retryable
        mpRetries++;
        await sleep(Math.min(1000 * Math.pow(2, mpRetries) + Math.floor(Math.random() * 800), 25000));
      }
    }
  }

  const uploadUrl = await initiateResumableUpload({ fileName, parentId, fileSize });
  let offset = 0;
  let retries = 0;
  const maxRetries = 6;
  const effectiveChunk = chunkSizeBytes > 0 ? chunkSizeBytes : fileSize;

  while (offset < fileSize) {
    if (signal?.aborted) throw new Error('ABORTED');

    const end = Math.min(offset + effectiveChunk - 1, fileSize - 1);
    try {
      const result = await uploadChunk({
        uploadUrl,
        filePath,
        start: offset,
        end,
        totalSize: fileSize,
        onBytesSent: (sent) => {
          if (onProgress) onProgress(sent, fileSize);
        },
        signal
      });

      retries = 0;
      if (result.done) {
        if (onProgress) onProgress(fileSize, fileSize);
        return result.file;
      }
      offset = end + 1;
    } catch (err) {
      if (err.message === 'ABORTED' || signal?.aborted) {
        throw new Error('ABORTED');
      }
      if (!isRateLimitOrRetryable(err) || retries >= maxRetries) {
        throw err;
      }
      retries++;
      const jitter = Math.floor(Math.random() * 1000);
      await sleep(Math.min(1200 * Math.pow(2, retries) + jitter, 32000));
      try {
        offset = await queryUploadOffset(uploadUrl, fileSize);
      } catch {
        // Keep previous offset if query fails
      }
    }
  }
}

function streamDownloadSingle({ urlPath, destPath, totalSize, onProgress, signal }) {
  return new Promise(async (resolve, reject) => {
    if (signal?.aborted) return reject(new Error('ABORTED'));
    try {
      const token = await getValidAccessToken();
      fs.mkdirSync(path.dirname(destPath), { recursive: true });

      const req = https.request(
        {
          hostname: 'www.googleapis.com',
          path: urlPath,
          method: 'GET',
          agent: httpsAgent,
          headers: {
            Authorization: `Bearer ${token}`
          }
        },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            // Follow redirect if any
            return reject(new Error(`Unexpected redirect ${res.statusCode}`));
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
              const err = new Error(`Download failed (${res.statusCode}): ${Buffer.concat(chunks).toString('utf8').slice(0, 200)}`);
              err.statusCode = res.statusCode;
              reject(err);
            });
            return;
          }

          const out = fs.createWriteStream(destPath, { highWaterMark: 512 * 1024 });
          let downloaded = 0;

          const onAbort = () => {
            res.destroy();
            out.destroy();
            reject(new Error('ABORTED'));
          };
          if (signal) signal.addEventListener('abort', onAbort, { once: true });

          res.on('data', (chunk) => {
            downloaded += chunk.length;
            if (onProgress) onProgress(downloaded, totalSize || downloaded);
            const ok = out.write(chunk);
            if (!ok) {
              res.pause();
              out.once('drain', () => res.resume());
            }
          });

          res.on('end', () => {
            if (signal) signal.removeEventListener('abort', onAbort);
            out.end(() => resolve(destPath));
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
    } catch (e) {
      reject(e);
    }
  });
}

async function downloadRangeSegment({ fileId, start, end, fileHandle, onDelta, signal }) {
  let current = start;
  let retries = 0;
  const maxRetries = 6;

  while (current <= end) {
    if (signal?.aborted) throw new Error('ABORTED');
    try {
      const token = await getValidAccessToken();
      await new Promise((resolve, reject) => {
        const req = https.request(
          {
            hostname: 'www.googleapis.com',
            path: `/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
            method: 'GET',
            agent: httpsAgent,
            headers: {
              Authorization: `Bearer ${token}`,
              Range: `bytes=${current}-${end}`
            }
          },
          (res) => {
            if (res.statusCode !== 206 && res.statusCode !== 200) {
              const chunks = [];
              res.on('data', (c) => chunks.push(c));
              res.on('end', () => {
                const err = new Error(`Segment download failed (${res.statusCode}): ${Buffer.concat(chunks).toString('utf8').slice(0, 200)}`);
                err.statusCode = res.statusCode;
                reject(err);
              });
              return;
            }

            let writeChain = Promise.resolve();
            const onAbort = () => {
              res.destroy();
              reject(new Error('ABORTED'));
            };
            if (signal) signal.addEventListener('abort', onAbort, { once: true });

            res.on('data', (chunk) => {
              const writePos = current;
              current += chunk.length;
              if (onDelta) onDelta(chunk.length);

              res.pause();
              writeChain = writeChain
                .then(() => fileHandle.write(chunk, 0, chunk.length, writePos))
                .then(() => {
                  if (!signal?.aborted) res.resume();
                })
                .catch((err) => {
                  res.destroy(err);
                });
            });

            res.on('end', () => {
              if (signal) signal.removeEventListener('abort', onAbort);
              writeChain.then(resolve).catch(reject);
            });

            res.on('error', (err) => {
              if (signal) signal.removeEventListener('abort', onAbort);
              reject(err);
            });
          }
        );
        req.on('error', reject);
        req.end();
      });
      return;
    } catch (err) {
      if (err.message === 'ABORTED' || signal?.aborted) throw new Error('ABORTED');
      if (retries >= maxRetries) throw err;
      retries++;
      await sleep(Math.min(1000 * Math.pow(2, retries), 20000));
    }
  }
}

/**
 * High-speed download: uses parallel HTTP Range segments for large files (>= 10MB).
 */
async function downloadFile({
  fileId,
  fileName,
  mimeType,
  fileSize,
  destPath,
  segments = 4,
  onProgress,
  signal
}) {
  const exportSpec = GOOGLE_EXPORT_MAP[mimeType];
  if (exportSpec) {
    const finalPath = destPath.endsWith(exportSpec.ext) ? destPath : destPath + exportSpec.ext;
    const urlPath = `/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(exportSpec.mimeType)}`;
    return streamDownloadSingle({
      urlPath,
      destPath: finalPath,
      totalSize: 0,
      onProgress,
      signal
    });
  }

  const size = Number(fileSize) || 0;
  const minSegmentedSize = 10 * 1024 * 1024; // 10MB

  if (size < minSegmentedSize || segments <= 1) {
    const urlPath = `/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    return streamDownloadSingle({
      urlPath,
      destPath,
      totalSize: size,
      onProgress,
      signal
    });
  }

  // Multi-connection segmented Range download
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const fileHandle = await fs.promises.open(destPath, 'w+');
  try {
    await fileHandle.truncate(size);
    const segmentSize = Math.ceil(size / segments);
    let downloadedTotal = 0;

    const tasks = [];
    for (let i = 0; i < segments; i++) {
      const start = i * segmentSize;
      if (start >= size) break;
      const end = Math.min(start + segmentSize - 1, size - 1);
      tasks.push(
        downloadRangeSegment({
          fileId,
          start,
          end,
          fileHandle,
          onDelta: (delta) => {
            downloadedTotal += delta;
            if (onProgress) onProgress(Math.min(downloadedTotal, size), size);
          },
          signal
        })
      );
    }

    await Promise.all(tasks);
    if (onProgress) onProgress(size, size);
    return destPath;
  } catch (err) {
    await fileHandle.close().catch(() => {});
    fs.unlink(destPath, () => {});
    throw err;
  } finally {
    await fileHandle.close().catch(() => {});
  }
}

async function fetchThumbnailDataUrl(fileId, thumbnailLink, size = 0) {
  if (!thumbnailLink) return null;
  let targetUrl = thumbnailLink;
  if (size > 0) {
    if (/=s\d+/.test(targetUrl)) {
      targetUrl = targetUrl.replace(/=s\d+[^&]*/, `=s${size}`);
    } else if (/=[wh]\d+/.test(targetUrl)) {
      targetUrl = targetUrl.replace(/=[wh]\d+[^&]*/, `=s${size}`);
    }
  }
  const token = await getValidAccessToken();

  const fetchUrl = (urlStr, withAuth, redirects = 0) =>
    new Promise((resolve) => {
      if (redirects > 3) return resolve(null);
      let u;
      try {
        u = new URL(urlStr);
      } catch {
        return resolve(null);
      }
      const headers = withAuth ? { Authorization: `Bearer ${token}` } : {};
      const req = https.request(
        {
          hostname: u.hostname,
          path: u.pathname + u.search,
          method: 'GET',
          agent: httpsAgent,
          timeout: 10000,
          headers
        },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            return resolve(fetchUrl(res.headers.location, false, redirects + 1));
          }
          if (res.statusCode !== 200) {
            res.resume();
            return resolve(null);
          }
          const contentType = res.headers['content-type'] || 'image/jpeg';
          if (!contentType.startsWith('image/')) {
            res.resume();
            return resolve(null);
          }
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const buf = Buffer.concat(chunks);
            resolve(`data:${contentType};base64,${buf.toString('base64')}`);
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
      req.on('error', () => resolve(null));
      req.end();
    });

  // Try without auth first (for public/lh3 signed URLs), then with Bearer token
  let dataUrl = await fetchUrl(targetUrl, false);
  if (!dataUrl) {
    dataUrl = await fetchUrl(targetUrl, true);
  }
  return dataUrl;
}

async function getFolderPreviewThumbnail(folderId) {
  const q = `trashed = false and '${folderId}' in parents and (mimeType contains 'image/' or mimeType contains 'video/')`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,thumbnailLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '4',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true'
  });
  const res = await apiRequest(`https://www.googleapis.com/drive/v3/files?${params.toString()}`);
  const firstWithThumb = (res.files || []).find((it) => it.thumbnailLink);
  if (!firstWithThumb) return null;
  return fetchThumbnailDataUrl(firstWithThumb.id, firstWithThumb.thumbnailLink, 400);
}

async function getFileMeta(fileId) {
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,mimeType,size,parents`
  );
}

async function copyDriveFile(fileId, targetParentId = 'root', newName) {
  const body = { parents: [targetParentId] };
  if (newName) body.name = newName;
  return apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/copy?supportsAllDrives=true&fields=id,name,mimeType,size`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }
  );
}

/**
 * Thu thập toàn bộ cây thư mục (cả thư mục rỗng và tệp) để copy có tiến trình chính xác.
 */
async function collectFolderContents(folderId, basePath = '') {
  const files = [];
  const dirs = [];
  let pageToken = '';

  do {
    const res = await listFiles({ folderId, pageToken });
    for (const item of res.files || []) {
      const relPath = basePath ? path.join(basePath, item.name) : item.name;
      if (item.mimeType === FOLDER_MIME) {
        dirs.push(relPath);
        const sub = await collectFolderContents(item.id, relPath);
        dirs.push(...sub.dirs);
        files.push(...sub.files);
      } else {
        files.push({ ...item, relativePath: relPath });
      }
    }
    pageToken = res.nextPageToken || '';
  } while (pageToken);

  return { files, dirs };
}

async function copyDriveFolderRecursive(folderId, targetParentId = 'root', folderName, onProgress) {
  const meta = folderName ? { name: folderName } : await getFileMeta(folderId);
  const createdFolder = await createFolder(meta.name, targetParentId);

  // Liệt kê trước để biết tổng số tệp -> báo tiến trình chính xác
  const { files, dirs } = await collectFolderContents(folderId);
  const folderCache = new Map();

  // Tạo cây thư mục trước (giữ cả thư mục rỗng)
  for (const dirPath of dirs) {
    try {
      await ensureFolderPath(dirPath, createdFolder.id, folderCache);
    } catch {
      // Lỗi tạo thư mục sẽ được báo lại khi copy tệp trong thư mục đó
    }
  }

  const total = files.length;
  let copiedCount = 0;

  for (const item of files) {
    const relDir = path.dirname(item.relativePath);
    try {
      const parentId = relDir && relDir !== '.' ? await ensureFolderPath(relDir, createdFolder.id, folderCache) : createdFolder.id;
      await copyDriveFile(item.id, parentId, item.name);
    } catch (err) {
      if (!onProgress) throw err;
      onProgress({ copied: copiedCount, total, name: item.relativePath, error: err.message });
      continue;
    }
    copiedCount++;
    if (onProgress) onProgress({ copied: copiedCount, total, name: item.relativePath });
  }

  return copiedCount;
}

async function shareAnyoneViewer(fileId) {
  await apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' })
    }
  );
  const meta = await apiRequest(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,mimeType,webViewLink`
  );
  if (meta.webViewLink) return meta.webViewLink;
  return meta.mimeType === FOLDER_MIME
    ? `https://drive.google.com/drive/folders/${meta.id}?usp=sharing`
    : `https://drive.google.com/file/d/${meta.id}/view?usp=sharing`;
}

module.exports = {
  FOLDER_MIME,
  getAbout,
  listFiles,
  createFolder,
  renameFile,
  setFolderColor,
  trashFile,
  restoreFile,
  deletePermanentFile,
  emptyTrash,
  moveFile,
  getFileMeta,
  copyDriveFile,
  copyDriveFolderRecursive,
  shareAnyoneViewer,
  getFolderPreviewThumbnail,
  ensureFolderPath,
  listFolderRecursive,
  uploadFileResumable,
  downloadFile,
  fetchThumbnailDataUrl
};
