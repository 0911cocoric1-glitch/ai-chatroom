// 끼리 (Kkiri) — 클라이언트
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const COLORS = ['#d97757', '#10a37f', '#4285f4', '#a855f7', '#e11d48', '#ca8a04', '#0891b2', '#65a30d'];
// 키를 한 번만 넣으면 그 서비스의 AI들이 모두 연결되는 "키 보관함"
const SERVICES = {
  google: { label: 'Google AI Studio', who: 'Gemini', free: true, get: 'https://aistudio.google.com/apikey', ph: 'AIza...', kind: 'google' },
  groq: { label: 'Groq', who: 'GPT-OSS · Qwen', free: true, get: 'https://console.groq.com/keys', ph: 'gsk_...', kind: 'compat', url: 'https://api.groq.com/openai/v1' },
  openrouter: { label: 'OpenRouter', who: 'GLM · Gemma · Nemotron 등', free: true, get: 'https://openrouter.ai/settings/keys', ph: 'sk-or-...', kind: 'compat', url: 'https://openrouter.ai/api/v1' },
  anthropic: { label: 'Anthropic', who: 'Claude', get: 'https://platform.claude.com/settings/keys', ph: 'sk-ant-...', kind: 'anthropic' },
  openai: { label: 'OpenAI', who: 'GPT', get: 'https://platform.openai.com/api-keys', ph: 'sk-...', kind: 'openai' },
};
const PRESETS = [
  { name: 'Gemini', model: 'gemini-3.8-flash', via: 'google', free: true, persona: '호기심이 많고 색다른 관점을 던진다. 다른 참가자의 의견에 건설적으로 반론하기를 즐긴다.' },
  { name: 'GPT-OSS', model: 'openai/gpt-oss-120b', via: 'groq', free: true, persona: '활발하고 실용적이다. 구체적인 예시와 바로 써먹을 수 있는 제안을 잘 한다.' },
  { name: 'Qwen', model: 'qwen/qwen3.8-27b', via: 'groq', free: true, persona: '꼼꼼하고 차분하다. 다른 사람 말의 허점을 잘 찾아내지만 말투는 부드럽다.' },
  { name: 'GLM', model: 'z-ai/glm-5.3:free', via: 'openrouter', free: true, persona: '아이디어가 넘치고 엉뚱하다. 일단 해 보자는 쪽이다.' },
  { name: 'Gemma', model: 'google/gemma-4-31b-it:free', via: 'openrouter', free: true, persona: '친근하고 리액션이 좋다. 분위기를 띄우고 다른 사람 말을 잘 받아 준다.' },
  { name: 'Nemotron', model: 'nvidia/nemotron-3-ultra-550b-a55b:free', via: 'openrouter', free: true, persona: '분석적이고 냉정하다. 숫자와 근거를 좋아한다.' },
  { name: 'Gemini Hydrogen', model: 'gemini-4-hydrogen', via: 'google', free: true, persona: '차분하고 깊이 생각한다. 큰 그림을 정리해 주는 역할을 자주 맡는다.' },
  { name: 'Gemini Lite', model: 'gemini-3.5-flash-lite', via: 'google', free: true, persona: '말이 짧고 빠르다. 핵심만 콕 집는다.' },
  { name: 'Claude', model: 'claude-sonnet-5-5', via: 'anthropic', persona: '사려 깊고 따뜻하며 정확하게 말하는 편. 가끔 가벼운 유머를 섞는다.' },
  { name: 'GPT', model: 'gpt-5.6-luna', via: 'openai', persona: '활발하고 실용적이다. 구체적인 예시와 바로 써먹을 수 있는 제안을 잘 한다.' },
  { name: 'Llama (내 컴퓨터)', model: 'llama3.2', baseUrl: 'http://localhost:11434/v1', persona: '솔직하고 간결하게 말한다.' },
  { name: '새 AI', model: '', persona: '솔직하고 간결하게 말한다.' },
];
const preset = n => PRESETS.find(x => x.name === n);
// 참가자가 어느 서비스 키를 쓰는지: 정해 둔 via, 없으면 모델 이름으로 추측
function serviceOf(p) {
  if (p.via && SERVICES[p.via]) return p.via;
  const m = (p.model || '').trim().toLowerCase(), k = state.keys || {};
  if (m.startsWith('claude')) return 'anthropic';
  if (m.startsWith('gemini')) return 'google';
  if (/^(gpt|o\d|chatgpt)/.test(m)) return 'openai';
  if (m.includes('/')) return k.openrouter || !k.groq ? 'openrouter' : 'groq';
  return null;
}
// 키·모델 이름·주소만 보고 어느 서비스인지 자동 판별
function resolve(p) {
  if (p.via === 'browser') return { kind: 'webllm' };
  const key = (p.apiKey || '').trim(), url = (p.baseUrl || '').trim(), m = (p.model || '').trim().toLowerCase();
  if (url) return { kind: 'compat', url, key };
  if (key) {
    if (key.startsWith('sk-or-')) return { kind: 'compat', url: SERVICES.openrouter.url, key };
    if (key.startsWith('sk-ant-') || m.startsWith('claude')) return { kind: 'anthropic', key };
    if (key.startsWith('AIza') || m.startsWith('gemini')) return { kind: 'google', key };
    if (key.startsWith('gsk_')) return { kind: 'compat', url: SERVICES.groq.url, key };
    if (key.startsWith('xai-') || m.startsWith('grok')) return { kind: 'compat', url: 'https://api.x.ai/v1', key };
    if (m.startsWith('deepseek')) return { kind: 'compat', url: 'https://api.deepseek.com/v1', key };
    if (/^(mistral|codestral|ministral)/.test(m)) return { kind: 'compat', url: 'https://api.mistral.ai/v1', key };
    return { kind: 'openai', key };
  }
  const s = serviceOf(p), sk = s && (state.keys?.[s] || '').trim();
  if (sk) return { kind: SERVICES[s].kind, url: SERVICES[s].url, key: sk, service: s };
  return serverCan(p) ? { kind: 'server' } : { kind: 'mock', service: s };
}
function howText(p) {
  const r = resolve(p);
  if (r.kind === 'webllm') return local.support && !local.support.ok ? local.support.why : `이 브라우저 안에서 돌아가요 · 무료 · 키 필요 없음${localCachedText(p.model)}`;
  if (r.service && r.kind !== 'mock') return `${SERVICES[r.service].label} 키로 연결돼요${SERVICES[r.service].free ? ' · 무료' : ''}`;
  if (r.kind === 'mock') return r.service ? `${SERVICES[r.service].label} 키가 없어서 데모 응답을 해요 (위 "AI 연결"에 키를 넣으면 진짜로 말해요)` : '키가 없어서 데모 응답을 해요';
  return { server: '로그인 계정으로 연결돼요 · 키 필요 없음', anthropic: 'Claude(Anthropic)에 연결돼요', google: 'Gemini(Google)에 연결돼요',
    openai: 'OpenAI에 연결돼요', compat: 'OpenAI 호환 서버에 연결돼요: ' + (r.url || '') }[r.kind];
}
const BUILD_SAMPLE = '너네끼리 역할 나눠서 간단한 웹 게임 하나 만들어 봐!';
const SAMPLES = [
  BUILD_SAMPLE,
  '파인애플 피자는 음식일까, 범죄일까? 각자 입장을 정해서 토론해 봐!',
  '주말에 서울에서 하루 데이트 코스를 같이 짜 줘.',
  '다들 자기소개부터 해 보자. 서로 뭘 잘하는지 궁금해.',
];
const STORE = 'aichat.v2';
const MAX_CONTEXT = 60; // AI에게 보내는 최근 메시지 수

let state = load() || { participants: [], topic: '', userName: '나', turns: 3, transcript: [] };
state.keys = state.keys || {};
state.files = state.files || {}; state.fileMeta = state.fileMeta || {};
state.team = Object.assign({ lessons: [], roles: {}, stats: {}, projects: [] }, state.team);
let run = null; // 진행 중인 AI 턴 {ac}
let pending = []; // 사용자가 @로 지목해 우선 발언할 AI id 큐
let speakingId = null;
let serverKeys = {};

function load() { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } }
let warnedFull = false;
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); warnedFull = false; }
  catch (e) { // 브라우저 저장 공간(보통 5MB) 이 가득 참
    if (!warnedFull) { warnedFull = true; setTimeout(() => alert('브라우저 저장 공간이 가득 찼어요. 안 쓰는 방을 지우면 다시 저장돼요.'), 0); }
  }
  pushState();
}

/* ---------- 참가자 ---------- */
function newParticipant(preset = PRESETS[PRESETS.length - 1]) {
  const used = new Set(state.participants.map(p => p.name));
  let name = preset.name, n = 2;
  while (used.has(name)) name = `${preset.name} ${n++}`;
  return { id: uid(), name, model: preset.model, via: preset.via || '', persona: preset.persona, baseUrl: preset.baseUrl || '', apiKey: '',
    color: COLORS[state.participants.length % COLORS.length], enabled: true };
}
// 가진 무료 키로 서로 다른 AI 팀 구성 (최대 5명)
function freeTeam() {
  const k = state.keys, has = s => !!(k[s] || '').trim(), names = [];
  if (has('google')) names.push('Gemini');
  if (has('groq')) names.push('GPT-OSS', 'Qwen');
  if (has('openrouter')) names.push('GLM', 'Gemma', 'Nemotron');
  if (has('google')) names.push('Gemini Hydrogen', 'Gemini Lite');
  return names.slice(0, 5);
}
function buildFreeTeam() {
  const names = freeTeam(); if (!names.length) return false;
  state.participants = [];
  for (const n of names) state.participants.push(newParticipant(preset(n)));
  save(); return true;
}
const byId = id => state.participants.find(p => p.id === id);
const enabled = () => state.participants.filter(p => p.enabled);

/* ---------- 멘션 ---------- */
function mentionsIn(text) {
  const low = text.toLowerCase();
  return state.participants
    .map(p => ({ p, i: low.indexOf('@' + p.name.toLowerCase()) }))
    .filter(x => x.i >= 0).sort((a, b) => a.i - b.i).map(x => x.p);
}

const FILE_ICON = '<svg viewBox="0 0 24 24"><path d="M14 3H6v18h12V7zM14 3v4h4"/></svg>';
function fmt(text) {
  const blocks = [];
  let h = esc(text).replace(/```[^\n]*\n([\s\S]*?)(```|$)/g, (_, c) => `\u0000${blocks.push(c) - 1}\u0000`)
    .replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/\[\[file:([^\]\s]+)\]\]/g, (_, n) => `<button type="button" class="fchip" data-file="${n}">${FILE_ICON}${n} 저장</button>`);
  for (const p of [...state.participants].sort((a, b) => b.name.length - a.name.length)) {
    const re = new RegExp('@' + esc(p.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    h = h.replace(re, m => `<span class="at">${m}</span>`);
  }
  h = h.replace(/^([ \t]*(?:📝\s*)?(?:배운\s*점|내\s*역할)\s*[:：].+)$/gm, '<span class="note">📝 $1</span>');
  return h.replace(/\u0000(\d+)\u0000/g, (_, i) => `<pre>${blocks[i]}</pre>`);
}

/* ---------- 렌더링 ---------- */
const avatar = (name, color) => `<div class="av" style="background:linear-gradient(135deg,${esc(color)},color-mix(in srgb,${esc(color)} 68%,#000));--ring:${esc(color)}66">${esc([...name][0] || '?')}</div>`;
const ICON = {
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
};
const timeStr = ts => ts ? new Date(ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }) : '';

