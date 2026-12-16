// 끼리 (Kkiri) 서버 — 의존성 없음 (Node 18+)
// - 구글 로그인 (Google Identity Services ID 토큰 검증 + 세션 쿠키)
// - 로그인한 사용자는 운영자가 넣어 둔 API 키로 AI 사용 (1인당 하루 한도)
// - 계정별 대화/설정 저장 (data/ 폴더)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// .env 파일이 있으면 읽어서 환경변수로 사용 (KEY=VALUE 한 줄씩)
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch {}

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PUB = path.join(__dirname, 'public');
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const JWKS_URL = process.env.GOOGLE_JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs';
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT) || 100; // 1인당 하루 AI 응답 수
const ALLOWED = (process.env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const SESSION_DAYS = 30;
const KEYS = {
  anthropic: process.env.ANTHROPIC_API_KEY,
  openai: process.env.OPENAI_API_KEY,
  google: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
};
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

/* ---------- 저장소 (JSON 파일) ---------- */
fs.mkdirSync(path.join(DATA, 'states'), { recursive: true });
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(v)); fs.renameSync(t, f); };
const SESS_FILE = path.join(DATA, 'sessions.json');
const ACCT_FILE = path.join(DATA, 'accounts.json');
const sessions = readJSON(SESS_FILE, {});   // token -> { sub, exp }
const accounts = readJSON(ACCT_FILE, {});   // sub -> { email, name, picture, usage: { day, count } }
const saveSessions = () => writeJSON(SESS_FILE, sessions);
const saveAccounts = () => writeJSON(ACCT_FILE, accounts);
const stateFile = sub => path.join(DATA, 'states', String(sub).replace(/[^\w-]/g, '_') + '.json');

const today = () => new Date().toISOString().slice(0, 10);
function usageOf(sub) {
  const a = accounts[sub]; if (!a) return null;
  if (!a.usage || a.usage.day !== today()) a.usage = { day: today(), count: 0 };
  return { used: a.usage.count, limit: DAILY_LIMIT };
}
const publicUser = sub => { const a = accounts[sub]; return a && { name: a.name, email: a.email, picture: a.picture }; };

