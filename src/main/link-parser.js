const path = require('path');

const DRIVE_ID_RE = /^[A-Za-z0-9_-]{16,}$/;

function isGoogleDriveHost(host) {
  const h = (host || '').toLowerCase();
  return (
    h === 'drive.google.com' ||
    h.endsWith('.drive.google.com') ||
    h === 'docs.google.com' ||
    h.endsWith('.docs.google.com') ||
    h === 'drive.usercontent.google.com' ||
    /(^|\.)googleusercontent\.com$/.test(h)
  );
}

function guessDownloadName(u) {
  let base = '';
  try {
    base = decodeURIComponent(path.basename(u.pathname));
  } catch {
    base = path.basename(u.pathname);
  }
  if (!base || base === '/' || base === '.' || base === '..') base = '';
  if (!base) {
    const q = u.searchParams.get('id') || u.searchParams.get('file') || '';
    if (/^[A-Za-z0-9_-]{8,}$/.test(q)) base = q;
  }
  return base || 'downloaded_file';
}

/**
 * Phân tích một dòng người dùng dán vào ô "Download From Link".
 * Trả về:
 *   { kind: 'drive', id }        - tệp/thư mục Google Drive
 *   { kind: 'url', url, name }   - link tải trực tiếp bất kỳ (http/https)
 *   { kind: 'error', message }   - không xử lý được, kèm lý do hiển thị cho người dùng
 *   null                         - dòng trống
 */
function parseLinkEntry(raw) {
  const line = (raw || '').trim();
  if (!line) return null;

  // Mã tệp Drive dán trần (không kèm URL)
  if (DRIVE_ID_RE.test(line)) {
    return { kind: 'drive', id: line, raw: line };
  }

  if (!/^https?:\/\//i.test(line)) {
    return { kind: 'error', message: 'Không nhận diện được liên kết (cần URL http/https hoặc mã tệp Drive)' };
  }

  let u;
  try {
    u = new URL(line);
  } catch {
    return { kind: 'error', message: 'URL không hợp lệ' };
  }

  // Chỉ coi là tệp Drive khi host thật sự thuộc Google; các host khác giữ nguyên link gốc.
  if (!isGoogleDriveHost(u.hostname)) {
    return { kind: 'url', url: line, name: guessDownloadName(u) };
  }

  // Google Docs đã xuất bản: /d/e/<token>/pub — chỉ tải được bản export qua ?output=
  if (/\/d\/e\/[A-Za-z0-9_-]+/.test(u.pathname)) {
    if (u.searchParams.get('output')) {
      return { kind: 'url', url: line, name: guessDownloadName(u) };
    }
    return {
      kind: 'error',
      message: 'Liên kết Google Docs đã xuất bản — thêm "?output=docx" (hoặc pdf/xlsx/pptx) vào cuối link để tải bản export'
    };
  }

  const pathPatterns = [
    /\/(?:file|document|spreadsheets|presentation|drawings)\/d\/([A-Za-z0-9_-]+)/,
    /\/folders\/([A-Za-z0-9_-]+)/,
    /\/d\/([A-Za-z0-9_-]+)/,
    /\/file\/([A-Za-z0-9_-]{16,})/
  ];
  for (const re of pathPatterns) {
    const m = u.pathname.match(re);
    if (m && m[1]) return { kind: 'drive', id: m[1], raw: line };
  }

  const idParam = u.searchParams.get('id');
  if (idParam && DRIVE_ID_RE.test(idParam)) {
    return { kind: 'drive', id: idParam, raw: line };
  }

  return { kind: 'error', message: 'Không tìm thấy mã tệp trong liên kết Google Drive' };
}

module.exports = { DRIVE_ID_RE, isGoogleDriveHost, guessDownloadName, parseLinkEntry };
