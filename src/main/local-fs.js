const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const INVALID_NAME_RE = /[\\/:*?"<>|]/;

// Tệp/thư mục hệ thống không hiển thị trong trình duyệt tệp
const SYSTEM_NAMES = new Set([
  '$recycle.bin',
  'system volume information',
  'pagefile.sys',
  'hiberfil.sys',
  'swapfile.sys',
  'dumpstack.log.tmp',
  'desktop.ini',
  'thumbs.db',
  'ntuser.dat',
  'ntuser.ini',
  'recovery',
  'config.msi'
]);

function isSystemName(name) {
  const lower = String(name || '').toLowerCase();
  if (!lower) return true;
  if (lower.startsWith('$')) return true;
  return SYSTEM_NAMES.has(lower);
}

function resolvePath(target) {
  if (typeof target !== 'string' || !target.trim()) {
    throw new Error('Đường dẫn không hợp lệ');
  }
  return path.resolve(target);
}

function validateName(rawName) {
  const name = String(rawName ?? '').trim();
  if (!name) throw new Error('Tên không được để trống');
  if (name === '.' || name === '..') throw new Error('Tên không hợp lệ');
  if (INVALID_NAME_RE.test(name)) throw new Error('Tên không được chứa các ký tự \\ / : * ? " < > |');
  if (process.platform === 'win32' && /[. ]$/.test(name)) throw new Error('Tên không được kết thúc bằng dấu chấm hoặc khoảng trắng');
  return name;
}

function makeEntry(name, fullPath, stat) {
  const isDirectory = stat ? stat.isDirectory() : false;
  return {
    name,
    path: fullPath,
    isDirectory,
    size: isDirectory ? 0 : stat ? stat.size : 0,
    mtimeMs: stat ? Number(stat.mtimeMs) || 0 : 0,
    ext: isDirectory ? '' : path.extname(name).slice(1).toLowerCase()
  };
}

async function listDir(dirPath) {
  const dir = resolvePath(dirPath);
  const dirents = await fsp.readdir(dir, { withFileTypes: true });
  const items = [];

  for (const dirent of dirents) {
    if (isSystemName(dirent.name)) continue;
    const full = path.join(dir, dirent.name);
    let stat = null;
    try {
      stat = await fsp.stat(full);
    } catch {
      // Tệp không truy cập được (bị khoá, quyền hạn) — vẫn hiển thị tên
    }
    items.push(makeEntry(dirent.name, full, stat));
  }

  return items;
}

async function folderSize(dirPath, budget = { left: 20000 }) {
  let total = 0;
  let entries;
  try {
    entries = await fsp.readdir(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (budget.left <= 0) break;
    budget.left--;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += await folderSize(full, budget);
    } else {
      try {
        total += (await fsp.stat(full)).size;
      } catch {
        // bỏ qua tệp không đọc được
      }
    }
  }
  return total;
}

async function statItem(targetPath) {
  const target = resolvePath(targetPath);
  const stat = await fsp.stat(target);
  const isDirectory = stat.isDirectory();
  const size = isDirectory ? await folderSize(target) : stat.size;
  return {
    name: path.basename(target),
    path: target,
    parentPath: path.dirname(target),
    isDirectory,
    size,
    mtimeMs: Number(stat.mtimeMs) || 0,
    birthtimeMs: Number(stat.birthtimeMs) || 0,
    ext: isDirectory ? '' : path.extname(target).slice(1).toLowerCase()
  };
}

async function createFolder(parentPath, name) {
  const parent = resolvePath(parentPath);
  const safeName = validateName(name);
  const dest = path.join(parent, safeName);
  if (fs.existsSync(dest)) throw new Error(`"${safeName}" đã tồn tại trong thư mục này`);
  await fsp.mkdir(dest);
  return dest;
}

async function renameItem(targetPath, newName) {
  const target = resolvePath(targetPath);
  const safeName = validateName(newName);
  const dest = path.join(path.dirname(target), safeName);
  if (dest === target) return dest;
  if (fs.existsSync(dest)) throw new Error(`"${safeName}" đã tồn tại trong thư mục này`);
  await fsp.rename(target, dest);
  return dest;
}

async function uniqueDestPath(destPath) {
  if (!fs.existsSync(destPath)) return destPath;
  const dir = path.dirname(destPath);
  const ext = path.extname(destPath);
  const base = path.basename(destPath, ext);
  for (let i = 1; i < 5000; i++) {
    const candidate = path.join(dir, `${base} (${i})${ext}`);
    if (!fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Không tìm được tên thay thế cho tệp trùng');
}

async function copyItem(src, dest, onBytes) {
  const stat = await fsp.stat(src);
  if (stat.isDirectory()) {
    await fsp.mkdir(dest, { recursive: true });
    const entries = await fsp.readdir(src, { withFileTypes: true });
    for (const entry of entries) {
      await copyItem(path.join(src, entry.name), path.join(dest, entry.name), onBytes);
    }
  } else {
    await fsp.copyFile(src, dest);
    if (onBytes) onBytes(stat.size, path.basename(src));
  }
  try {
    await fsp.utimes(dest, stat.atime, stat.mtime);
  } catch {
    // giữ thời gian sửa đổi là tuỳ chọn
  }
}

async function copyItems(paths, destDir, onProgress) {
  const destRoot = resolvePath(destDir);
  const results = [];
  for (const sourcePath of paths || []) {
    const src = resolvePath(sourcePath);
    if (!fs.existsSync(src)) throw new Error(`Không tìm thấy: ${src}`);
    if (path.dirname(src) === destRoot) {
      // copy vào cùng thư mục -> luôn tạo bản sao có hậu tố
      const withSuffix = path.join(destRoot, `${path.basename(src, path.extname(src))} - Bản sao${path.extname(src)}`);
      const dest = await uniqueDestPath(withSuffix);
      await copyItem(src, dest);
      results.push({ from: src, to: dest });
      continue;
    }
    const dest = await uniqueDestPath(path.join(destRoot, path.basename(src)));
    await copyItem(src, dest, (bytes, name) => onProgress && onProgress({ bytes, name }));
    results.push({ from: src, to: dest });
  }
  return results;
}

async function moveItems(paths, destDir) {
  const destRoot = resolvePath(destDir);
  const results = [];
  for (const sourcePath of paths || []) {
    const src = resolvePath(sourcePath);
    if (!fs.existsSync(src)) throw new Error(`Không tìm thấy: ${src}`);
    if (path.dirname(src) === destRoot) {
      results.push({ from: src, to: src });
      continue;
    }
    const dest = await uniqueDestPath(path.join(destRoot, path.basename(src)));
    try {
      await fsp.rename(src, dest);
    } catch (err) {
      if (err.code !== 'EXDEV') throw err;
      // Khác ổ đĩa: copy rồi xoá bản gốc
      await copyItem(src, dest);
      await fsp.rm(src, { recursive: true, force: true });
    }
    results.push({ from: src, to: dest });
  }
  return results;
}

async function searchItems(rootPath, query, limit = 400) {
  const root = resolvePath(rootPath);
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return [];

  const found = [];
  const stack = [root];
  let visited = 0;

  while (stack.length && found.length < limit && visited < 20000) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (isSystemName(entry.name)) continue;
      visited++;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      if (entry.name.toLowerCase().includes(needle)) {
        let stat = null;
        try {
          stat = await fsp.stat(full);
        } catch {
          // bỏ qua
        }
        found.push(makeEntry(entry.name, full, stat));
        if (found.length >= limit) break;
      }
    }
  }

  return found;
}

function parentPath(targetPath) {
  const target = path.resolve(targetPath);
  const parent = path.dirname(target);
  return parent === target ? target : parent;
}

module.exports = {
  listDir,
  statItem,
  createFolder,
  renameItem,
  copyItems,
  moveItems,
  searchItems,
  parentPath,
  isSystemName,
  validateName
};