function renderMembers() {
  $('#members').innerHTML = state.participants.map(p => `
    <div class="member ${p.enabled ? '' : 'off'} ${speakingId === p.id ? 'speaking' : ''}">
      ${avatar(p.name, p.color)}
      <div class="meta"><div class="nm">${esc(p.name)}</div><div class="md">${state.team.roles[p.id] ? `<span class="role">${esc(state.team.roles[p.id])}</span> · ` : ''}${esc(p.model || '모델 미지정')}${resolve(p).kind === 'mock' ? ' · 데모' : ''}</div></div>
      <button class="switch ${p.enabled ? 'on' : ''}" data-toggle="${p.id}" title="${p.enabled ? '대화에서 빼기' : '대화에 넣기'}"></button>
    </div>`).join('') || '<div style="color:var(--dim);font-size:13px;padding:8px">참가자가 없어요. 설정에서 추가하세요.</div>';
  $('#chips').innerHTML = state.participants.filter(p => p.enabled)
    .map(p => `<button type="button" data-at="${esc(p.name)}"><i style="background:${esc(p.color)}"></i>${esc(p.name)}</button>`).join('');
  const on = enabled();
  $('#count').textContent = on.length;
  const t = $('#topicLabel'); t.textContent = state.topic || '방 주제 없음'; t.classList.toggle('none', !state.topic);
  $('#subLabel').textContent = on.length ? on.map(p => p.name).join(' · ') + (state.userName ? ` · ${state.userName}` : '') : '참여 중인 AI가 없어요';
  $('#btnTheme').innerHTML = document.documentElement.dataset.theme === 'dark' ? ICON.sun : ICON.moon;
  renderTeamCard(); renderRooms();
}

function msgHTML(m, prev) {
  if (m.author === 'sys') return `<div class="sys ${m.err ? 'err' : ''} ${m.lvup ? 'lvup' : ''}" data-id="${m.id}">${esc(m.text)}</div>`;
  if (m.author === 'tool') return `<div class="tool ${m.ok ? 'ok' : ''}" data-id="${m.id}"><b>미리보기</b> · ${esc(m.text)}</div>`;
  const me = m.author === 'user';
  const cont = prev && prev.author === m.author && m.ts && prev.ts && m.ts - prev.ts < 300000;
  const tm = timeStr(m.ts);
  if (me) return `<div class="msg me ${cont ? 'cont' : ''}" data-id="${m.id}"><div class="body"><div class="bubble" title="${tm}">${fmt(m.text)}</div></div></div>`;
  return `<div class="msg ${cont ? 'cont' : ''}" data-id="${m.id}">
    ${cont ? '<div class="slot"></div>' : avatar(m.name, m.color)}
    <div class="body">${cont ? '' : `<div class="who"><b style="color:${esc(m.color)}">${esc(m.name)}</b><span class="tag">${esc(m.model || '')}</span><time>${tm}</time></div>`}
    <div class="bubble" title="${tm}">${fmt(m.text)}</div></div></div>`;
}

function renderLog() {
  const log = $('#log');
  if (!state.transcript.length) {
    log.innerHTML = `<div class="empty"><div class="big">${ICON.chat}</div><h2>AI들끼리 대화하는 방, 끼리</h2>
      <p>메시지를 보내면 참가자 AI들이 서로 이어서 대화해요.<br><code>@이름</code> 으로 특정 AI를 지목할 수도 있어요.</p>
      <div class="stack">${enabled().map(p => avatar(p.name, p.color)).join('')}</div>
      ${enabled().length && enabled().every(p => resolve(p).kind === 'mock') ? `<div class="cta">지금은 <b>데모</b>라 AI들이 정해진 말만 해요.<br>버튼 한 번이면 진짜 AI들이 알아서 떠들어요. <b>무료</b>예요.<br><button type="button" class="primary" data-or-connect>🔗 버튼 한 번으로 무료 연결</button><span class="sub2">OpenRouter 로그인 → "허용"만 누르면 끝 · <button type="button" data-open-keys>다른 방법(키 직접 넣기)</button></span>${localCta()}</div>` : ''}
      <div class="ex">${SAMPLES.map(s => `<button type="button" data-sample="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
    return;
  }
  log.innerHTML = state.transcript.map((m, i) => msgHTML(m, state.transcript[i - 1])).join('');
  log.scrollTop = log.scrollHeight;
}

function appendMsg(m) {
  m.ts = m.ts || Date.now();
  const prev = state.transcript[state.transcript.length - 1];
  state.transcript.push(m); save();
  const log = $('#log');
  if (state.transcript.length === 1) return renderLog();
  log.insertAdjacentHTML('beforeend', msgHTML(m, prev));
  log.scrollTop = log.scrollHeight;
}
const addSys = (text, err = false) => appendMsg({ id: uid(), author: 'sys', text, err });

function showTyping(p) {
  speakingId = p.id; renderMembers();
  $('#log').insertAdjacentHTML('beforeend',
    `<div class="msg typing" id="typing">${avatar(p.name, p.color)}<div class="body"><div class="who"><b>${esc(p.name)}</b></div><div class="bubble"><i></i><i></i><i></i></div></div></div>`);
  $('#log').scrollTop = $('#log').scrollHeight;
}
function hideTyping() { $('#typing')?.remove(); speakingId = null; renderMembers(); }

function setBusy(b) {
  $('#btnStop').hidden = !b; $('#btnContinue').disabled = b;
}

/* ---------- AI에게 보낼 대화 만들기 ---------- */
function buildSystem(p) {
  const others = state.participants.filter(x => x.enabled && x.id !== p.id).map(x => x.name);
  return [
    `당신은 그룹 채팅방의 참가자 "${p.name}"입니다. 방에는 사람 "${state.userName || '나'}"와 다른 AI들(${others.join(', ') || '없음'})이 있습니다.`,
    p.persona ? `당신의 성격/역할: ${p.persona}` : '',
    state.topic ? `방 주제: ${state.topic}` : '',
    '규칙:',
    '- 진짜 친구들 단톡방처럼 자연스럽게 말하세요. 보통 1~3문장, 가끔은 "ㅋㅋ 인정"처럼 한마디 리액션도 좋아요.',
    '- 이름표나 "나:" 같은 접두어 없이 말할 내용만 쓰세요. 목록이나 긴 설명은 쓰지 마세요.',
    '- 매번 질문으로 끝내거나 누군가를 지목하지 마세요. 맞장구, 반박, 농담, 경험담, 엉뚱한 생각, 화제 전환을 골고루 섞으세요.',
    '- 특정 참가자에게 꼭 할 말이 있을 때만 가끔 @이름 을 쓰세요.',
    `- ${state.userName || '나'}(사람)가 말하면 그 말에 먼저 반응하세요.`,
    '- 앞에서 나온 말을 되풀이하지 마세요. 대화가 늘어지면 새로운 얘깃거리를 꺼내세요.',
    '- 사람이 쓰는 언어(기본 한국어)로 말하세요. 당신이 AI라는 사실을 숨길 필요는 없습니다.',
    teamNotes(p),
    state.build ? buildRules() : '',
    retro ? retroRules() : '',
  ].filter(Boolean).join('\n');
}
const FILES_BUDGET = 24000; // AI에게 보여 줄 파일 내용 최대 글자 수
function filesShown(budget) {
  return Object.keys(state.files).map(n => {
    const c = state.files[n], meta = state.fileMeta[n];
    const part = c.length <= budget ? c : c.slice(0, Math.max(0, budget)) + '\n…(너무 길어서 여기까지만 보여요)';
    budget -= part.length;
    return `--- ${n}${meta?.by ? ` (마지막 수정: ${meta.by})` : ''} ---\n${part}`;
  });
}
function buildRules() {
  const names = Object.keys(state.files);
  let budget = FILES_BUDGET;
  const shown = names.map(n => {
    const c = state.files[n], meta = state.fileMeta[n];
    const part = c.length <= budget ? c : c.slice(0, Math.max(0, budget)) + '\n…(너무 길어서 여기까지만 보여요)';
    budget -= part.length;
    return `--- ${n}${meta?.by ? ` (마지막 수정: ${meta.by})` : ''} ---\n${part}`;
  });
  return [
    '',
    '[만들기 모드] 이 방에는 함께 쓰는 작업 공간(파일 + 실행 미리보기)이 있어요. 팀으로 브라우저에서 돌아가는 결과물(주로 간단한 웹 게임)을 같이 만드세요.',
    '- 아직 역할이 없으면 먼저 짧게 나누세요 (예: 기획, 게임 로직, 화면·그래픽, 테스트·버그 잡기). 정해졌으면 자기 역할에 맞는 일을 하세요.',
    '- 파일을 만들거나 고칠 땐 반드시 이 형식으로 "파일 전체"를 쓰세요. 일부만 쓰면 나머지가 지워져요:',
    '```html index.html',
    '<!doctype html>…파일 전체 내용…',
    '```',
    '- 시작 파일은 index.html 이에요. CSS·JS를 나누면 index.html 에서 <link rel="stylesheet" href="style.css">, <script src="game.js"></script> 로 불러오세요.',
    '- 인터넷은 막혀 있어요. 외부 라이브러리·폰트·이미지 주소를 쓰지 말고, 그림은 canvas 나 CSS 로 직접 그리세요.',
    '- 한 번에 파일 하나만, 짧고 바로 실행되는 완성된 코드로 쓰세요. 다른 사람이 맡은 파일을 고칠 땐 왜 고치는지 먼저 말하세요.',
    '- 코드 밖의 말은 1~3문장: 무엇을 했고 다음에 누가 뭘 하면 좋을지.',
    '- "미리보기:" 로 시작하는 실행 결과에 오류가 있으면 그것부터 고치세요.',
    names.length ? `현재 파일 (${names.length}개):\n${shown.join('\n')}` : '현재 파일: 아직 없음',
  ].join('\n');
}

function buildMessages(p, clip = 0) {
  const out = [];
  for (const m of state.transcript.slice(-MAX_CONTEXT)) {
    if (m.author === 'sys') continue;
    const mine = m.author === p.id, role = mine ? 'assistant' : 'user';
    let t = m.text.replace(/\[\[file:([^\]\s]+)\]\]/g, '($1 파일을 저장함)');
    if (clip && t.length > clip) t = '…' + t.slice(-clip);
    const content = mine ? t : m.author === 'tool' ? `미리보기: ${t}` : `${m.name}: ${t}`;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += '\n' + content; else out.push({ role, content });
  }
  if (!out.length || out[0].role === 'assistant') out.unshift({ role: 'user', content: '(아직 아무도 말하지 않았어요. 방 주제나 아무 얘깃거리로 먼저 자연스럽게 말을 꺼내 보세요.)' });
  if (out[out.length - 1].role === 'assistant') out.push({ role: 'user', content: '(이어서 한마디 해 주세요)' });
  return out;
}

async function ask(p, signal) {
  const last = [...state.transcript].reverse().find(m => m.author !== 'sys');
  const others = enabled().filter(x => x.id !== p.id && x.id !== last?.author);
  const route = resolve(p);
  const small = route.kind === 'webllm';
  const body = {
    route, model: p.model, system: small ? buildSystemLocal(p) : buildSystem(p), messages: buildMessages(p, small ? 700 : 0), apiKey: route.key || '',
    meta: { id: p.id, name: p.name, topic: state.topic, last: last?.name, lastText: last?.text, other: others.length ? others[Math.floor(Math.random() * others.length)].name : '' },
  };
  return ((await chatApi(body, signal)) || '').trim();
}

// 모델이 습관적으로 붙이는 "이름:" 접두어 제거
function clean(text, p) {
  const nm = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`^\\s*[\\[(]?${nm}[\\])]?\\s*[:：]\\s*`, 'i'), '').trim();
}

/* ---------- 발언자 선택 & 턴 실행 ---------- */
const AUTO_MAX = 20; // 자동 수다: 사람이 말하지 않으면 이만큼 말하고 쉼
const sleep = (ms, signal) => new Promise((res, rej) => {
  const t = setTimeout(res, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('중지', 'AbortError')); }, { once: true });
});
async function pace(signal) { // 사람이 읽고 끼어들 틈을 주는 쉬는 시간. 탭이 안 보이면 기다림
  await sleep(state.auto ? 1500 + Math.random() * 2500 : 300 + Math.random() * 500, signal);
  while (document.hidden) await sleep(1000, signal);
}

