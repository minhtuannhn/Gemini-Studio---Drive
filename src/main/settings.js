const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULT_SETTINGS = {
  clientId: '',
  clientSecret: '',
  concurrency: 8,
  downloadSegments: 4,
  uploadChunkSizeMB: 64,
  downloadDir: '',
  backgroundImagePath: '',
  glassBlurEnabled: false
};

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function getTokensPath() {
  return path.join(app.getPath('userData'), 'tokens.json');
}

function loadSettings() {
  const defaults = {
    ...DEFAULT_SETTINGS,
    downloadDir: app.getPath('downloads')
  };
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      clientId: parsed.clientId || defaults.clientId,
      clientSecret: parsed.clientSecret || defaults.clientSecret,
      concurrency: clampInt(parsed.concurrency ?? defaults.concurrency, 1, 32),
      downloadSegments: clampInt(parsed.downloadSegments ?? defaults.downloadSegments, 1, 16),
      uploadChunkSizeMB: [0, 8, 16, 32, 64, 128, 256].includes(Number(parsed.uploadChunkSizeMB))
        ? Number(parsed.uploadChunkSizeMB)
        : defaults.uploadChunkSizeMB,
      downloadDir: parsed.downloadDir || defaults.downloadDir,
      backgroundImagePath: typeof parsed.backgroundImagePath === 'string' ? parsed.backgroundImagePath : '',
      glassBlurEnabled: parsed.glassBlurEnabled === true
    };
  } catch {
    return defaults;
  }
}

function saveSettings(partial) {
  const current = loadSettings();
  const next = {
    ...current,
    ...partial
  };
  next.concurrency = clampInt(next.concurrency, 1, 32);
  next.downloadSegments = clampInt(next.downloadSegments, 1, 16);
  if (![0, 8, 16, 32, 64, 128, 256].includes(Number(next.uploadChunkSizeMB))) {
    next.uploadChunkSizeMB = 64;
  } else {
    next.uploadChunkSizeMB = Number(next.uploadChunkSizeMB);
  }
  fs.mkdirSync(path.dirname(getSettingsPath()), { recursive: true });
  fs.writeFileSync(getSettingsPath(), JSON.stringify(next, null, 2), 'utf8');
  return next;
}

function loadTokens() {
  try {
    const raw = fs.readFileSync(getTokensPath(), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveTokens(tokens) {
  fs.mkdirSync(path.dirname(getTokensPath()), { recursive: true });
  fs.writeFileSync(getTokensPath(), JSON.stringify(tokens, null, 2), 'utf8');
}

function clearTokens() {
  try {
    fs.unlinkSync(getTokensPath());
  } catch {
    // ignore if missing
  }
}

function clampInt(val, min, max) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

module.exports = {
  loadSettings,
  saveSettings,
  loadTokens,
  saveTokens,
  clearTokens
};
