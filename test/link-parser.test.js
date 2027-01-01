const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLinkEntry } = require('../src/main/link-parser');

const ID = '1AbC_dEf-123456789xyz00ABCDEFG12';

const driveCases = [
  ['link chia sẻ', `https://drive.google.com/file/d/${ID}/view?usp=sharing`],
  ['link chia sẻ drive_link', `https://drive.google.com/file/d/${ID}/view?usp=drive_link`],
  ['uc export', `https://drive.google.com/uc?export=download&id=${ID}`],
  ['uc id đứng trước', `https://drive.google.com/uc?id=${ID}&export=download`],
  ['usercontent confirm', `https://drive.usercontent.google.com/download?id=${ID}&export=download&confirm=t`],
  ['open?id=', `https://drive.google.com/open?id=${ID}`],
  ['thumbnail', `https://drive.google.com/thumbnail?id=${ID}&sz=w1000`],
  ['thư mục', `https://drive.google.com/drive/folders/${ID}?usp=sharing`],
  ['thư mục /u/0/', `https://drive.google.com/drive/u/0/folders/${ID}`],
  ['Google Docs', `https://docs.google.com/document/d/${ID}/edit`],
  ['Google Sheets', `https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`],
  ['lh3 ảnh trực tiếp', `https://lh3.googleusercontent.com/d/${ID}=s1000`],
  ['mã tệp dán trần', ID]
];

for (const [label, link] of driveCases) {
  test(`nhận diện Drive: ${label}`, () => {
    const r = parseLinkEntry(link);
    assert.equal(r.kind, 'drive');
    assert.equal(r.id, ID);
  });
}

test('link ngoài Google trả về kiểu url, không bị nhận nhầm thành tệp Drive', () => {
  const r = parseLinkEntry('https://example.com/archive.zip');
  assert.equal(r.kind, 'url');
  assert.equal(r.url, 'https://example.com/archive.zip');
  assert.equal(r.name, 'archive.zip');
});

test('URL có tham số ?id= ở host khác không bị coi là Drive', () => {
  for (const link of [
    'https://www.youtube.com/watch?v=abc&id=zzz123456789xyz',
    'https://example.com/dl?id=qwerty123456789xyz'
  ]) {
    const r = parseLinkEntry(link);
    assert.equal(r.kind, 'url', link);
  }
});

test('Google Docs đã xuất bản: báo lỗi kèm hướng dẫn khi thiếu ?output=', () => {
  const r = parseLinkEntry('https://docs.google.com/document/d/e/2PACX-1vABC/pub');
  assert.equal(r.kind, 'error');
  assert.match(r.message, /output=/);
});

test('Google Docs đã xuất bản + ?output=docx thì tải trực tiếp', () => {
  const r = parseLinkEntry('https://docs.google.com/document/d/e/2PACX-1vABC/pub?output=docx');
  assert.equal(r.kind, 'url');
});

test('link Drive không có mã tệp trả lỗi rõ ràng', () => {
  const r = parseLinkEntry('https://drive.google.com/drive/my-drive');
  assert.equal(r.kind, 'error');
  assert.match(r.message, /mã tệp/);
});

test('giao thức không hỗ trợ bị từ chối', () => {
  for (const link of ['ftp://example.com/x.zip', 'file:///C:/x.zip', 'hello world']) {
    assert.equal(parseLinkEntry(link).kind, 'error', link);
  }
});

test('dòng trống trả về null', () => {
  assert.equal(parseLinkEntry(''), null);
  assert.equal(parseLinkEntry('   '), null);
});
