const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { URL, URLSearchParams } = require('url');
const { shell } = require('electron');
const { loadSettings, loadTokens, saveTokens, clearTokens } = require('./settings');

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile'
].join(' ');

let refreshPromise = null;

function base64UrlEncode(buffer) {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function postForm(urlString, paramsObj) {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams(paramsObj).toString();
    const u = new URL(urlString);
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'POST',
        family: 4,
        timeout: 15000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body)
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(json);
            } else {
              reject(new Error(json.error_description || json.error || `HTTP ${res.statusCode}`));
            }
          } catch (e) {
            reject(new Error(`Invalid token response (${res.statusCode}): ${data.slice(0, 200)}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Kết nối tới Google OAuth bị timeout (15s). Kiểm tra mạng hoặc Proxy/VPN.'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function getJson(urlString, accessToken) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlString);
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'GET',
        family: 4,
        timeout: 15000,
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(json);
            } else {
              reject(new Error(json.error?.message || `HTTP ${res.statusCode}`));
            }
          } catch {
            reject(new Error(`Invalid JSON response (${res.statusCode})`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Lấy thông tin tài khoản Google bị timeout (15s).'));
    });
    req.on('error', reject);
    req.end();
  });
}

async function loginWithGoogle() {
  const settings = loadSettings();
  if (!settings.clientId || !settings.clientSecret) {
    throw new Error('Vui lòng nhập Google OAuth Client ID và Client Secret trong Cài đặt trước khi đăng nhập.');
  }

  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(
    crypto.createHash('sha256').update(codeVerifier).digest()
  );
  const state = base64UrlEncode(crypto.randomBytes(16));

  return new Promise((resolve, reject) => {
    let serverClosed = false;
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, 'http://127.0.0.1');
        if (reqUrl.pathname !== '/oauth2callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        const err = reqUrl.searchParams.get('error');
        const code = reqUrl.searchParams.get('code');
        const returnedState = reqUrl.searchParams.get('state');

        if (err) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<h2>Đăng nhập thất bại: ${err}</h2><p>Bạn có thể đóng tab này.</p>`);
          cleanup();
          reject(new Error(`OAuth error: ${err}`));
          return;
        }

        if (!code || returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h2>Yêu cầu không hợp lệ</h2>');
          cleanup();
          reject(new Error('Invalid OAuth state or missing code'));
          return;
        }

        const port = server.address().port;
        const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;

        const tokenRes = await postForm(GOOGLE_TOKEN_URL, {
          code,
          client_id: settings.clientId.trim(),
          client_secret: settings.clientSecret.trim(),
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: codeVerifier
        });

        const tokens = {
          access_token: tokenRes.access_token,
          refresh_token: tokenRes.refresh_token,
          expiry_date: Date.now() + (tokenRes.expires_in || 3600) * 1000,
          token_type: tokenRes.token_type || 'Bearer'
        };
        saveTokens(tokens);

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`
          <html>
            <body style="font-family: system-ui, sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; height:100vh; margin:0;">
              <div style="text-align:center; padding:32px; background:#1e293b; border-radius:16px; border:1px solid #334155;">
                <h2 style="color:#38bdf8; margin-top:0;">Đăng nhập Google Drive thành công!</h2>
                <p style="color:#cbd5e1;">Bạn có thể đóng tab trình duyệt này và quay lại ứng dụng Gemini Studio - Drive.</p>
              </div>
            </body>
          </html>
        `);

        cleanup();
        const user = await getUserInfo(tokens.access_token);
        resolve({ tokens, user });
      } catch (e) {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<h2>Lỗi đăng nhập: ${e.message}</h2><p>Vui lòng đóng tab và thử lại trong Gemini Studio - Drive.</p>`);
        }
        cleanup();
        reject(e);
      }
    });

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Hết thời gian chờ đăng nhập (5 phút).'));
    }, 5 * 60 * 1000);

    function cleanup() {
      clearTimeout(timeout);
      if (!serverClosed) {
        serverClosed = true;
        server.close();
        server.closeAllConnections?.();
      }
    }

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
      const authParams = new URLSearchParams({
        client_id: settings.clientId.trim(),
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state
      });
      shell.openExternal(`${GOOGLE_AUTH_URL}?${authParams.toString()}`);
    });

    server.on('error', (err) => {
      cleanup();
      reject(err);
    });
  });
}

async function getValidAccessToken() {
  const tokens = loadTokens();
  if (!tokens || !tokens.access_token) {
    throw new Error('Chưa đăng nhập Google Drive.');
  }

  if (tokens.expiry_date && Date.now() < tokens.expiry_date - 60000) {
    return tokens.access_token;
  }

  if (!tokens.refresh_token) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const settings = loadSettings();
        const refreshed = await postForm(GOOGLE_TOKEN_URL, {
          client_id: settings.clientId.trim(),
          client_secret: settings.clientSecret.trim(),
          refresh_token: tokens.refresh_token,
          grant_type: 'refresh_token'
        });
        const nextTokens = {
          ...tokens,
          access_token: refreshed.access_token,
          expiry_date: Date.now() + (refreshed.expires_in || 3600) * 1000
        };
        saveTokens(nextTokens);
        return nextTokens.access_token;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

async function getUserInfo(explicitToken) {
  const token = explicitToken || (await getValidAccessToken());
  return getJson(GOOGLE_USERINFO_URL, token);
}

function logout() {
  clearTokens();
}

function isLoggedIn() {
  const tokens = loadTokens();
  return Boolean(tokens && (tokens.access_token || tokens.refresh_token));
}

module.exports = {
  loginWithGoogle,
  getValidAccessToken,
  getUserInfo,
  logout,
  isLoggedIn
};