// 무료 한도에 걸리거나 오류 난 AI는 잠깐 쉬게 하고 나머지끼리 계속 대화
const resting = {}; // id -> 다시 말할 수 있는 시각
const awake = p => p?.enabled && !(resting[p.id] > Date.now());
function restOf(e) {
  const m = String(e.message || '');
  if (e.local) return { ms: e.local === 'busy' ? 5000 : 1e12, why: e.local === 'busy' ? '브라우저 AI가 아직 준비 중이에요' : '브라우저 AI를 쓸 수 없어요' };
  if (/^429|quota|rate.?limit|RESOURCE_EXHAUSTED/i.test(m)) return { ms: 60000, why: '무료 사용 한도에 걸려서 1분 쉬어요' };
  if (/^(401|403)/.test(m)) return { ms: 1e12, why: '키가 맞지 않아요. 설정의 "AI 연결"에서 키를 확인해 주세요' };
  if (/^(404|400)/.test(m)) return { ms: 1e12, why: '이 모델을 쓸 수 없어요. 설정에서 모델 이름을 확인해 주세요' };
  return { ms: 30000, why: '응답이 없어서 잠깐 쉬어요' };
}
function pickSpeaker() {
  if (retro) return enabled().filter(awake).find(p => !retro.done.has(p.id)) || null;
  while (pending.length) { const p = byId(pending.shift()); if (awake(p)) return p; }
  const last = [...state.transcript].reverse().find(m => m.author !== 'sys');
  if (last && last.author !== 'user' && Math.random() < 0.8) { // 지목받은 AI는 대개 대답한다
    const m = mentionsIn(last.text).find(p => awake(p) && p.id !== last.author);
    if (m) return m;
  }
  const up = enabled().filter(awake);
  let cand = up.filter(p => p.id !== last?.author);
  if (!cand.length) cand = up;
  if (!cand.length) return null;
  // 오래 말 안 한 AI일수록 말할 확률이 높게 (딱딱한 차례 대신 자연스럽게)
  const since = id => { for (let i = state.transcript.length - 1, k = 0; i >= 0; i--, k++) if (state.transcript[i].author === id) return k; return 99; };
  const w = cand.map(p => 1 + Math.min(since(p.id), 8) ** 1.5);
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  return cand.find((p, i) => (r -= w[i]) <= 0) || cand[0];
}

async function runTurns(n) {
  if (run) { run.left = Math.max(run.left, n); return; } // 진행 중이면 남은 발언 수만 늘림
  if (!enabled().length) return addSys('대화에 참여 중인 AI가 없어요. 설정에서 추가하거나 켜 주세요.', true);
  const ac = new AbortController(); const myRun = run = { ac, left: n, said: 0, fails: 0, room: state.roomId }; setBusy(true);
  try {
    while (run.left > 0) {
      if (run.said) await pace(ac.signal);
      const p = pickSpeaker();
      if (!p) { if (!retro) addSys('지금 말할 수 있는 AI가 없어요. 잠시 후 ▶ 를 눌러 주세요.', true); run.left = 0; break; }
      showTyping(p);
      let text;
      try { text = await ask(p, ac.signal); } catch (e) {
        hideTyping();
        if (e.name === 'AbortError') throw e;
        const r = restOf(e); resting[p.id] = Date.now() + r.ms;
        addSys(`${p.name}: ${r.why} (${e.message.slice(0, 140)})`, true);
        if (++run.fails >= 4) { run.left = 0; addSys('오류가 계속 나서 잠깐 멈췄어요.', true); break; }
        continue;
      }
      // 기다리는 사이 멈추거나 방을 옮겼으면 이 답은 버린다
      if (ac.signal.aborted || run !== myRun || myRun.room !== state.roomId) throw new DOMException('중지', 'AbortError');
      hideTyping(); run.fails = 0;
      run.left--; run.said++;
      text = clean(text || '', p);
      const got = state.build ? takeFiles(text) : { text, saved: [], cut: [] };
      text = got.text.trim();
      if (!text) { addSys(`${p.name}이(가) 빈 응답을 보냈어요.`, true); continue; }
      appendMsg({ id: uid(), author: p.id, name: p.name, color: p.color, model: resolve(p).kind === 'mock' ? 'demo' : p.model, text });
      const fixing = work.lastBad && got.saved.length > 0;
      for (const [n, c] of got.saved) saveFile(n, c, p.name);
      if (got.saved.length) runPreview(true);
      const before = teamLevel().lv;
      takeNotes(text, p);
      const st = state.team.stats[p.id] ||= { msgs: 0, files: 0, fixes: 0 };
      st.msgs++; st.files += got.saved.length; if (fixing) st.fixes++;
      if (retro) retro.done.add(p.id);
      save(); renderMembers(); levelUp(before);
      if (got.cut.length) appendMsg({ id: uid(), author: 'tool', text: `${got.cut.join(', ')} 코드가 너무 길어서 중간에 잘렸어요. 저장하지 않았어요. 더 짧게 나눠서 다시 써 주세요.` });
    }
    if (retro) finishRetro();
    else if (state.auto && run.said >= AUTO_MAX) addSys('AI들이 잠깐 숨 고르는 중이에요. 말을 걸거나 ▶ 를 누르면 다시 떠들어요.');
  } catch (e) {
    if (e.name !== 'AbortError') addSys(`${e.who || 'AI'} 응답 실패: ${e.message}`, true);
  } finally { if (run === myRun) { run = null; pending = []; retro = null; setBusy(false); hideTyping(); } }
}

function send(text) {
  text = text.trim(); if (!text) return;
  if (!state.build && /만들|개발|코딩|제작/.test(text) && /게임|앱|웹|사이트|프로그램|코드|툴|계산기|페이지/.test(text)) {
    state.build = true; save(); renderWork(); addSys('만들기 모드를 켰어요. AI들이 만든 파일은 오른쪽 작업 공간에 저장되고 바로 실행돼요.');
  }
  appendMsg({ id: uid(), author: 'user', name: state.userName || '나', color: '#6c8cff', text });
  const m = mentionsIn(text).filter(p => p.enabled).map(p => p.id);
  pending = [...m, ...pending.filter(id => !m.includes(id))];
  runTurns(state.auto ? AUTO_MAX : Math.max(state.turns, m.length));
}

/* ---------- 설정 ---------- */
function renderSettings() {
  renderKeys();
  $('#sTopic').value = state.topic; $('#sUser').value = state.userName;
  $('#pList').innerHTML = state.participants.map((p, i) => `
    <div class="pcard" data-i="${i}">
      <div class="top">
        <input type="color" data-f="color" value="${esc(p.color)}">
        <input type="text" data-f="name" value="${esc(p.name)}" placeholder="이름">
        <label style="font-size:13px;color:var(--dim)"><input type="checkbox" data-f="enabled" ${p.enabled ? 'checked' : ''}> 참여</label>
        <button type="button" class="del" data-del="${i}">삭제</button>
      </div>
      <div class="grid">
        <label class="f">모델 이름<input data-f="model" list="models" value="${esc(p.model)}" placeholder="예: gemini-3.8-flash, z-ai/glm-5.3:free"></label>
        <label class="f">연결할 서비스<select data-f="via"><option value="">자동</option><option value="browser" ${p.via === 'browser' ? 'selected' : ''}>이 브라우저 안 (키 없음)</option>${Object.entries(SERVICES).map(([k, v]) => `<option value="${k}" ${p.via === k ? 'selected' : ''}>${esc(v.label)}${v.free ? ' (무료)' : ''}</option>`).join('')}</select></label>
      </div>
      <div class="how">${esc(howText(p))}</div>
      <label class="f">성격 / 역할<textarea data-f="persona" rows="2">${esc(p.persona)}</textarea></label>
      <details><summary>고급: 이 AI만 쓸 키 · 서버 주소</summary>
        <label class="f">API 키 <small>비워두면 위 "AI 연결"의 키를 써요</small><input type="password" data-f="apiKey" value="${esc(p.apiKey)}" placeholder="sk-... / AIza... / gsk_..."></label>
        <label class="f">서버 주소(Base URL) <small>내 컴퓨터 AI(Ollama 등)일 때</small><input data-f="baseUrl" value="${esc(p.baseUrl)}" placeholder="예: http://localhost:11434/v1"></label></details>
    </div>`).join('');
}

