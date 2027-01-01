const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const EventEmitter = require('events');
const { PassThrough } = require('stream');

// Thay token OAuth bằng stub để không gọi mạng thật
const oauthPath = require.resolve('../src/main/oauth');
require.cache[oauthPath] = {
  id: oauthPath,
  filename: oauthPath,
  loaded: true,
  exports: { getValidAccessToken: async () => 'test-token' }
};

const FOLDER = 'application/vnd.google-apps.folder';
const F1 = 'folder-1';
const S1 = 'folder-sub';
const E1 = 'folder-empty';

const TREE = {
  [F1]: [
    { id: 'file-a', name: 'a.jpg', mimeType: 'image/jpeg', size: '10' },
    { id: S1, name: 'Sub', mimeType: FOLDER },
    { id: E1, name: 'Empty', mimeType: FOLDER }
  ],
  [S1]: [
    { id: 'file-b', name: 'b.jpg', mimeType: 'image/jpeg', size: '20' },
    { id: 'file-c', name: 'doc', mimeType: 'application/vnd.google-apps.document' }
  ],
  [E1]: []
};

let state;

function resetState({ failOn = [] } = {}) {
  state = { createdFolders: [], copies: [], seq: 0, failOn: new Set(failOn) };
}

function respond(opts) {
  const p = opts.path || '';
  const method = opts.method || 'GET';
  const ok = (obj) => ({ status: 200, body: JSON.stringify(obj) });

  if (method === 'GET' && p.startsWith('/drive/v3/files?')) {
    const q = decodeURIComponent(new URL('https://x' + p).searchParams.get('q') || '');
    // findFolderByName: thư mục đích mới tạo nên chưa tồn tại
    if (/name = '/.test(q)) return ok({ files: [] });
    const m = q.match(/'([^']+)' in parents/);
    return ok({ files: (m && TREE[m[1]]) || [] });
  }

  if (method === 'POST' && p.startsWith('/drive/v3/files?')) {
    const id = 'new-folder-' + ++state.seq;
    state.createdFolders.push({ id, name: 'created' });
    return ok({ id, name: 'created', mimeType: FOLDER });
  }

  const copy = p.match(/^\/drive\/v3\/files\/([^/]+)\/copy/);
  if (method === 'POST' && copy) {
    const fileId = copy[1];
    if (state.failOn.has(fileId)) {
      return { status: 403, body: JSON.stringify({ error: { message: 'The user does not have sufficient permissions' } }) };
    }
    state.copies.push(fileId);
    return ok({ id: 'copy-' + fileId, name: 'copied' });
  }

  return { status: 404, body: JSON.stringify({ error: { message: `unexpected ${method} ${p}` } }) };
}

https.request = function (opts, cb) {
  const req = new EventEmitter();
  let body = '';
  req.write = (chunk) => {
    body += chunk;
  };
  req.end = () => {
    const r = respond(opts);
    const res = new PassThrough();
    res.statusCode = r.status;
    res.headers = {};
    cb(res);
    res.end(r.body);
  };
  return req;
};

const { copyDriveFolderRecursive } = require('../src/main/drive-api');

test('copy thư mục: tiến trình đúng tổng số, giữ thư mục rỗng', async () => {
  resetState();
  const events = [];
  const copied = await copyDriveFolderRecursive(F1, 'root', 'MyFolder', (p) => events.push(p));

  assert.equal(copied, 3);
  assert.deepEqual(state.copies, ['file-a', 'file-b', 'file-c']);
  assert.equal(events.length, 3);
  assert.deepEqual(events.at(-1), { copied: 3, total: 3, name: 'Sub\\doc' });
  assert.ok(events.every((e) => !e.error));
  // MyFolder + Sub + Empty
  assert.equal(state.createdFolders.length, 3);
});

test('copy thư mục: một tệp lỗi không làm hỏng cả thư mục', async () => {
  resetState({ failOn: ['file-b'] });
  const events = [];
  const copied = await copyDriveFolderRecursive(F1, 'root', 'MyFolder', (p) => events.push(p));

  assert.equal(copied, 2);
  assert.deepEqual(state.copies, ['file-a', 'file-c']);

  const errors = events.filter((e) => e.error);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].total, 3);
  assert.match(errors[0].error, /permissions/);
  assert.equal(events.at(-1).copied, 2);
});
