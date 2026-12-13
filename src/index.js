const http = require('http');
const mongoose = require('mongoose');
const cfg = require('./config');
const db = require('./db');
const api = require('./rubika');
const { handle } = require('./bot');
const { tick } = require('./game');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = new Set();
const userQueues = new Map();
let stopping = false;

function enqueueUser(uid, fn) {
  const prev = userQueues.get(uid) || Promise.resolve();
  const next = prev
    .then(fn)
    .catch((e) => console.error('handler error:', e))
    .finally(() => {
      if (userQueues.get(uid) === next) userQueues.delete(uid);
    });
  userQueues.set(uid, next);
  return next;
}

function startHealthServer() {
  const server = http.createServer((req, res) => {
    if (req.url === '/health' || req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, service: 'global-kick-bot', db: mongoose.connection.readyState === 1, uptimeSec: Math.floor(process.uptime()), memMB: Math.round(process.memoryUsage().rss / 1048576), time: new Date().toISOString() }));
    }
    res.writeHead(404);
    res.end();
  });
  server.listen(cfg.port, '0.0.0.0', () => {
    console.log(`🌐 HTTP Health server listening on port ${cfg.port}`);
  });
  return server;
}

let botLogged = false;

async function poll() {
  let offset = await db.getSetting('offset');
  const startedAt = Math.floor(Date.now() / 1000);
  let errStreak = 0;
  while (!stopping) {
    let hadUpdates = false;
    try {
      const r = await api.call('getUpdates', { offset_id: offset || undefined, limit: 50 });
      if (r?.status === 'ERROR') {
        errStreak++;
        await sleep(Math.min(5000, 1500 * errStreak));
        continue;
      }
      errStreak = 0;
      if (!botLogged && r?.status === 'OK') {
        const me = await api.call('getMe');
        if (me?.data?.bot?.bot_title) {
          console.log('🤖 Bot:', me.data.bot.bot_title);
          botLogged = true;
        }
      }
      const updates = r?.data?.updates || [];
      hadUpdates = updates.length > 0;
      const tasks = [];
      for (const up of updates) {
        const m = up.new_message;
        if (!m) continue;
        const key = `${up.chat_id}:${m.message_id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (seen.size > 5000) {
          const it = seen.values();
          for (let i = 0; i < 2500; i++) seen.delete(it.next().value);
        }
        if (!offset && Number(m.time) < startedAt - 120) continue;
        const uid = m.sender_id || up.chat_id;
        tasks.push(enqueueUser(uid, () => handle(up)));
      }
      if (tasks.length) await Promise.allSettled(tasks);
      const next = r?.data?.next_offset_id;
      if (next && next !== offset) {
        offset = next;
        await db.setSetting('offset', offset);
      }
    } catch (e) {
      console.error('poll error:', e.message);
      await sleep(3000);
    }
    await sleep(hadUpdates ? 250 : 800);
  }
}

process.on('unhandledRejection', (err) => console.error('UnhandledRejection:', err?.message || err));

(async () => {
  const server = startHealthServer();
  while (!stopping) {
    try {
      await db.connect();
      break;
    } catch (e) {
      console.error('❌ MongoDB connect error, retrying in 5s:', e.message);
      await sleep(5000);
    }
  }
  const me = await api.call('getMe');
  if (me?.data?.bot?.bot_title) {
    console.log('🤖 Bot:', me.data.bot.bot_title);
    botLogged = true;
  } else {
    console.log('🤖 Bot: waiting for Rubika API connection...');
  }
  let tickRunning = false;
  const timer = setInterval(async () => {
    if (tickRunning || stopping) return;
    tickRunning = true;
    try {
      await tick();
    } catch (e) {
      console.error('tick error:', e);
    } finally {
      tickRunning = false;
    }
  }, 30000);

  const shutdown = () => {
    stopping = true;
    clearInterval(timer);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  poll();
})();