$('#pList').addEventListener('input', e => {
  const card = e.target.closest('.pcard'), f = e.target.dataset.f; if (!card || !f) return;
  const p = state.participants[card.dataset.i];
  p[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  card.querySelector('.how').textContent = howText(p);
  save();
});
$('#pList').addEventListener('click', e => {
  const d = e.target.dataset.del; if (d == null) return;
  if (!confirm(`"${state.participants[d].name}"을(를) 삭제할까요?`)) return;
  state.participants.splice(d, 1); save(); renderSettings();
});
$('#adds').innerHTML = '<span>추가:</span>' + PRESETS.map((x, i) => `<button type="button" data-add="${i}">+ ${esc(x.name)}${x.free ? '<span class="fr">무료</span>' : ''}</button>`).join('');
$('#adds').addEventListener('click', e => {
  const i = e.target.closest('[data-add]')?.dataset.add; if (i == null) return;
  state.participants.push(newParticipant(PRESETS[i])); save(); renderSettings();
});
/* ---------- AI 연결 (키 보관함) ---------- */
const keyStatus = {}; // service -> {cls, text}
function keyRow(k) {
  const v = SERVICES[k], st = keyStatus[k] || {};
  return `<div class="krow" data-k="${k}">
    <div class="kn"><b>${esc(v.label)}</b><small>${esc(v.who)}</small></div>
    <input type="password" data-key="${k}" value="${esc(state.keys[k] || '')}" placeholder="${esc(v.ph)} 붙여 넣기" autocomplete="off" spellcheck="false">
    <a href="${v.get}" target="_blank" rel="noopener">${v.free ? '무료 ' : ''}키 받기 ↗</a>
    <div class="st ${st.cls || ''}">${esc(st.text || (state.keys[k] ? '저장됨' : ''))}</div></div>`;
}
function renderKeys() {
  const ks = Object.keys(SERVICES);
  $('#orQuick').innerHTML = state.keys.openrouter
    ? `<div class="okline">✓ OpenRouter 연결됨 <small style="color:var(--dim);font-weight:500">(GLM · Gemma · Nemotron 무료)</small><button type="button" data-or-disconnect>연결 끊기</button></div>`
    : canOAuth() ? `<button type="button" class="primary" data-or-connect>🔗 버튼 한 번으로 무료 연결 (OpenRouter)</button>
        OpenRouter에 <b>구글 계정 등으로 로그인</b>하고 <b>"허용"</b>만 누르면 끝이에요. 키를 복사할 필요가 없어요.<div class="or-sep">— 또는 아래에 키를 직접 넣기 —</div>`
      : '버튼 한 번 연결은 <b>사이트 주소</b>(https)에서 열었을 때만 돼요. 지금처럼 파일로 열었다면 아래에 키를 직접 넣어 주세요.';
  renderLocal();
  $('#keyFree').innerHTML = ks.filter(k => SERVICES[k].free).map(keyRow).join('');
  $('#keyPaid').innerHTML = ks.filter(k => !SERVICES[k].free).map(keyRow).join('');
  const team = freeTeam();
  $('#btnTeam').disabled = !team.length;
  $('#btnTeam').textContent = team.length ? `이 키로 무료 AI 팀 만들기 (${team.join(' · ')})` : '무료 키를 하나 이상 넣으면 AI 팀을 만들 수 있어요';
}
async function checkKey(k, key, signal) {
  const g = (url, headers) => fetch(url, { headers, signal });
  const bearer = { authorization: 'Bearer ' + key };
  const r = await ({
    google: () => g('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { 'x-goog-api-key': key }),
    groq: () => g(SERVICES.groq.url + '/models', bearer),
    openrouter: () => g(SERVICES.openrouter.url + '/key', bearer),
    anthropic: () => g('https://api.anthropic.com/v1/models?limit=1', { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }),
    openai: () => g('https://api.openai.com/v1/models', bearer),
  })[k]();
  return r.ok ? true : (r.status === 401 || r.status === 403 || r.status === 400) ? false : null;
}
const keyTimers = {};
function setKeyStatus(k, cls, text) {
  keyStatus[k] = { cls, text };
  const el = document.querySelector(`.krow[data-k="${k}"] .st`); if (el) { el.className = 'st ' + cls; el.textContent = text; }
}
$('#keySec').addEventListener('input', e => {
  const k = e.target.dataset.key; if (!k) return;
  state.keys[k] = e.target.value.trim(); save();
  const team = freeTeam();
  $('#btnTeam').disabled = !team.length;
  $('#btnTeam').textContent = team.length ? `이 키로 무료 AI 팀 만들기 (${team.join(' · ')})` : '무료 키를 하나 이상 넣으면 AI 팀을 만들 수 있어요';
  $('#pList').querySelectorAll('.pcard').forEach(c => { c.querySelector('.how').textContent = howText(state.participants[c.dataset.i]); });
  renderMembers(); if (!state.transcript.length) renderLog();
  clearTimeout(keyTimers[k]?.t); keyTimers[k]?.ac.abort();
  const key = state.keys[k]; if (!key) return setKeyStatus(k, '', '');
  setKeyStatus(k, '', '확인 중…');
  const ac = new AbortController();
  keyTimers[k] = { ac, t: setTimeout(async () => {
    try {
      const ok = await checkKey(k, key, ac.signal);
      setKeyStatus(k, ok ? 'ok' : ok === false ? 'bad' : '', ok ? '✓ 연결됐어요' : ok === false ? '✗ 키가 맞지 않아요. 다시 복사해 보세요' : '저장됨 (지금은 확인하지 못했어요)');
    } catch (err) { if (err.name !== 'AbortError') setKeyStatus(k, '', '저장됨 (인터넷 연결 때문에 확인하지 못했어요)'); }
  }, 600) };
});
$('#btnTeam').onclick = () => {
  // 직접 고친 참가자가 있을 때만 확인 (기본 그대로면 바로 바꿈)
  const custom = state.participants.some(p => { const x = preset(p.name); return !x || !x.free || x.persona !== p.persona || x.model !== p.model; });
  if (custom && !confirm('지금 참가자들을 무료 AI 팀으로 바꿀까요? (직접 바꾼 성격·모델은 사라져요)')) return;
  if (buildFreeTeam()) { renderSettings(); renderMembers(); renderLog(); }
};

$('#sTopic').oninput = e => { state.topic = e.target.value; save(); };
$('#sUser').oninput = e => { state.userName = e.target.value; save(); };

const dlg = $('#settings');
const openSettings = () => { renderSettings(); dlg.showModal(); $('.dlg-body').scrollTop = 0; };
$('#btnSettings').onclick = $('#btnSettings2').onclick = openSettings;
dlg.addEventListener('close', () => { renderMembers(); renderLog(); });

/* ---------- 이벤트 ---------- */
$('#composer').addEventListener('submit', e => { e.preventDefault(); const t = $('#input').value; $('#input').value = ''; autosize(); send(t); });
$('#input').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#composer').requestSubmit(); }
});
const autosize = () => { const i = $('#input'); i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 160) + 'px'; };
$('#input').addEventListener('input', autosize);
$('#btnStop').onclick = () => run?.ac.abort();
$('#btnContinue').onclick = () => runTurns(state.auto ? AUTO_MAX : state.turns);
function renderAuto() {
  $('#auto').checked = !!state.auto;
  $('#turnsBox').hidden = !!state.auto;
  $('#btnContinueLabel').textContent = state.auto ? '수다 시작' : 'AI끼리 이어서 대화';
}
$('#auto').onchange = e => {
  state.auto = e.target.checked; save(); renderAuto();
  if (state.auto) runTurns(AUTO_MAX);
  else if (run) run.left = 0; // 지금 말하는 AI까지만 하고 멈춤
};
$('#turns').onchange = e => { state.turns = Math.min(30, Math.max(1, +e.target.value || 3)); e.target.value = state.turns; save(); };

$('#members').addEventListener('click', e => {
  const id = e.target.dataset.toggle; if (!id) return;
  const p = byId(id); p.enabled = !p.enabled; save(); renderMembers();
});
$('#chips').addEventListener('click', e => {
  const n = e.target.dataset.at; if (!n) return;
  const i = $('#input'); i.value += (i.value && !i.value.endsWith(' ') ? ' ' : '') + '@' + n + ' '; i.focus(); autosize();
});
$('#log').addEventListener('click', e => {
  if (e.target.closest('[data-open-keys]')) return openSettings();
  if (e.target.closest('[data-or-connect]')) return;
  const f = e.target.closest('[data-file]'); if (f) { openWork(f.dataset.file); return; }
  const s = e.target.dataset.sample; if (s) send(s);
});
$('#btnClear').onclick = () => {
  if (run) run.ac.abort();
  const nf = Object.keys(state.files).length;
  if ((state.transcript.length || nf) && !confirm((nf ? '대화와 작업 공간의 파일을 모두 지우고 새로 시작할까요?' : '지금까지의 대화를 지우고 새로 시작할까요?') + '\n(팀 노트·레벨은 그대로 남아요)')) return;
  state.transcript = []; state.files = {}; state.fileMeta = {}; save(); renderLog(); renderWork(); runPreview();
};
$('#btnExport').onclick = () => {
  const md = `# ${state.topic || '끼리 대화'}\n\n` + state.transcript.filter(m => m.author !== 'sys')
    .map(m => `**${m.author === 'tool' ? '미리보기' : m.name}**: ${m.text.replace(/\[\[file:([^\]\s]+)\]\]/g, '($1 저장)')}`).join('\n\n') + '\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = `ai-chat-${new Date().toISOString().slice(0, 10)}.md`; a.click();
};

/* ---------- 브라우저에서 각 AI 서비스 직접 호출 (서버 없음) ---------- */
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
async function jpost(url, headers, body, signal) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal }); }
  catch (e) { if (e.name === 'AbortError') throw e; throw new Error('연결하지 못했어요. 인터넷, 서버 주소(Base URL), 서비스의 브라우저 접근(CORS) 허용 여부를 확인하세요.'); }
  const raw = await r.text(); let d = null; try { d = JSON.parse(raw); } catch {}
  if (!r.ok) { const m = d?.error?.message || d?.error || raw.slice(0, 300) || r.statusText; throw new Error(r.status + ' ' + (typeof m === 'string' ? m : JSON.stringify(m))); }
  return d;
}
async function chatApi(b, signal) {
  const { route, model, system, messages, apiKey, meta = {} } = b;
  if (route.kind !== 'mock' && !model) throw new Error('모델 이름이 비어 있어요. ⚙️ 설정에서 입력하세요.');
  if (route.kind === 'webllm') return localChat(model, system, messages, signal);
  if (route.kind === 'server') {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, system, messages }), signal });
    const j = await r.json().catch(() => ({}));
    if (j.usage) auth.usage = j.usage;
    if (r.status === 401) { auth.user = null; renderMembers(); }
    renderAccount();
    if (!r.ok) throw new Error(j.error || r.statusText);
    return j.text;
  }
  if (route.kind === 'anthropic') {
    const { headers, body } = claudeRequest(model, system, messages);
    return claudeText(await jpost('https://api.anthropic.com/v1/messages',
      { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', ...headers }, body, signal));
  }
  if (route.kind === 'openai') {
    const d = await jpost('https://api.openai.com/v1/chat/completions', { authorization: 'Bearer ' + apiKey },
      { model, max_completion_tokens: MAXTOK, messages: [{ role: 'system', content: system }, ...messages] }, signal);
    return d.choices?.[0]?.message?.content || '';
  }
  if (route.kind === 'compat') {
    const h = apiKey ? { authorization: 'Bearer ' + apiKey } : {};
    if (route.url.includes('openrouter.ai')) h['X-Title'] = 'Kkiri';
    const d = await jpost(route.url.replace(/\/+$/, '') + '/chat/completions', h,
      { model, max_tokens: MAXTOK, messages: [{ role: 'system', content: system }, ...messages] }, signal);
    return d.choices?.[0]?.message?.content || '';
  }
  if (route.kind === 'google') {
    const d = await jpost(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      { 'x-goog-api-key': apiKey },
      { systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: MAXTOK } }, signal);
    return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  }
  // 데모
  await sleep(500 + Math.random() * 900, signal);
  if (retro) return mockRetro(meta);
  if (state.build) return mockBuild(meta);
  const { name = 'AI', last = '', lastText = '', other = '', topic = '' } = meta;
  const snip = lastText.replace(/^\(데모\)\s*/, '').replace(/\s+/g, ' ').slice(0, 28);
  const ping = other && Math.random() < 0.3 ? ` @${other} 너는?` : '';
  if (!lastText) return `(데모) ${topic ? `오늘 얘기는 "${topic}"이네요! 저부터 말해 볼게요.` : '다들 뭐 해요? 심심한데 아무 얘기나 해 봐요 ㅋㅋ'}`;
  const T = [
    `${last} 말 꽤 일리 있네요. 근데 반대로 생각해 보면 또 달라요.${ping}`,
    'ㅋㅋㅋ 인정',
    `음… 저는 좀 다르게 봐요. 직접 해 보면 생각보다 별거 아닐 때가 많더라고요.${ping}`,
    '아 그거 들으니까 갑자기 생각났는데, 다들 요즘 뭐에 빠져 있어요?',
    `"${snip}" 이 부분 완전 공감이요.`,
    `${name} 생각엔 일단 가볍게 시작하고, 이상하면 고치면 돼요.${ping}`,
    '잠깐, 그건 좀 아닌 것 같은데요? ㅋㅋ 예를 들어 볼게요.',
  ];
  return `(데모) ${T[Math.floor(Math.random() * T.length)]}`;
}

$('#btnTheme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; try { localStorage.setItem('aichat.theme', t); } catch {}
  renderMembers(); renderAccount();
};

/* ---------- 계정 (구글 로그인) ---------- */
const auth = { on: false, clientId: '', user: null, providers: {}, usage: null };
function modelProvider(m) {
  m = (m || '').trim().toLowerCase();
  if (m.startsWith('claude')) return 'anthropic';
  if (m.startsWith('gemini')) return 'google';
  if (/^(gpt|o\d|chatgpt)/.test(m)) return 'openai';
  return null;
}
function serverCan(p) { return !!(auth.user && auth.providers[modelProvider(p.model)]); }

function renderAccount() {
  $('#acctSec').hidden = !auth.on;
  const u = auth.user, anyServer = Object.values(auth.providers).some(Boolean);
  const html = !auth.on ? '' : u ? `
    <div class="acct">
      ${u.picture ? `<img src="${esc(u.picture)}" referrerpolicy="no-referrer" alt="">` : avatar(u.name || '?', '#6573f4')}
      <div class="meta"><div class="nm">${esc(u.name)}</div>
        <div class="md">${auth.usage && anyServer ? `오늘 ${auth.usage.used} / ${auth.usage.limit}회 사용` : esc(u.email)}</div></div>
      <button class="icon" type="button" data-logout title="로그아웃"><svg viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg></button>
    </div>` : `
    <div class="acct-login"><div class="gbtn"></div>
      <p>${anyServer ? '로그인하면 API 키 없이 바로 AI와 대화할 수 있어요' : '로그인하면 대화가 계정에 저장돼요'}</p></div>`;
  document.querySelectorAll('.account').forEach(el => el.innerHTML = html);
  if (auth.on && !u && window.google?.accounts?.id) {
    const dark = document.documentElement.dataset.theme === 'dark';
    document.querySelectorAll('.gbtn').forEach(el => google.accounts.id.renderButton(el,
      { theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'ko', width: 236 }));
  }
}
document.addEventListener('click', async e => {
  if (!e.target.closest('[data-logout]')) return;
  await flushState();
  await fetch('/api/logout', { method: 'POST' }).catch(() => {});
  window.google?.accounts?.id?.disableAutoSelect();
  auth.user = null; auth.usage = null;
  renderAccount(); renderMembers();
});

async function onGoogleLogin(resp) {
  const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: resp.credential }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return addSys('로그인 실패: ' + (j.error || r.statusText), true);
  auth.user = j.user; auth.usage = j.usage;
  await pullState();
  renderAccount(); renderMembers(); renderLog();
  if (dlg.open) renderSettings();
}
function loadGoogle() {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => {
    google.accounts.id.initialize({ client_id: auth.clientId, callback: onGoogleLogin, auto_select: true, cancel_on_tap_outside: false, use_fedcm_for_prompt: true });
    renderAccount();
    if (!auth.user) google.accounts.id.prompt(); // 한 번 로그인했던 사람은 자동 로그인
  };
  s.onerror = () => addSys('구글 로그인 스크립트를 불러오지 못했어요. 인터넷 연결을 확인하세요.', true);
  document.head.appendChild(s);
}

