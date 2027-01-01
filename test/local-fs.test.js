const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');

const localFs = require('../src/main/local-fs');

async function makeWorkspace() {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'gsd-localfs-'));
  await fsp.mkdir(path.join(root, 'Photos'));
  await fsp.writeFile(path.join(root, 'Photos', 'a.jpg'), 'x'.repeat(100));
  await fsp.writeFile(path.join(root, 'Photos', 'b.jpg'), 'y'.repeat(50));
  await fsp.mkdir(path.join(root, 'Photos', 'nested'));
  await fsp.writeFile(path.join(root, 'Photos', 'nested', 'c.txt'), 'hello');
  await fsp.writeFile(path.join(root, 'notes.md'), '# ghi chú');
  await fsp.writeFile(path.join(root, 'desktop.ini'), 'system');
  return root;
}

test('listDir: đọc thư mục, bỏ qua tệp hệ thống', async (t) => {
  const root = await makeWorkspace();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));

  const items = await localFs.listDir(root);
  const names = items.map((i) => i.name).sort();
  assert.deepEqual(names, ['Photos', 'notes.md']);

  const photos = items.find((i) => i.name === 'Photos');
  assert.equal(photos.isDirectory, true);
  assert.equal(photos.size, 0);

  const notes = items.find((i) => i.name === 'notes.md');
  assert.equal(notes.isDirectory, false);
  assert.equal(notes.ext, 'md');
  assert.equal(notes.size, Buffer.byteLength('# ghi chú'));
});

test('createFolder: tạo mới và báo lỗi khi trùng tên', async (t) => {
  const root = await makeWorkspace();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));

  const created = await localFs.createFolder(root, 'NewFolder');
  assert.equal(fs.existsSync(created), true);
  await assert.rejects(() => localFs.createFolder(root, 'NewFolder'), /đã tồn tại/);
  await assert.rejects(() => localFs.createFolder(root, 'bad/name'), /ký tự/);
  await assert.rejects(() => localFs.createFolder(root, '   '), /không được để trống/);
});

test('renameItem: đổi tên, chặn tên không hợp lệ và tên đã tồn tại', async (t) => {
  const root = await makeWorkspace();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));

  const renamed = await localFs.renameItem(path.join(root, 'notes.md'), 'ghi-chu.md');
  assert.equal(path.basename(renamed), 'ghi-chu.md');
  assert.equal(fs.existsSync(path.join(root, 'notes.md')), false);

  await assert.rejects(() => localFs.renameItem(renamed, 'Photos'), /đã tồn tại/);
  await assert.rejects(() => localFs.renameItem(renamed, 'a:b'), /ký tự/);
});

test('copyItems: copy đệ quy và đặt hậu tố khi copy vào cùng thư mục', async (t) => {
  const root = await makeWorkspace();
  const dest = await fsp.mkdtemp(path.join(os.tmpdir(), 'gsd-dest-'));
  t.after(() => fsp.rm(root, { recursive: true, force: true }));
  t.after(() => fsp.rm(dest, { recursive: true, force: true }));

  const progress = [];
  const results = await localFs.copyItems([path.join(root, 'Photos')], dest, (p) => progress.push(p));
  assert.equal(results.length, 1);
  assert.equal(fs.existsSync(path.join(dest, 'Photos', 'nested', 'c.txt')), true);
  assert.equal(progress.length, 3, 'mỗi tệp (kể cả trong thư mục con) phát một sự kiện tiến trình');
  assert.deepEqual(progress.map((p) => p.name).sort(), ['a.jpg', 'b.jpg', 'c.txt']);

  const sameDir = await localFs.copyItems([path.join(root, 'notes.md')], root);
  assert.equal(fs.existsSync(sameDir[0].to), true);
  assert.match(path.basename(sameDir[0].to), /Bản sao/);
});

test('moveItems: di chuyển sang thư mục khác', async (t) => {
  const root = await makeWorkspace();
  const dest = await fsp.mkdtemp(path.join(os.tmpdir(), 'gsd-move-'));
  t.after(() => fsp.rm(root, { recursive: true, force: true }));
  t.after(() => fsp.rm(dest, { recursive: true, force: true }));

  const results = await localFs.moveItems([path.join(root, 'Photos')], dest);
  assert.equal(results.length, 1);
  assert.equal(fs.existsSync(path.join(root, 'Photos')), false);
  assert.equal(fs.existsSync(path.join(dest, 'Photos', 'nested', 'c.txt')), true);
});

test('searchItems: tìm đệ quy theo tên', async (t) => {
  const root = await makeWorkspace();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));

  const found = await localFs.searchItems(root, 'c.txt');
  assert.equal(found.length, 1);
  assert.equal(found[0].name, 'c.txt');

  const jpgs = await localFs.searchItems(root, '.jpg');
  assert.deepEqual(jpgs.map((f) => f.name).sort(), ['a.jpg', 'b.jpg']);

  assert.deepEqual(await localFs.searchItems(root, '   '), []);
});

test('statItem: tính dung lượng thư mục', async (t) => {
  const root = await makeWorkspace();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));

  const info = await localFs.statItem(path.join(root, 'Photos'));
  assert.equal(info.isDirectory, true);
  assert.equal(info.size, 100 + 50 + 5);
  assert.equal(localFs.parentPath(path.join(root, 'Photos')), root);
});