/* ---------- HTTP 도우미 ---------- */
const json = (res, code, obj, headers = {}) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
};
async function readBody(req, limit = 3_000_000) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error('요청이 너무 큽니다'), { code: 413 }); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw Object.assign(new Error('JSON 형식이 아닙니다'), { code: 400 }); }
}
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(x => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
const isHttps = req => process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https';
const sessionCookie = (req, token, maxAge) =>
  `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;

function currentUser(req) {
  const t = cookies(req).sid; const s = t && sessions[t];
  if (!s) return null;
  if (s.exp < Date.now()) { delete sessions[t]; saveSessions(); return null; }
  return accounts[s.sub] ? s.sub : null;
}

/* ---------- 구글 ID 토큰 검증 ---------- */
let jwks = { keys: [], at: 0 };
async function googleKey(kid) {
  if (!jwks.keys.find(k => k.kid === kid) || Date.now() - jwks.at > 3600_000) {
    const r = await fetch(JWKS_URL, { signal: AbortSignal.timeout(10_000) });
    jwks = { keys: (await r.json()).keys || [], at: Date.now() };
  }
  const jwk = jwks.keys.find(k => k.kid === kid);
  if (!jwk) throw new Error('알 수 없는 서명 키');
  return crypto.createPublicKey({ key: jwk, format: 'jwk' });
}
async function verifyGoogleToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('잘못된 토큰');
  const [h, p, s] = parts;
  const header = JSON.parse(Buffer.from(h, 'base64url'));
  const payload = JSON.parse(Buffer.from(p, 'base64url'));
  if (header.alg !== 'RS256') throw new Error('지원하지 않는 서명 방식');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), await googleKey(header.kid), Buffer.from(s, 'base64url'));
  if (!ok) throw new Error('서명이 올바르지 않습니다');
  if (payload.aud !== GOOGLE_CLIENT_ID) throw new Error('다른 앱용 토큰입니다');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) throw new Error('발급자가 구글이 아닙니다');
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw new Error('토큰이 만료됐습니다');
  if (payload.email_verified === false) throw new Error('이메일 인증이 안 된 계정입니다');
  return payload;
}

/* ---------- AI 호출 (운영자 키) ---------- */
function providerOf(model) {
  const m = String(model || '').toLowerCase();
  if (m.startsWith('claude')) return 'anthropic';
  if (m.startsWith('gemini')) return 'google';
  if (/^(gpt|o\d|chatgpt)/.test(m)) return 'openai';
  return null;
}
async function post(url, headers, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
  const raw = await r.text(); let d = null; try { d = JSON.parse(raw); } catch {}
  if (!r.ok) { const m = d?.error?.message || d?.error || raw.slice(0, 300) || r.statusText; throw new Error(`${r.status} ${typeof m === 'string' ? m : JSON.stringify(m)}`); }
  return d;
}
const MAXTOK = 8000;

// Claude 요청 만들기: 최신 모델은 생각(thinking)이 항상 켜져 있고 그 토큰도 max_tokens 에 포함되므로 여유 있게 잡고,
// 채팅용이라 effort 는 low. 안전 정책으로 거절되면 자동으로 다른 모델이 대신 답하도록 fallbacks 사용.
function claudeRequest(model, system, messages) {
  const m = String(model || '');
  const body = { model: m, max_tokens: 8000, system, messages };
  const headers = {};
  if (/^claude-(fable|mythos|opus|sonnet|haiku)-5/.test(m)) body.output_config = { effort: 'low' };
  if (/^claude-(fable-5-[12]|opus-5|sonnet-5-5)/.test(m)) { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }
  return { headers, body };
}
function claudeText(d) {
  const text = (d.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  if (d.stop_reason === 'refusal') throw new Error('AI가 이 요청에는 답하지 않기로 했어요 (안전 정책).');
  if (!text && d.stop_reason === 'max_tokens') throw new Error('답을 생각하다 길이 제한에 걸렸어요. 다시 시도해 주세요.');
  return text;
}
const callers = {
  async anthropic(model, system, messages) {
    const { headers, body } = claudeRequest(model, system, messages);
    return claudeText(await post('https://api.anthropic.com/v1/messages', { 'x-api-key': KEYS.anthropic, 'anthropic-version': '2023-06-01', ...headers }, body));
  },
  async openai(model, system, messages) {
    const d = await post('https://api.openai.com/v1/chat/completions', { authorization: `Bearer ${KEYS.openai}` },
      { model, max_completion_tokens: MAXTOK, messages: [{ role: 'system', content: system }, ...messages] });
    return d.choices?.[0]?.message?.content || '';
  },
  async google(model, system, messages) {
    const d = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': KEYS.google },
      { systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: MAXTOK } });
    return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  },
};

/* ---------- 라우트 ---------- */
const routes = {
  'GET /api/me': (req, res) => {
    const sub = currentUser(req);
    json(res, 200, {
      googleClientId: GOOGLE_CLIENT_ID,
      providers: Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, !!v])),
      user: sub ? publicUser(sub) : null,
      usage: sub ? usageOf(sub) : null,
    });
  },

  'POST /api/login': async (req, res) => {
    if (!GOOGLE_CLIENT_ID) return json(res, 400, { error: '서버에 GOOGLE_CLIENT_ID 가 설정되지 않았습니다' });
    const { credential } = await readBody(req, 20_000);
    let p;
    try { p = await verifyGoogleToken(credential); } catch (e) { return json(res, 401, { error: e.message }); }
    if (ALLOWED.length && !ALLOWED.includes(String(p.email).toLowerCase())) return json(res, 403, { error: '초대된 계정만 사용할 수 있어요' });
    accounts[p.sub] = { ...accounts[p.sub], email: p.email, name: p.name || p.email, picture: p.picture || '' };
    usageOf(p.sub); saveAccounts();
    const token = crypto.randomBytes(32).toString('base64url');
    sessions[token] = { sub: p.sub, exp: Date.now() + SESSION_DAYS * 86400_000 };
    for (const [t, s] of Object.entries(sessions)) if (s.exp < Date.now()) delete sessions[t];
    saveSessions();
    json(res, 200, { user: publicUser(p.sub), usage: usageOf(p.sub) }, { 'set-cookie': sessionCookie(req, token, SESSION_DAYS * 86400) });
  },

  'POST /api/logout': (req, res) => {
    const t = cookies(req).sid; if (t && sessions[t]) { delete sessions[t]; saveSessions(); }
    json(res, 200, { ok: true }, { 'set-cookie': sessionCookie(req, '', 0) });
  },

  'GET /api/state': (req, res) => {
    const sub = currentUser(req); if (!sub) return json(res, 401, { error: '로그인이 필요해요' });
    json(res, 200, { state: readJSON(stateFile(sub), null) });
  },

  'PUT /api/state': async (req, res) => {
    const sub = currentUser(req); if (!sub) return json(res, 401, { error: '로그인이 필요해요' });
    const { state } = await readBody(req);
    if (!state || typeof state !== 'object') return json(res, 400, { error: 'state 가 없습니다' });
    delete state.keys; // 개인 키는 서버에 저장하지 않음
    for (const p of state.participants || []) delete p.apiKey; // 개인 키는 서버에 저장하지 않음
    writeJSON(stateFile(sub), state);
    json(res, 200, { ok: true });
  },

  'POST /api/chat': async (req, res) => {
    const sub = currentUser(req); if (!sub) return json(res, 401, { error: '로그인이 필요해요' });
    const { model, system = '', messages } = await readBody(req);
    const prov = providerOf(model);
    if (!prov || !KEYS[prov]) return json(res, 400, { error: `"${model}" 모델은 서버에서 제공하지 않아요. 설정에서 직접 API 키를 넣어 주세요.` });
    if (!Array.isArray(messages) || !messages.length || messages.some(m => !['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string'))
      return json(res, 400, { error: 'messages 형식이 올바르지 않습니다' });
    if (typeof system !== 'string' || system.length > 20_000 || JSON.stringify(messages).length > 400_000)
      return json(res, 413, { error: '대화가 너무 깁니다' });
    const u = usageOf(sub);
    if (u.used >= u.limit) return json(res, 429, { error: `오늘 사용 한도(${u.limit}회)를 다 썼어요. 내일 다시 이용하거나 설정에서 직접 API 키를 넣어 주세요.`, usage: u });
    try {
      const text = (await callers[prov](model, system, messages) || '').trim();
      accounts[sub].usage.count++; saveAccounts();
      json(res, 200, { text, usage: usageOf(sub) });
    } catch (e) {
      json(res, 502, { error: e.name === 'TimeoutError' ? '응답 시간 초과' : e.message, usage: usageOf(sub) });
    }
  },
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const route = routes[`${req.method} ${url.pathname}`];
  if (route) {
    try { return await route(req, res); }
    catch (e) { return json(res, e.code || 500, { error: e.message }); }
  }
  if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }

  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const file = path.join(PUB, rel);
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, HOST, () => {
  console.log(`끼리 → http://${['0.0.0.0', '127.0.0.1'].includes(HOST) ? 'localhost' : HOST}:${PORT}`);
  console.log(`구글 로그인: ${GOOGLE_CLIENT_ID ? '켜짐' : '꺼짐 (GOOGLE_CLIENT_ID 없음)'} · 서버 키: ${Object.entries(KEYS).filter(([, v]) => v).map(([k]) => k).join(', ') || '없음'} · 하루 한도 ${DAILY_LIMIT}회`);
});