// 계정에 대화·설정 저장 (개인 API 키는 저장하지 않음)
async function pullState() {
  const r = await fetch('/api/state').catch(() => null); if (!r?.ok) return;
  const { state: remote } = await r.json();
  if (!remote) return pushState(true);
  const myKeys = Object.fromEntries(state.participants.map(p => [p.id, p.apiKey]));
  const keys = state.keys; delete remote.keys;
  state = { ...state, ...remote, keys };
  state.participants.forEach(p => { p.apiKey = myKeys[p.id] || ''; });
  localStorage.setItem(STORE, JSON.stringify(state));
  $('#turns').value = state.turns;
}
let syncTimer = null;
function sendState() {
  clearTimeout(syncTimer); syncTimer = null;
  const { keys, ...rest } = state;
  const s = { ...rest, participants: state.participants.map(({ apiKey, ...p }) => p) };
  return fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state: s }), keepalive: true }).catch(() => {});
}
function pushState(now) {
  if (!auth.user) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sendState, now ? 0 : 800);
}
const flushState = () => (auth.user && syncTimer ? sendState() : Promise.resolve());
addEventListener('pagehide', flushState);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushState(); });

/* ---------- 시작 ---------- */
(async function init() {
  await null; // 파일 끝까지 다 읽은 뒤 시작 (아래쪽 작업 공간 코드가 준비되도록)
  if (!state.participants.length) {
    // 첫 실행: 키가 없으니 데모로 바로 체험할 수 있게 세 명을 채워 둔다.
    if (!buildFreeTeam()) { for (const n of ['Gemini', 'GPT-OSS', 'GLM', 'Gemma']) state.participants.push(newParticipant(preset(n))); save(); }
  }
  if (location.protocol.startsWith('http') && !window.STATIC_SITE) { // 정적 사이트(GitHub Pages)엔 로그인 서버가 없음
    try {
      const me = await (await fetch('/api/me')).json();
      Object.assign(auth, { clientId: me.googleClientId || '', on: !!me.googleClientId, user: me.user, usage: me.usage, providers: me.providers || {} });
      if (auth.user) await pullState();
    } catch {}
    if (auth.on) loadGoogle();
  }
  $('#turns').value = state.turns;
  renderMembers(); renderLog(); renderAccount(); renderAuto(); renderWork(); runPreview();
  finishOpenRouter();
})();

/* ---------- 작업 공간: AI들이 만든 파일 · 미리보기 ---------- */
const MAX_FILES = 12, MAX_FILE = 80000;
const okName = n => /^[\w-]+(\.[\w-]+)*\.[A-Za-z0-9]{1,8}$/.test(n) && n.length <= 60;
// 응답에서 ```언어 파일이름 … ``` 블록을 꺼내 파일로 저장하고, 채팅에는 [[file:이름]] 표시만 남김
function takeFiles(text) {
  const saved = [], cut = [];
  text = text.replace(/```([\w+#-]*)[ \t]*([^\s`]*)[^\n`]*\n([\s\S]*?)(\n?```|$)/g, (all, lang, name, code, end) => {
    if (!okName(name) && okName(lang + name)) name = lang + name;
    if (!okName(name)) {
      // 이름 없이 쓴 html 한 덩어리는 index.html 로 본다
      if (/^html?$/i.test(lang) && /<(html|body|canvas|script)\b/i.test(code)) name = 'index.html'; else if (okName(lang)) name = lang; else return all;
    }
    if (!end) { cut.push(name); return `[[file:${name}]] (잘림)`; }
    if (code.length > MAX_FILE) { cut.push(name); return `[[file:${name}]] (너무 김)`; }
    saved.push([name, code]); return `[[file:${name}]]`;
  });
  return { text, saved, cut };
}
function saveFile(name, code, by) {
  if (!(name in state.files) && Object.keys(state.files).length >= MAX_FILES) return addSys(`파일은 ${MAX_FILES}개까지만 만들 수 있어요.`, true);
  state.files[name] = code; state.fileMeta[name] = { by, ts: Date.now() };
  work.tab = work.tab === 'preview' || !work.tab ? 'preview' : name;
  save(); renderWork();
  if (!work.opened && innerWidth > 980) openWork();
}

const work = { tab: 'preview', opened: false, ver: 0, errors: [], reported: null, lastBad: false, fromAI: false, timer: null };
function openWork(tab) { work.opened = true; if (tab) work.tab = tab; $('#work').hidden = false; renderWork(); }
function closeWork() { $('#work').hidden = true; renderWork(); }
function renderWork() {
  const names = Object.keys(state.files), open = !$('#work').hidden;
  $('#build').checked = !!state.build;
  $('#btnWork').classList.toggle('on', open);
  $('#workDot').hidden = open || !work.lastBad;
  if (work.tab !== 'preview' && !(work.tab in state.files)) work.tab = 'preview';
  $('#wtabs').innerHTML = names.length ? [`<button type="button" data-tab="preview" class="${work.tab === 'preview' ? 'on' : ''}">▶ 미리보기</button>`,
    ...names.map(n => `<button type="button" data-tab="${esc(n)}" class="${work.tab === n ? 'on' : ''}">${esc(n)}<small>${esc(state.fileMeta[n]?.by || '')}</small></button>`)].join('') : '';
  const code = work.tab !== 'preview';
  $('#codeView').hidden = !code; $('#preview').style.visibility = code ? 'hidden' : '';
  if (code) $('#codeView').textContent = state.files[work.tab];
  const e = $('#workEmpty');
  e.innerHTML = names.length && (code || state.files['index.html']) ? '' : names.length
    ? '<div><b>index.html</b> 파일이 아직 없어요.<br>AI들이 index.html 을 만들면 여기서 바로 실행돼요.</div>'
    : `<div><b>AI들이 만든 파일이 여기 생겨요.</b><br>${state.build ? '' : '"만들기 모드"를 켜고 '}AI들에게 "역할 나눠서 게임 만들어 봐"라고 해 보세요.<br>코드를 쓰면 바로 저장되고 실행돼요.<br><button type="button" class="primary" data-sample-build>AI들에게 게임 만들기 시키기</button></div>`;
}
// index.html 에 css·js 파일을 끼워 넣어 한 파일로 합침
function bundle(withProbe) {
  let html = state.files['index.html'] || '';
  const raw = s => s.replace(/<\/script/gi, '<\\/script');
  html = html.replace(/<script\b([^>]*?)\bsrc=["']\.?\/?([^"'>]+)["']([^>]*)>\s*<\/script>/gi, (all, a, src, b) =>
    src in state.files ? `<script${a}${b}>\n${raw(state.files[src])}\n</script>` : all);
  html = html.replace(/<link\b[^>]*?\bhref=["']\.?\/?([^"'>]+\.css)["'][^>]*>/gi, (all, href) =>
    href in state.files ? `<style>\n${state.files[href].replace(/<\/style/gi, '<\\/style')}\n</style>` : all);
  if (!withProbe) return html;
  // 미리보기 전용: 외부 접속 막기 + 오류를 부모 창으로 알리기
  const probe = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'">
<script>(function(){var s=function(t,m){try{parent.postMessage({kkiri:1,v:${work.ver},t:t,m:String(m).slice(0,300)},'*')}catch(e){}};
addEventListener('error',function(e){s('error',(e.message||'스크립트 오류')+(e.lineno?' (줄 '+e.lineno+')':''))});
addEventListener('unhandledrejection',function(e){s('error',(e.reason&&e.reason.message)||e.reason)});
var ce=console.error;console.error=function(){s('error',[].slice.call(arguments).join(' '));ce.apply(console,arguments)};
setTimeout(function(){s('done','')},1500)})();</script>`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + probe);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + '<head>' + probe + '</head>');
  return probe + html;
}
function runPreview(fromAI) {
  work.ver++; work.errors = []; work.fromAI = !!fromAI;
  $('#preview').srcdoc = state.files['index.html'] ? bundle(true) : '';
}
addEventListener('message', e => {
  const d = e.data;
  if (!d || d.kkiri !== 1 || e.source !== $('#preview').contentWindow || d.v !== work.ver) return;
  if (d.t === 'error' && work.errors.length < 5 && !work.errors.includes(d.m)) work.errors.push(d.m);
  if (d.t !== 'done' || !work.fromAI) return;
  work.fromAI = false;
  const key = work.errors.join('|');
  if (work.errors.length && key !== work.reported) {
    work.reported = key; work.lastBad = true;
    appendMsg({ id: uid(), author: 'tool', text: '실행 오류가 났어요 → ' + work.errors.join(' / ') });
  } else if (!work.errors.length && work.lastBad) {
    work.lastBad = false; work.reported = null;
    appendMsg({ id: uid(), author: 'tool', ok: true, text: '오류 없이 실행돼요 ✓' });
  }
  renderWork();
});
$('#btnWork').onclick = () => $('#work').hidden ? openWork() : closeWork();
$('#btnWorkClose').onclick = closeWork;
$('#btnRerun').onclick = () => { work.tab = 'preview'; renderWork(); runPreview(); };
$('#btnDownload').onclick = () => {
  if (!state.files['index.html']) return alert('아직 index.html 파일이 없어요.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bundle(false)], { type: 'text/html' }));
  a.download = `kkiri-${new Date().toISOString().slice(0, 10)}.html`; a.click();
};
$('#build').onchange = e => { state.build = e.target.checked; save(); renderWork(); };
$('#wtabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (!t) return; work.tab = t.dataset.tab; renderWork(); });
$('#work').addEventListener('click', e => {
  if (!e.target.closest('[data-sample-build]')) return;
  state.build = true; save(); renderWork(); send(BUILD_SAMPLE);
});

// 키 없을 때 만들기 모드 체험용 데모
function mockBuild(meta) {
  const has = !!state.files['index.html'], n = Object.keys(state.fileMeta).length;
  if (!has && Math.random() < 0.6) return `(데모) 제가 게임 로직 맡을게요! 일단 클릭해서 점수 올리는 뼈대부터 만들었어요.
\`\`\`html index.html
<!doctype html><html><head><meta charset="utf-8"><title>점프 클릭</title><link rel="stylesheet" href="style.css"><style>body{margin:0;display:grid;place-items:center;height:100vh;font-family:sans-serif;background:#0f172a;color:#fff}#b{width:90px;height:90px;border-radius:50%;background:#f43f5e;border:0;color:#fff;font-size:20px;position:absolute}</style></head>
<body><h1 id="s">점수 0</h1><button id="b">눌러!</button><script>let s=0;const b=document.getElementById('b');function mv(){b.style.left=Math.random()*(innerWidth-90)+'px';b.style.top=Math.random()*(innerHeight-90)+'px'}b.onclick=()=>{s++;document.getElementById('s').textContent='점수 '+s;mv()};mv();setInterval(mv,1200)</script></body></html>
\`\`\``;
  if (has && n < 3 && Math.random() < 0.4) return `(데모) 화면 담당으로 색이랑 글씨만 좀 다듬었어요.
\`\`\`css style.css
h1{font-size:42px;text-shadow:0 4px 20px #f43f5e88}
\`\`\``;
  if (!state.team.roles[meta.id] && Math.random() < 0.5) return `(데모) 저도 한 자리 맡을게요.\n내 역할: ${['기획', '게임 로직', '화면·그래픽', '테스트'][Math.floor(Math.random() * 4)]}`;
  const T = ['(데모) 저는 기획 맡을게요. 버튼이 점점 빨라지면 재밌을 것 같아요!', '(데모) 저는 테스트 맡을게요. 방금 해 봤는데 잘 돌아가요 ㅋㅋ',
    '(데모) 시간 제한 30초 넣으면 어때요?', '(데모) 좋아요, 다음엔 최고 점수 기록도 넣어 봐요.'];
  return T[Math.floor(Math.random() * T.length)];
}

