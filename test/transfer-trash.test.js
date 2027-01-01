const test = require('node:test');
const assert = require('node:assert/strict');

// Stub Drive API + settings để chạy TransferManager ngoài Electron
const drivePath = require.resolve('../src/main/drive-api');
const settingsPath = require.resolve('../src/main/settings');

const trashed = [];
const notices = [];

require.cache[drivePath] = {
  id: drivePath,
  filename: drivePath,
  loaded: true,
  exports: {
    FOLDER_MIME: 'application/vnd.google-apps.folder',
    ensureFolderPath: async () => 'dest-folder',
    listFolderRecursive: async () => [],
    uploadFileResumable: async () => ({}),
    downloadFile: async () => {},
    trashFile: async (id) => {
      trashed.push(id);
    }
  }
};

require.cache[settingsPath] = {
  id: settingsPath,
  filename: settingsPath,
  loaded: true,
  exports: { loadSettings: () => ({ concurrency: 1, downloadSegments: 1, uploadChunkSizeMB: 64 }) }
};

const { TransferManager } = require('../src/main/transfer-manager');

function makeManager(t) {
  const tm = new TransferManager();
  tm.on('notice', (n) => notices.push(n));
  t.after(() => tm.destroy());
  return tm;
}

const tick = () => new Promise((r) => setTimeout(r, 80));

test('dán "cut" từ Drive: tải xong thì chuyển mục gốc vào Thùng rác', async (t) => {
  trashed.length = 0;
  const tm = makeManager(t);

  await tm.enqueueDriveItems(
    [{ id: 'drive-file-1', name: 'a.txt', mimeType: 'text/plain', size: '10' }],
    require('os').tmpdir(),
    { trashSource: true }
  );

  await tick();
  assert.deepEqual(trashed, ['drive-file-1']);
});

test('không xoá mục Drive khi chưa tải xong toàn bộ thư mục', async (t) => {
  trashed.length = 0;
  const tm = makeManager(t);

  tm.pendingTrash.set('folder-1', { left: 2, failed: 0 });

  tm._settleDriveTrash({ trashDriveSourceId: 'folder-1', status: 'completed' });
  assert.deepEqual(trashed, [], 'còn 1 tệp chưa xong thì chưa được xoá');
  assert.equal(tm.pendingTrash.get('folder-1').left, 1);

  tm._settleDriveTrash({ trashDriveSourceId: 'folder-1', status: 'completed' });
  await tick();
  assert.deepEqual(trashed, ['folder-1']);
  assert.equal(tm.pendingTrash.has('folder-1'), false);
});

test('có tệp tải lỗi thì giữ nguyên mục trên Drive', async (t) => {
  trashed.length = 0;
  notices.length = 0;
  const tm = makeManager(t);

  tm.pendingTrash.set('folder-2', { left: 2, failed: 0 });
  tm._settleDriveTrash({ trashDriveSourceId: 'folder-2', status: 'completed' });
  tm._settleDriveTrash({ trashDriveSourceId: 'folder-2', status: 'error' });

  await tick();
  assert.deepEqual(trashed, []);
  assert.ok(notices.some((n) => /giữ nguyên|Giữ nguyên/i.test(n.message)));
});

test('không bật trashSource thì không xoá gì', async (t) => {
  trashed.length = 0;
  const tm = makeManager(t);

  await tm.enqueueDriveItems(
    [{ id: 'drive-file-2', name: 'b.txt', mimeType: 'text/plain', size: '20' }],
    require('os').tmpdir()
  );

  await tick();
  assert.deepEqual(trashed, []);
  assert.equal(tm.pendingTrash.size, 0);
});
