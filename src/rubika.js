const cfg = require('./config');
const BASE = `${cfg.rubikaBase}/${cfg.token}`;

async function call(method, data = {}) {
  try {
    const r = await fetch(`${BASE}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(25000),
    });
    const j = await r.json().catch(() => ({}));
    if (j.status && j.status !== 'OK') console.error(`[rubika] ${method}:`, JSON.stringify(j));
    return j;
  } catch (e) {
    console.error(`[rubika] ${method} network error:`, e.cause?.code || e.message);
    return { status: 'ERROR', error: e.message };
  }
}

const kb = (rows) => ({
  rows: rows.map((r) => ({ buttons: r.map((t) => ({ id: t, type: 'Simple', button_text: t })) })),
  resize_keyboard: true, on_time_keyboard: false,
});

// ---------- متن غنی: مونو (قابل کپی)، نقل‌قول، برجسته ----------
const seg = (t) => (s) => ({ t, s: String(s) });
const mono = seg('Mono'), quote = seg('Quote'), bold = seg('Bold'), pre = seg('Pre');
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function render(content) {
  const flat = (Array.isArray(content) ? content.flat(Infinity) : [content]).map((x) =>
    typeof x === 'object' && x && 's' in x ? { t: x.t || null, s: String(x.s ?? '') } : { t: null, s: String(x ?? '') },
  );
  const mode = cfg.richMode;
  const len = (x) => (cfg.metaIndex === 'utf16' ? x.length : [...x].length);
  if (mode === 'plain' || !flat.some((x) => x.t)) return { text: flat.map((x) => x.s).join('').slice(0, 4000) };
  if (mode === 'html') {
    const tag = { Mono: 'code', Quote: 'blockquote', Bold: 'b', Pre: 'pre' };
    return { text: flat.map((x) => (x.t ? `<${tag[x.t]}>${esc(x.s)}</${tag[x.t]}>` : esc(x.s))).join(''), parse_mode: 'HTML' };
  }
  if (mode === 'markdown') {
    const md = { Mono: (v) => '`' + v + '`', Bold: (v) => '**' + v + '**', Pre: (v) => '```' + v + '```', Quote: (v) => v.split('\n').map((l) => '> ' + l).join('\n') };
    return { text: flat.map((x) => (x.t ? md[x.t](x.s) : x.s)).join(''), parse_mode: 'Markdown' };
  }
  let text = '';
  let lastEnd = 0;
  const parts = [];
  for (const x of flat) {
    if (!x.s) continue;
    const start = len(text);
    const segLen = len(x.s);
    if (x.t && segLen > 0 && start >= lastEnd) {
      parts.push({ type: x.t, from_index: start, length: segLen });
      lastEnd = start + segLen;
    }
    text += x.s;
  }
  return parts.length ? { text, metadata: { meta_data_parts: parts } } : { text };
}

async function send(chat_id, content, rows) {
  const body = { chat_id, ...render(content) };
  if (rows) { body.chat_keypad = kb(rows); body.chat_keypad_type = 'New'; }
  return call('sendMessage', body).catch((e) => console.error('send error', e.message));
}

async function sendImage(chat_id, buffer, caption = '') {
  try {
    const r = await call('requestSendFile', { type: 'Image' });
    const url = r?.data?.upload_url; if (!url) return;
    const jpg = buffer[0] === 0xff && buffer[1] === 0xd8;
    const fd = new FormData();
    fd.append('file', new Blob([buffer], { type: jpg ? 'image/jpeg' : 'image/png' }), jpg ? 'image.jpg' : 'image.png');
    const up = await (await fetch(url, { method: 'POST', body: fd, signal: AbortSignal.timeout(30000) })).json().catch(() => ({}));
    const file_id = up?.data?.file_id;
    if (!file_id) return console.error('[rubika] upload failed', JSON.stringify(up));
    return call('sendFile', { chat_id, file_id, text: caption });
  } catch (e) {
    console.error('[rubika] sendImage error:', e.cause?.code || e.message);
  }
}

async function sendFileId(chat_id, file_id, text = '') {
  const r = await call('sendFile', { chat_id, file_id, text });
  return r?.status === 'OK';
}

async function download(file_id) {
  try {
    const r = await call('getFile', { file_id });
    const url = r?.data?.download_url; if (!url) return null;
    return Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(30000) })).arrayBuffer());
  } catch (e) {
    console.error('[rubika] download error:', e.cause?.code || e.message);
    return null;
  }
}

async function isBotAdminInGroup(chat_id) {
  const chatRes = await call('getChat', { chat_id }).catch(() => null);
  if (chatRes && chatRes.status === 'OK') return true;
  const r = await call('getChatAdministrators', { chat_id }).catch(() => null);
  if (r && r.status === 'OK') return true;
  return false;
}

const userDisplayCache = new Map();
const USER_CACHE_TTL = 10 * 60 * 1000;

async function getUserDisplayName(chat_id, m, fallbackUid = null) {
  const cached = userDisplayCache.get(chat_id);
  if (cached && Date.now() - cached.at < USER_CACHE_TTL) return cached.name;
  const inlineName = m?.sender_name || m?.author_title || m?.metadata?.sender_name;
  const r = await call('getChat', { chat_id }).catch(() => null);
  const c = r?.data?.chat;
  const full = [c?.first_name, c?.last_name].filter(Boolean).join(' ').trim() || inlineName;
  const uname = c?.username || m?.sender_username || m?.username;
  const resName = full || (uname ? '@' + String(uname).replace(/^@/, '') : fallbackUid || chat_id);
  if (full || uname) {
    if (userDisplayCache.size > 2000) userDisplayCache.clear();
    userDisplayCache.set(chat_id, { at: Date.now(), name: resName });
  }
  return resName;
}

module.exports = { mono, quote, bold, pre, render, call, send, sendImage, sendFileId, download, isBotAdminInGroup, getUserDisplayName };