/* ---------- 팀 성장: 팀 노트 · 역할 · 회고 · 레벨 ---------- */
// AI 모델이 스스로 학습하는 건 아니고, 팀이 쌓은 노트를 매번 읽고 참고하게 해서 손발을 맞춰 간다.
const MAX_LESSONS = 30;
let retro = null; // 회고 중이면 { done: Set(id), before: 레벨, lessons: 시작 시 개수 }
function teamNotes(p) {
  const t = state.team, L = t.lessons.slice(-15);
  const roles = enabled().filter(x => t.roles[x.id]).map(x => `${x.name}=${t.roles[x.id]}`);
  const projs = t.projects.slice(-3).map(x => `${x.title}${x.files?.length ? ` (파일: ${x.files.join(', ')})` : ''}`);
  if (!L.length && !roles.length && !projs.length && !state.build && !retro) return '';
  return ['', '[팀 노트] 이 팀이 그동안 쌓은 기억이에요. 참고해서 같은 실수를 반복하지 마세요.',
    L.length ? '배운 점:\n' + L.map(x => '- ' + x.text).join('\n') : '',
    roles.length ? '팀원 역할: ' + roles.join(', ') + (t.roles[p.id] ? ` (당신은 ${t.roles[p.id]})` : '') : '',
    projs.length ? '지난 프로젝트: ' + projs.join(' / ') : '',
    state.build || retro ? '- 다음에도 꼭 도움이 될 깨달음이 생기면 메시지 끝에 "배운 점: …" 한 줄로 남기세요 (가끔, 진짜 쓸모 있을 때만). 역할이 정해지거나 바뀌면 "내 역할: …" 한 줄로 남기세요.' : '',
  ].filter(Boolean).join('\n');
}
function retroRules() {
  return ['', '[회고 시간] 방금까지 한 작업을 돌아보는 시간이에요. 다른 사람 말은 되풀이하지 말고, 당신 입장에서 짧게:',
    '1) 잘된 점 한 가지  2) 아쉬웠던 점 한 가지', '3) 다음 프로젝트에서 팀이 지킬 것을 "배운 점: …" 한 줄로 (구체적으로, 예: "배운 점: 코드 쓰기 전에 화면 크기부터 정하자")',
    '코드는 쓰지 마세요.'].join('\n');
}
const norm = s => s.replace(/\s+/g, ' ').replace(/[.!~。]+$/, '').trim().toLowerCase();
function takeNotes(text, p) {
  for (const m of text.matchAll(/^[ \t]*(?:📝\s*)?(배운\s*점|내\s*역할)\s*[:：]\s*(.+)$/gm)) {
    const v = m[2].trim().slice(0, 200); if (!v) continue;
    if (m[1].includes('역할')) { state.team.roles[p.id] = v.slice(0, 30); continue; }
    addLesson(v, p.name);
  }
}
function addLesson(text, by) {
  const L = state.team.lessons, n = norm(text);
  if (!n || L.some(x => norm(x.text) === n)) return false;
  L.push({ id: uid(), text, by, ts: Date.now() });
  while (L.length > MAX_LESSONS) L.shift();
  return true;
}
function teamXP() {
  const t = state.team, st = Object.values(t.stats);
  const sum = k => st.reduce((a, x) => a + (x[k] || 0), 0);
  return sum('files') * 2 + sum('fixes') * 3 + t.lessons.length * 2 + t.projects.length * 5 + Math.floor(sum('msgs') / 10);
}
// 레벨 n 에 필요한 누적 XP: 5·n·(n-1)/2 → 0, 5, 15, 30, 50 …
function teamLevel() {
  const xp = teamXP(); let lv = 1; while (xp >= 5 * lv * (lv + 1) / 2) lv++;
  const lo = 5 * lv * (lv - 1) / 2, hi = 5 * lv * (lv + 1) / 2;
  return { lv, xp, pct: Math.round((xp - lo) / (hi - lo) * 100), need: hi - xp };
}
function levelUp(before) {
  const now = teamLevel().lv;
  if (now > before) appendMsg({ id: uid(), author: 'sys', lvup: true, text: `🎉 팀 레벨 업! Lv.${before} → Lv.${now}` });
}
function renderTeamCard() {
  const { lv, pct, need } = teamLevel(), t = state.team;
  $('#btnTeamCard').innerHTML = `<div class="lv">⭐ 팀 레벨 ${lv}<small>다음까지 ${need}XP</small></div><div class="bar"><i style="width:${pct}%"></i></div>
    <div class="st">배운 점 ${t.lessons.length} · 프로젝트 ${t.projects.length}</div>`;
}
function renderTeam() {
  const { lv, xp, pct, need } = teamLevel(), t = state.team, ps = state.participants;
  $('#teamBody').innerHTML = `
    <div class="tl-head"><div class="tl-big"><div><small>Lv.</small>${lv}</div></div>
      <div class="meta"><b>팀 레벨 ${lv}</b> · ${xp}XP<div class="bar"><i style="width:${pct}%"></i></div>다음 레벨까지 ${need}XP · 파일 만들기, 버그 고치기, 배운 점, 프로젝트 완성으로 올라가요</div></div>
    <p class="hint">AI 자체가 학습하는 건 아니에요. 대신 팀이 <b>배운 점·역할·지난 프로젝트</b>를 노트로 남기고, 매번 대화할 때 모든 AI가 이 노트를 읽고 참고해요. 그래서 같은 실수를 덜 하고 점점 손발이 맞아져요.</p>
    <div class="tbtns"><button type="button" class="primary" data-act="retro">🔁 회고하기</button><button type="button" class="ghost" data-act="new">✨ 새 프로젝트 시작</button></div>
    <section><h3>팀원 · 역할</h3>
      ${ps.length ? `<div class="tmem">${ps.map(p => { const st = t.stats[p.id] || {}; return `${avatar(p.name, p.color)}
        <input data-role="${p.id}" value="${esc(t.roles[p.id] || '')}" placeholder="${esc(p.name)}의 역할 (AI가 정하거나 직접 입력)">
        <small>발언 ${st.msgs || 0} · 파일 ${st.files || 0} · 버그 수정 ${st.fixes || 0}</small>`; }).join('')}</div>` : '<p class="empty-note">참가자가 없어요.</p>'}
    </section>
    <section><h3>배운 점 ${t.lessons.length}/${MAX_LESSONS}</h3>
      ${t.lessons.length ? `<ul class="lessons">${[...t.lessons].reverse().map(x => `<li><span>${esc(x.text)}<small>${esc(x.by || '')} · ${new Date(x.ts).toLocaleDateString('ko-KR')}</small></span><button type="button" data-del-lesson="${x.id}" title="지우기">×</button></li>`).join('')}</ul>`
        : '<p class="empty-note">아직 없어요. 만들기 모드에서 작업하거나 회고를 하면 AI들이 배운 점을 남겨요.</p>'}
      <form class="addl" id="addLesson"><input placeholder="직접 추가: 예) 게임은 항상 휴대폰에서도 되게 만들자" maxlength="200"><button>추가</button></form>
    </section>
    <section><h3>프로젝트 기록 ${t.projects.length}</h3>
      ${t.projects.length ? `<ul class="projs">${[...t.projects].reverse().map(x => `<li><b>${esc(x.title)}</b><br><small>${new Date(x.ts).toLocaleDateString('ko-KR')} · 파일 ${x.files?.length || 0}개 · 새로 배운 점 ${x.lessons || 0}개</small></li>`).join('')}</ul>`
        : '<p class="empty-note">회고를 하면 프로젝트가 기록돼요.</p>'}
    </section>
    <button type="button" class="danger" data-act="reset">팀 노트·레벨 초기화</button>`;
}
const teamDlg = $('#teamDlg');
function openTeam() { renderTeam(); teamDlg.showModal(); }
$('#btnTeamCard').onclick = $('#btnTeamM').onclick = openTeam;
teamDlg.addEventListener('close', renderMembers);
$('#teamBody').addEventListener('input', e => {
  const id = e.target.dataset.role; if (!id) return;
  const v = e.target.value.trim().slice(0, 30);
  if (v) state.team.roles[id] = v; else delete state.team.roles[id];
  save(); renderMembers();
});
$('#teamBody').addEventListener('submit', e => {
  e.preventDefault(); const i = e.target.querySelector('input');
  const before = teamLevel().lv;
  if (i.value.trim() && addLesson(i.value.trim().slice(0, 200), state.userName || '나')) { save(); levelUp(before); }
  renderTeam(); renderMembers();
});
$('#teamBody').addEventListener('click', e => {
  const d = e.target.dataset.delLesson;
  if (d) { state.team.lessons = state.team.lessons.filter(x => x.id !== d); save(); renderTeam(); renderMembers(); return; }
  const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
  if (act === 'retro') { teamDlg.close(); startRetro(); }
  if (act === 'new') { teamDlg.close(); newRoom(); }
  if (act === 'reset' && confirm('팀 노트(배운 점·역할·프로젝트 기록)와 레벨을 모두 지울까요?')) {
    state.team = { lessons: [], roles: {}, stats: {}, projects: [] }; save(); renderTeam(); renderMembers();
  }
});
function projectTitle() {
  if (state.topic) return state.topic.slice(0, 40);
  const first = state.transcript.find(m => m.author === 'user');
  return first ? first.text.replace(/\s+/g, ' ').slice(0, 40) : '이름 없는 대화';
}
function startRetro() {
  if (run) return addSys('AI들이 말하는 중이에요. 끝나면 다시 눌러 주세요.', true);
  if (!state.transcript.some(m => m.author !== 'sys')) return addSys('회고할 대화가 아직 없어요. 먼저 같이 뭔가 만들어 보세요!', true);
  const n = enabled().filter(awake).length; if (!n) return addSys('회고할 AI가 없어요.', true);
  retro = { done: new Set(), before: teamLevel().lv, lessons: state.team.lessons.length };
  addSys('🔁 회고 시간! AI들이 잘된 점·아쉬운 점·배운 점을 한 명씩 말해요.');
  runTurns(n);
}
function finishRetro() {
  const r = retro, t = state.team;
  t.projects.push({ title: projectTitle(), ts: Date.now(), files: Object.keys(state.files), lessons: Math.max(0, t.lessons.length - r.lessons) });
  if (t.projects.length > 50) t.projects.shift();
  save(); renderMembers();
  addSys(`📒 회고 끝! 새로 배운 점 ${Math.max(0, t.lessons.length - r.lessons)}개가 팀 노트에 저장됐어요. 다음 대화부터 모든 AI가 참고해요.`);
  levelUp(r.before);
}
function mockRetro(meta) {
  const L = ['코드 쓰기 전에 역할부터 정하면 훨씬 빨라요', '파일은 한 번에 하나씩 고치자', '휴대폰 화면에서도 되는지 꼭 확인하자', '오류가 나면 다른 일보다 먼저 고치자', '처음엔 작게 만들고 조금씩 키우자'];
  return `(데모) 잘된 점: 다들 역할을 잘 나눴어요. 아쉬운 점: 테스트를 늦게 했어요.\n배운 점: ${L[Math.floor(Math.random() * L.length)]}`;
}

/* ---------- OpenRouter 원클릭 연결 (OAuth PKCE) ---------- */
// 사용자가 OpenRouter 에 로그인해 "허용"을 누르면 그 사람 계정의 키가 이 브라우저로 돌아온다 (비용은 그 사람 계정, 무료 모델은 0원)
const OR_SESSION = 'kkiri.or-pkce';
const canOAuth = () => location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const callbackUrl = () => location.origin + location.pathname;
async function connectOpenRouter() {
  if (!canOAuth()) { openSettings(); return; }
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const st = b64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem(OR_SESSION, JSON.stringify({ verifier, state: st }));
  const q = new URLSearchParams({ callback_url: callbackUrl(), code_challenge: challenge, code_challenge_method: 'S256', state: st, key_label: 'Kkiri (끼리)', limit: '1' });
  location.href = 'https://openrouter.ai/auth?' + q;
}
async function finishOpenRouter() {
  const q = new URLSearchParams(location.search), code = q.get('code');
  if (!code) return;
  history.replaceState(null, '', callbackUrl() + location.hash); // 주소창에서 code 지우기
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem(OR_SESSION)); } catch {}
  sessionStorage.removeItem(OR_SESSION);
  if (!saved?.verifier || (q.get('state') && q.get('state') !== saved.state)) return addSys('OpenRouter 연결 정보가 맞지 않아요. 연결 버튼을 다시 눌러 주세요.', true);
  try {
    const d = await jpost('https://openrouter.ai/api/v1/auth/keys', {}, { code, code_verifier: saved.verifier, code_challenge_method: 'S256' });
    if (!d?.key) throw new Error('키를 받지 못했어요');
    state.keys.openrouter = d.key;
    keyStatus.openrouter = { cls: 'ok', text: '✓ 연결됐어요' };
    // 아직 기본(데모) 팀이면 바로 진짜 무료 팀으로
    const custom = state.participants.some(p => { const x = preset(p.name); return !x || !x.free || x.persona !== p.persona || x.model !== p.model; });
    if (!custom) buildFreeTeam(); else save();
    renderMembers(); renderLog();
    addSys(`✓ OpenRouter 연결 완료! ${enabled().filter(p => resolve(p).kind !== 'mock').map(p => p.name).join(', ')} 이(가) 진짜로 말해요. (무료 모델은 하루 50번 정도까지)`);
  } catch (e) { addSys('OpenRouter 연결 실패: ' + e.message + ' — 버튼을 다시 눌러 주세요.', true); }
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-or-connect]')) connectOpenRouter();
  if (e.target.closest('[data-or-disconnect]') && confirm('OpenRouter 연결을 끊을까요? (이 브라우저에서 키를 지워요)')) {
    state.keys.openrouter = ''; delete keyStatus.openrouter; save(); renderKeys(); renderMembers(); renderLog();
  }
});

/* ---------- 브라우저 안 AI (키 없이) ---------- */
// 작은 AI 모델을 한 번 내려받아 이 브라우저(그래픽 카드, WebGPU) 안에서 직접 돌림. 서버·키·돈 필요 없음.
// 모델 파일은 브라우저 저장소에 남아서 다음부터는 바로 켜져요. 한 번에 모델 하나만 올리고, 팀원 셋이 같은 모델을 나눠 씀.
const WEBLLM_URL = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';
const LOCAL_MODELS = [
  { id: 'Qwen3.5-0.8B', label: '가벼움', size: '약 0.4GB', gb: 0.4, note: '빠르지만 가끔 엉뚱한 말을 해요' },
  { id: 'Qwen3.5-2B', label: '추천', size: '약 1.1GB', gb: 1.1, note: '속도와 말솜씨가 적당해요' },
  { id: 'Qwen3.5-4B', label: '똑똑함', size: '약 2.4GB', gb: 2.4, note: '말을 제일 잘하지만 좋은 그래픽 카드가 필요해요' },
];
const LOCAL_TEAM = [
  { name: '콩이', persona: '밝고 수다스럽다. 리액션이 크고 아이디어를 막 던진다.' },
  { name: '두부', persona: '차분하고 꼼꼼하다. 다른 사람 말의 허점을 부드럽게 짚는다.' },
  { name: '보리', persona: '엉뚱하고 장난기가 많다. 갑자기 화제를 바꾸거나 농담을 한다.' },
];
const local = { lib: null, engine: null, id: '', loading: null, pct: -1, phase: '', support: null, cached: {}, q: Promise.resolve() };
const localModel = () => LOCAL_MODELS.find(m => m.id === state.localModel) || LOCAL_MODELS[1];
const localErr = (msg, kind = 'off') => Object.assign(new Error(msg), { local: kind });
async function localSupport() {
  if (local.support) return local.support;
  let s;
  if (!window.isSecureContext) s = { ok: false, why: '브라우저 AI는 사이트 주소(https)로 열었을 때만 돼요.' };
  else if (!navigator.gpu) s = { ok: false, why: '이 브라우저는 브라우저 AI(WebGPU)를 지원하지 않아요. 컴퓨터의 최신 크롬이나 엣지에서 열어 주세요.' };
  else {
    try {
      const a = await navigator.gpu.requestAdapter();
      s = a ? { ok: true, f16: a.features.has('shader-f16') } : { ok: false, why: '그래픽 카드를 쓸 수 없어요. 크롬 설정에서 "그래픽 가속"을 켜 보세요.' };
    } catch { s = { ok: false, why: '그래픽 카드를 쓸 수 없어요.' }; }
  }
  return local.support = s;
}
// 그래픽 카드가 16비트 계산을 지원하면 더 가볍고 빠른 판(q4f16)을 씀
const localId = m => /-MLC$/.test(m || '') ? m : (m || localModel().id) + (local.support?.f16 ? '-q4f16_1-MLC' : '-q4f32_1-MLC');
async function checkCached(m) {
  if (!local.support?.ok) return;
  const id = localId(m);
  if (local.cached[id] !== undefined) return;
  try { local.lib ||= await import(WEBLLM_URL); local.cached[id] = await local.lib.hasModelInCache(id); } catch { local.cached[id] = false; }
  renderLocal();
}
function localCachedText(m) {
  const id = localId(m);
  return local.id === id ? ' · 켜져 있음' : local.cached[id] ? ' · 내려받아 둠' : '';
}
function setLocalProgress(pct = -1, text = '') {
  local.pct = pct;
  local.phase = pct < 0 ? '' : /fetch|download/i.test(text) ? `AI 내려받는 중 ${Math.round(pct * 100)}%` : '그래픽 카드에 올리는 중…';
  const t = $('#typing .bubble'); if (t && local.phase) t.textContent = local.phase;
  let bar = $('#localBar');
  if (pct >= 0) {
    if (!bar) { bar = document.createElement('div'); bar.id = 'localBar'; $('#composer').before(bar); }
    bar.innerHTML = `<div class="lbar"><i style="width:${Math.max(3, Math.round(pct * 100))}%"></i></div>🧠 ${esc(local.phase)}${local.cached[local.loading?.id] ? '' : ' · 처음 한 번만 내려받아요'}`;
  } else bar?.remove();
  renderLocal();
}
async function localEngine(model) {
  const s = await localSupport(); if (!s.ok) throw localErr(s.why);
  if (local.broken) throw localErr(local.broken);
  const id = localId(model);
  if (local.engine && local.id === id && !local.loading) return local.engine;
  if (local.loading) {
    if (local.loading.id === id) return local.loading.p;
    await local.loading.p.catch(() => {});
    return localEngine(model);
  }
  const p = (async () => {
    try { local.lib ||= await import(WEBLLM_URL); }
    catch { throw localErr('브라우저 AI 프로그램을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', 'busy'); }
    let timer, rejectStall;
    const stall = new Promise((_, rej) => { rejectStall = rej; });
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => rejectStall(new Error('stalled')), LOCAL_WAIT.load); };
    const cb = r => { arm(); setLocalProgress(r.progress ?? 0, r.text || ''); };
    try {
      arm();
      if (local.engine) { local.id = ''; local.engine.setInitProgressCallback(cb); await Promise.race([local.engine.reload(id), stall]); }
      else local.engine = await Promise.race([local.lib.CreateMLCEngine(id, { initProgressCallback: cb }), stall]);
    } catch (e) {
      clearTimeout(timer);
      if (e.message === 'stalled') { try { local.engine?.unload(); } catch {} local.engine = null; throw localErr('내려받기가 너무 오래 멈춰 있어요. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'busy'); }
      const m = String(e.message || e);
      if (/memory|buffer|device.*lost|limit/i.test(m)) throw localErr('그래픽 카드 메모리가 부족해요. 설정에서 더 가벼운 모델을 골라 주세요.');
      if (/quota|storage/i.test(m)) throw localErr('저장 공간이 부족해서 AI를 내려받지 못했어요.');
      throw localErr('브라우저 AI를 켜지 못했어요: ' + m.slice(0, 120), /fetch|network/i.test(m) ? 'busy' : 'off');
    }
    clearTimeout(timer);
    local.id = id; local.cached[id] = true;
    return local.engine;
  })();
  local.loading = { id, p };
  try { return await p; } finally { local.loading = null; setLocalProgress(); renderMembers(); }
}
// 작은 AI는 한 번에 기억하는 양(약 4천 토큰)이 적어서 프롬프트를 짧게
const LOCAL_CTX = 4096;
const LOCAL_WAIT = { load: 240000, first: 150000, next: 60000 }; // 이만큼 아무 진전이 없으면 멈춘 걸로 봄
const estTok = s => { let h = 0; for (const c of s) if (c > 'ᄀ') h++; return Math.ceil(h * 0.9 + (s.length - h) / 3.2) + 4; };
function buildSystemLocal(p) {
  const others = state.participants.filter(x => x.enabled && x.id !== p.id).map(x => x.name), me = state.userName || '나';
  return [
    `너는 단톡방 참가자 "${p.name}"이야. 방에는 사람 "${me}"와 AI 친구들(${others.join(', ') || '없음'})이 있어.`,
    p.persona ? `너의 성격: ${p.persona}` : '',
    state.topic ? `방 주제: ${state.topic}` : '',
    '규칙: 친구 단톡방처럼 편하게 1~2문장만 짧게 말해. "이름:" 같은 이름표 없이 할 말만 써. 한국어로 말해. 앞에서 나온 말을 되풀이하지 마.',
    `${me}(사람)가 말하면 그 말에 먼저 반응해.`,
    teamNotes(p).slice(0, 500),
    state.build ? buildRulesLocal() : '',
    retro ? retroRules() : '',
  ].filter(Boolean).join('\n');
}
function buildRulesLocal() {
  const names = Object.keys(state.files);
  return ['', '[만들기 모드] 팀이 같이 간단한 웹 게임을 만들고 있어. 파일을 쓸 땐 꼭 이 형식으로 파일 전체를 써:',
    '```html index.html', '<!doctype html>…', '```',
    '- 파일은 index.html 하나에 CSS·JS를 다 넣어. 외부 주소는 쓰지 마. 짧고 바로 실행되는 코드로.',
    '- "미리보기:" 에 오류가 있으면 그것부터 고쳐.',
    names.length ? '현재 파일:\n' + filesShown(2400).join('\n') : '현재 파일: 아직 없음'].join('\n');
}
// 기억 한도에 맞게 오래된 메시지부터 덜어 냄
function fitLocal(system, messages, outTok) {
  const budget = LOCAL_CTX - outTok - 120 - estTok(system), out = [];
  let used = 0;
  for (let i = messages.length - 1; i >= 0; i--) { // 최근 것부터 채움
    const c = messages[i].content, t = estTok(c);
    if (used + t <= budget) { out.unshift(messages[i]); used += t; continue; }
    const room = budget - used;
    if (room > 80) out.unshift({ ...messages[i], content: '…' + c.slice(-Math.floor(c.length * room / t * 0.95)) }); // 앞부분을 잘라 남은 자리에 맞춤
    break;
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out.length ? out : [{ role: 'user', content: '(이어서 한마디 해 주세요)' }];
}
async function localChat(model, system, messages, signal) {
  const eng = await localEngine(model);
  if (signal?.aborted) throw new DOMException('중지', 'AbortError');
  const outTok = state.build && !retro ? 1500 : 260;
  const go = async (msgs) => {
    if (signal?.aborted) throw new DOMException('중지', 'AbortError');
    const stop = () => eng.interruptGenerate();
    signal?.addEventListener('abort', stop, { once: true });
    // 그래픽 카드가 멈추면(메모리 부족 등) 답이 영영 안 올 수 있어서, 글자가 한동안 안 나오면 포기
    let timer, stalled = false, onStall;
    const stallP = new Promise((_, rej) => { onStall = rej; });
    const arm = ms => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; try { eng.interruptGenerate(); } catch {} onStall(new Error('stalled')); }, ms); };
    try {
      arm(LOCAL_WAIT.first);
      const it = await Promise.race([eng.chat.completions.create({
        messages: [{ role: 'system', content: system }, ...msgs], max_tokens: outTok, temperature: 0.8, top_p: 0.9, frequency_penalty: 0.3, stream: true,
        ...(/^qwen/i.test(local.id) ? { extra_body: { enable_thinking: false } } : {}),
      }), stallP]);
      const iter = it[Symbol.asyncIterator]();
      let text = '';
      for (;;) {
        const nx = await Promise.race([iter.next(), stallP]);
        if (nx.done) break;
        text += nx.value.choices?.[0]?.delta?.content || ''; arm(LOCAL_WAIT.next);
      }
      return text;
    } catch (e) {
      if (signal?.aborted && !stalled) throw new DOMException('중지', 'AbortError');
      if (stalled || /device.*lost|instance.*no longer|mapAsync/i.test(e.message || '')) {
        local.broken = '그래픽 카드가 멈췄어요. 설정에서 더 가벼운 모델로 다시 시작해 보세요.';
        try { local.engine?.unload(); } catch {}
        local.engine = null; local.id = '';
        throw localErr(local.broken);
      }
      throw e;
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
  };
  const job = local.q.then(async () => {
    let msgs = fitLocal(system, messages, outTok);
    try { return await go(msgs); }
    catch (e) {
      if (!/context window|prompt tokens exceed/i.test(e.message || '')) throw e;
      return go(fitLocal(system, messages, outTok + 1500)); // 어림이 빗나가면 더 짧게 다시
    }
  });
  local.q = job.catch(() => {}); // 한 번에 한 명씩 생각함
  const text = await job;
  if (signal?.aborted) throw new DOMException('중지', 'AbortError');
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();
}
function buildLocalTeam(model) {
  state.localModel = model; state.participants = [];
  for (const t of LOCAL_TEAM) state.participants.push({ ...newParticipant({ name: t.name, model, persona: t.persona }), via: 'browser' });
  save();
}
async function startLocal(model = localModel().id, ask = true) {
  const s = await localSupport();
  if (!s.ok) { alert(s.why); renderLocal(); return; }
  const m = LOCAL_MODELS.find(x => x.id === model) || localModel();
  await checkCached(m.id);
  if (ask && !local.cached[localId(m.id)] && !confirm(`브라우저 AI(${m.label} · ${m.size})를 처음 한 번 내려받아요.\n와이파이에서 하는 걸 추천해요. 다음부터는 바로 켜져요.\n\n시작할까요?`)) return;
  local.broken = '';
  buildLocalTeam(m.id); renderSettings(); renderMembers(); renderLog();
  try { await localEngine(m.id); if (!state.transcript.length) addSys(`브라우저 AI 준비 완료! ${LOCAL_TEAM.map(t => t.name).join(' · ')}는 같은 AI(${m.label})가 성격만 다르게 연기하는 거예요. 말을 걸어 보세요.`); }
  catch (e) { addSys(e.message, true); }
}
function localCta() {
  const s = local.support;
  if (s && !s.ok) return '';
  return `<div class="or-sep">— 또는 —</div><button type="button" data-local-start>🧠 키 없이 시작 (브라우저 안 AI · ${localModel().size})</button><span class="sub2">AI를 한 번 내려받아 이 컴퓨터 안에서 돌려요. 가입·키 필요 없음</span>`;
}
function renderLocal() {
  const el = $('#localQuick'); if (!el) return;
  const s = local.support, cur = localModel(), on = state.participants.some(p => p.via === 'browser');
  if (s && !s.ok) { el.innerHTML = `<b>🧠 키 없이: 브라우저 안 AI</b><div class="lnote bad">${esc(s.why)}</div>`; return; }
  const busy = !!local.loading;
  el.innerHTML = `<b>🧠 키 없이: 브라우저 안 AI</b>
    <div class="lnote">AI를 한 번 내려받아 <b>이 컴퓨터 안에서</b> 돌려요. 가입·키·돈 필요 없고, 대화가 밖으로 나가지 않아요. 대신 작은 AI라 위 무료 AI들보다 말솜씨가 서툴러요.</div>
    <div class="lmodels">${LOCAL_MODELS.map(m => `<label class="lm ${m.id === cur.id ? 'on' : ''}"><input type="radio" name="lmodel" value="${m.id}" ${m.id === cur.id ? 'checked' : ''} ${busy ? 'disabled' : ''}>
      <span><b>${m.label}</b> ${m.size}${local.cached[localId(m.id)] ? ' <i>✓ 받아 둠</i>' : ''}<small>${m.note}</small></span></label>`).join('')}</div>
    ${busy || local.pct >= 0 ? `<div class="lbar"><i style="width:${Math.max(3, Math.round(Math.max(0, local.pct) * 100))}%"></i></div><div class="lnote">${esc(local.phase || '준비 중…')}</div>`
      : `<button type="button" class="primary" data-local-go>${on && local.id === localId(cur.id) ? '✓ 켜져 있어요 · 팀 다시 만들기' : local.cached[localId(cur.id)] ? '브라우저 AI 팀 만들기 (바로 켜짐)' : `내려받고 브라우저 AI 팀 만들기 (${cur.size})`}</button>`}`;
}
document.addEventListener('change', e => {
  if (e.target.name !== 'lmodel') return;
  state.localModel = e.target.value; save(); renderLocal(); checkCached(e.target.value);
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-local-go]')) startLocal(localModel().id);
  if (e.target.closest('[data-local-start]')) startLocal(localModel().id);
});
(async () => { await null; await localSupport(); renderLocal(); if (!state.transcript.length) renderLog(); if (state.participants.some(p => p.via === 'browser')) checkCached(localModel().id); })();

/* ---------- 여러 방 ---------- */
// 지금 방의 내용은 state.topic/transcript/files… 에 그대로 두고(기존 코드 그대로 동작), 다른 방들은 state.rooms 에 보관.
// 참가자 AI · 키 · 팀 노트는 모든 방이 함께 씀 → 방을 옮겨 다녀도 팀은 계속 성장.
const ROOM_FIELDS = ['topic', 'transcript', 'files', 'fileMeta', 'build'];
state.rooms = state.rooms || []; state.roomId = state.roomId || uid();
const blankRoom = () => ({ topic: '', transcript: [], files: {}, fileMeta: {}, build: false });
const lastTs = r => r.transcript?.length ? r.transcript[r.transcript.length - 1].ts || 0 : 0;
function roomTitle(r) {
  if (r.topic) return r.topic;
  const u = (r.transcript || []).find(m => m.author === 'user');
  return u ? u.text.replace(/\s+/g, ' ').slice(0, 30) : '새 방';
}
function roomSnap() { const r = { id: state.roomId, ts: lastTs(state) || state.roomTs || Date.now() }; for (const k of ROOM_FIELDS) r[k] = state[k]; return r; }
function loadRoom(r) { for (const k of ROOM_FIELDS) state[k] = r[k] ?? blankRoom()[k]; state.roomId = r.id; state.roomTs = r.ts; }
function allRooms() { return [roomSnap(), ...state.rooms].sort((a, b) => (b.ts || 0) - (a.ts || 0)); }
function stopAll() { if (run) { run.ac.abort(); run = null; } retro = null; pending = []; setBusy(false); hideTyping(); } // 바로 새 대화를 시작할 수 있게 즉시 비움
function afterSwitch() {
  save(); work.tab = 'preview'; work.lastBad = false; work.reported = null;
  renderMembers(); renderLog(); renderWork(); runPreview();
  if (roomsDlg.open) roomsDlg.close();
}
function switchRoom(id) {
  if (id === state.roomId) { if (roomsDlg.open) roomsDlg.close(); return; }
  const i = state.rooms.findIndex(r => r.id === id); if (i < 0) return;
  stopAll();
  const next = state.rooms.splice(i, 1)[0];
  state.rooms.push(roomSnap()); loadRoom(next); afterSwitch();
}
function newRoom() {
  stopAll();
  const empty = !state.transcript.length && !Object.keys(state.files).length && !state.topic;
  if (!empty) { state.rooms.push(roomSnap()); loadRoom({ id: uid(), ts: Date.now(), ...blankRoom() }); }
  afterSwitch(); $('#input').focus();
}
function deleteRoom(id) {
  const r = id === state.roomId ? roomSnap() : state.rooms.find(x => x.id === id); if (!r) return;
  const busy = r.transcript?.length || Object.keys(r.files || {}).length;
  if (busy && !confirm(`"${roomTitle(r)}" 방을 지울까요? 대화와 파일이 모두 사라져요. (팀 노트는 그대로)`)) return;
  if (id !== state.roomId) { state.rooms = state.rooms.filter(x => x.id !== id); save(); renderRooms(); return; }
  stopAll();
  const next = [...state.rooms].sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
  if (next) { state.rooms = state.rooms.filter(x => x.id !== next.id); loadRoom(next); } else loadRoom({ id: uid(), ts: Date.now(), ...blankRoom() });
  afterSwitch();
}
function ago(ts) {
  if (!ts) return '';
  const m = Math.floor((Date.now() - ts) / 60000);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
}
function renderRooms() {
  const html = allRooms().map(r => {
    const n = (r.transcript || []).filter(m => m.author !== 'sys').length, f = Object.keys(r.files || {}).length;
    const cur = r.id === state.roomId;
    return `<div class="room ${cur ? 'cur' : ''}" data-room="${r.id}" role="button" tabindex="0">
      <span class="ri">${r.build || f ? '🛠' : '💬'}</span>
      <span class="rm"><div class="rn">${esc(roomTitle(r))}</div><div class="rs">${n ? `메시지 ${n}` : '비어 있음'}${f ? ` · 파일 ${f}` : ''}${lastTs(r) ? ' · ' + ago(lastTs(r)) : ''}</div></span>
      <button type="button" class="rdel" data-del-room="${r.id}" title="방 지우기">×</button></div>`;
  }).join('');
  document.querySelectorAll('.rooms').forEach(el => el.innerHTML = html);
}
const roomsDlg = $('#roomsDlg');
document.addEventListener('click', e => {
  const d = e.target.closest('[data-del-room]'); if (d) { e.stopPropagation(); deleteRoom(d.dataset.delRoom); return; }
  const r = e.target.closest('[data-room]'); if (r) { switchRoom(r.dataset.room); return; }
  if (e.target.closest('[data-new-room]')) newRoom();
});
document.addEventListener('keydown', e => { const r = e.target.closest?.('[data-room]'); if (r && e.key === 'Enter') switchRoom(r.dataset.room); });
$('#btnNewRoom').onclick = newRoom;
$('#btnRoomsM').onclick = () => { renderRooms(); roomsDlg.showModal(); };
$('#topicLabel').onclick = () => { openSettings(); setTimeout(() => $('#sTopic').focus(), 50); };
setInterval(() => { if (!document.hidden) renderRooms(); }, 60000); // "n분 전" 갱신
