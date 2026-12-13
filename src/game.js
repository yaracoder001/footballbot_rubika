const { Team, Fixture, getSetting, setSetting, getChannel, getGroup } = require('./db');
const api = require('./rubika');
const cfg = require('./config');
const { tableImage, sortedTeams, invalidateTableCache } = require('./table');

const KO_NEXT = { R16: 'QF', QF: 'SF', SF: 'F' };
const STAGE_FA = { L: 'لیگ', R16: 'یک‌هشتم نهایی', QF: 'یک‌چهارم نهایی', SF: 'نیمه‌نهایی', F: 'فینال' };
const CHAMP_COINS = 5000;

const p2 = (x) => String(x).padStart(2, '0');
const hm = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const toMin = (s) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
const dstr = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const addDays = (str, n) => {
  const [y, m, d] = str.split('-').map(Number);
  return dstr(new Date(y, m - 1, d + n));
};
// تیک‌های زمانی: اگر ساعت 24:00 (1440 دقیقه) باشد خودکار به 00:00 روز بعد منتقل می‌شود
const atTime = (str, dayOffset, t) => {
  const [y, m, d] = str.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y, m - 1, d + dayOffset, h, mi);
};

// ---------- شبیه‌ساز بازی ----------
function lineup(t) {
  const used = new Set();
  return t.players
    .filter((p) => p.slot !== null)
    .map((p) => {
      if (!p.injury) return p;
      const sub = t.players
        .filter((x) => x.slot === null && !x.injury && x.pos === p.pos && !used.has(String(x._id)))
        .sort((a, b) => b.rating - a.rating)[0];
      if (sub) {
        used.add(String(sub._id));
        return sub;
      }
      return { name: p.name, pos: p.pos, rating: p.rating - 15, goals: 0 };
    });
}

function strength(t, home = false) {
  const l = lineup(t);
  const avg = l.reduce((a, p) => a + (p.rating || 75) + (p.lv || 0), 0) / (l.length || 1);
  const fit = t.fitness || 1; return avg + t.coach * 0.6 + fit * 0.4 + (home ? t.stadium * 0.3 + 1 : 0);
}

const pois = (lamVal) => {
  const L = Math.exp(-lamVal);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L);
  return k - 1;
};

const lam = (a, b) => Math.min(4.2, Math.max(0.3, 1.4 * Math.exp((a - b) / 22)));
const FORMS = { '4-3-3': [4, 3, 3], '4-4-2': [4, 4, 2], '3-5-2': [3, 5, 2], '4-5-1': [4, 5, 1], '5-3-2': [5, 3, 2] };
const SM = { attack: [1.12, 1.1], balanced: [1, 1], defense: [0.88, 0.85] };
const sm = (t) => SM[t.style] || SM.balanced;

function applyFormation(t, f) {
  const [d, m, fw] = FORMS[f];
  const need = { GK: 1, DEF: d, MID: m, FWD: fw };
  const pick = [];
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) {
    const c = t.players.filter((p) => p.pos === pos).sort((a, b) => b.rating - a.rating);
    if (c.length < need[pos]) return false;
    pick.push(...c.slice(0, need[pos]));
  }
  t.players.forEach((p) => (p.slot = null));
  pick.forEach((p, i) => (p.slot = i));
  t.formation = f;
  return true;
}

function scorers(t, n) {
  const w = { GK: 0, DEF: 1, MID: 3, FWD: 6 };
  const l = lineup(t);
  const out = [];
  const totalW = l.reduce((a, p) => a + w[p.pos], 0) || 1;
  for (let i = 0; i < n; i++) {
    let r = Math.random() * totalW;
    let pick = l[0];
    for (const p of l) {
      r -= w[p.pos];
      if (r <= 0) {
        pick = p;
        break;
      }
    }
    if (pick) {
      pick.goals = (pick.goals || 0) + 1;
      out.push(pick.name);
    }
  }
  return out;
}

function injuries(t) {
  const out = [];
  t.players.forEach((p) => {
    if (p.injury > 0) p.injury -= 1;
  });
  const med = t.medical || t.staff || 1; const chance = Math.max(0.012, 0.04 - med * 0.0025);
  for (const p of lineup(t)) {
    if (!p._id || p.injury > 0 || Math.random() >= chance) continue;
    const r = Math.random();
    p.injury = r < 0.35 ? 1 : r < 0.58 ? 2 : r < 0.76 ? 3 : r < 0.88 ? 4 : r < 0.95 ? 5 : 6;
    out.push(`${t.name}: ${p.name} (${p.injury} بازی)`);
  }
  return out;
}

function applyStats(t, gf, ga, league) {
  if (league) {
    t.p += 1;
    t.gf += gf;
    t.ga += ga;
    if (gf > ga) {
      t.w += 1;
      t.pts += 3;
    } else if (gf === ga) {
      t.d += 1;
      t.pts += 1;
    } else {
      t.l += 1;
    }
  }
  const mgmt = t.management || 1; const baseReward = gf > ga ? 300 : gf === ga ? 100 : 50; t.coins += baseReward + (mgmt - 1) * 25;
}

function simulateMatchInMem(h, a, league) {
  const hg = pois(lam(strength(h, true), strength(a)) * sm(h)[0] * sm(a)[1]);
  const ag = pois(lam(strength(a), strength(h, true)) * sm(a)[0] * sm(h)[1]);
  scorers(h, hg);
  scorers(a, ag);
  applyStats(h, hg, ag, league);
  applyStats(a, ag, hg, league);
  const ih = injuries(h);
  const ia = injuries(a);
  return { hg, ag, inj: [...ih, ...ia] };
}

// ---------- برنامه رفت و برگشت و زمان‌بندی ----------
function doubleRoundRobin(ids) {
  const t = [...ids];
  if (t.length % 2) t.push(null);
  const n = t.length;
  const firstHalf = [];
  for (let r = 0; r < n - 1; r++) {
    const m = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i];
      const b = t[n - 1 - i];
      if (a && b) m.push(r % 2 ? [b, a] : [a, b]);
    }
    firstHalf.push(m);
    t.splice(1, 0, t.pop());
  }
  // دور برگشت (میزبانی برعکس) -> برای ۳۰ تیم: ۲۹ + ۲۹ = ۵۸ هفته و ۵۸ بازی
  const secondHalf = firstHalf.map((round) => round.map(([h, a]) => [a, h]));
  return [...firstHalf, ...secondHalf];
}

// ساعت‌های بازی: ۱۴:۰۰، ۱۶:۰۰، ۱۸:۰۰، ۲۰:۰۰، ۲۲:۰۰، ۰۰:۰۰ (۲ تا ۱۲ ظهر تا شب)
async function slotTimes() {
  const sc = await getSetting('schedule');
  const out = [];
  const st = toMin(sc?.start || cfg.defaultStart || '14:00');
  for (let i = 0; i < cfg.slots; i++) {
    const m = st + i * cfg.gapH * 60;
    if (m > 1440) break;
    const h = Math.floor(m / 60);
    const mi = m % 60;
    out.push(`${p2(h)}:${p2(mi)}`); // 24:00 در atTime به 00:00 روز بعد تبدیل می‌شود
  }
  return out;
}

const fmtSlot = (t) => (t === '24:00' ? '00:00' : t);

// هر ساعت بازی = یک هفته کامل در لیگ
async function assignTimes() {
  const [s, times] = await Promise.all([getSetting('season'), slotTimes()]);
  if (!s?.startDate || !times.length) return;
  const unplayed = await Fixture.find({ played: false }).sort({ day: 1, idx: 1 }).lean();
  if (!unplayed.length) return;

  const weeks = [...new Set(unplayed.map((f) => f.day))].sort((a, b) => a - b);
  const ops = [];
  const weekTimeMap = new Map();
  weeks.forEach((w, idx) => {
    const dayOffset = Math.floor(idx / times.length);
    const slot = idx % times.length;
    weekTimeMap.set(w, { slot, at: atTime(s.startDate, dayOffset, times[slot]) });
  });

  for (const f of unplayed) {
    const info = weekTimeMap.get(f.day);
    ops.push({
      updateOne: {
        filter: { _id: f._id },
        update: { $set: { slot: info.slot, at: info.at } },
      },
    });
  }
  if (ops.length) await Fixture.bulkWrite(ops);
}

async function nameMap() {
  const m = {};
  const teams = await Team.find().select('name').lean();
  for (const t of teams) m[String(t._id)] = t;
  return m;
}

async function getTargets() {
  const [ch, grp] = await Promise.all([getChannel(), getGroup()]);
  return [...new Set([ch, grp].filter(Boolean))];
}

async function broadcast(text) {
  const targets = await getTargets();
  if (targets.length) await Promise.allSettled(targets.map((c) => api.send(c, text)));
}

async function broadcastImage(buf, caption) {
  const targets = await getTargets();
  if (targets.length) await Promise.allSettled(targets.map((c) => api.sendImage(c, buf, caption)));
}

async function programText(week, s) {
  const fx = await Fixture.find({ season: s.no, day: week }).sort({ idx: 1 }).lean();
  if (!fx.length || !fx[0].at) return null;
  const nm = await nameMap();
  const total = s.totalWeeks || week;
  return [
    api.bold(`📅 برنامه هفته ${week} از ${total} | فصل ${s.teamCount || 30} تیمی | ${STAGE_FA[fx[0].stage]}`),
    `\n⏰ ساعت ${hm(fx[0].at)} (${fx[0].at.toLocaleDateString('fa-IR')})\n\n`,
    api.quote(
      fx
        .map((f) => {
          const h = nm[String(f.home)] || { name: '؟' };
          const a = nm[String(f.away)] || { name: '؟' };
          return `${h.name} 🆚 ${a.name}`;
        })
        .join('\n'),
    ),
  ];
}

async function createSeason(no, startDate) {
  const teams = await Team.find({ blocked: { $ne: true } }).select('_id').lean();
  if (teams.length < 2) return null;
  await Fixture.deleteMany({});
  await Team.updateMany(
    {},
    { $set: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, 'players.$[].goals': 0, 'players.$[].injury': 0, 'players.$[p].lv': 0 } },
    { arrayFilters: [{ 'p.premium': { $ne: true } }] },
  );

  const rounds = doubleRoundRobin(teams.map((t) => t._id));
  const docs = [];
  rounds.forEach((m, wIdx) =>
    m.forEach(([h, a], i) =>
      docs.push({ season: no, stage: 'L', day: wIdx + 1, idx: i, home: h, away: a }),
    ),
  );
  await Fixture.insertMany(docs);
  await setSetting('season', {
    no,
    startDate,
    stage: 'L',
    totalWeeks: rounds.length,
    teamCount: teams.length,
  });
  await setSetting('programWeek', '');
  await assignTimes();
  return rounds.length;
}

async function startSeason(no = 1) {
  const times = await slotTimes();
  if (!times.length) return null;
  const now = new Date();
  const [h, m] = times[0].split(':').map(Number);
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  const sd = dstr(now < first ? now : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const totalWeeks = await createSeason(no, sd);
  if (!totalWeeks) return null;
  const s = await getSetting('season');
  const txt = await programText(1, s);
  await setSetting('programWeek', `${no}:1`);
  await broadcast([
    api.bold(`🏁 فصل ${no} (${s.teamCount} تیمی - ${totalWeeks} هفته) شروع شد!`), `\n⏰ ساعت‌های بازی: ${times.map(fmtSlot).join(' | ')}\n\n`,
    ...(txt || []),
  ]);
  return sd;
}

async function createKO(s, stage, pairs) {
  const lastFx = await Fixture.findOne({ season: s.no }).sort({ day: -1 }).lean();
  const nextWeek = (lastFx?.day || s.totalWeeks || 58) + 1;
  await Fixture.insertMany(
    pairs.map(([h, a], i) => ({ season: s.no, stage, day: nextWeek, idx: i, home: h, away: a })),
  );
  await setSetting('season', { ...s, stage });
  await assignTimes();
  const nm = await nameMap();
  await broadcast([
    api.bold(`🎯 قرعه ${STAGE_FA[stage]} (هفته ${nextWeek})`), '\n\n',
    api.quote(
      pairs
        .map(([h, a]) => `${nm[String(h)].name} 🆚 ${nm[String(a)].name}`)
        .join('\n'),
    ),
  ]);
  return nextWeek;
}

async function startKnockout() {
  const s = await getSetting('season');
  if (!s) return { ok: false, msg: 'ابتدا یک فصل را قرعه‌کشی و شروع کنید.' };
  const existingKO = await Fixture.countDocuments({ season: s.no, stage: { $ne: 'L' }, played: false });
  if (existingKO) return { ok: false, msg: 'در حال حاضر لیگ حذفی فعال در جریان است.' };
  const top = (await sortedTeams()).slice(0, 16);
  if (top.length < 16) return { ok: false, msg: 'حداقل ۱۶ تیم فعال برای لیگ حذفی لازم است.' };
  const wk = await createKO(
    s,
    'R16',
    Array.from({ length: 8 }, (_, i) => [top[i]._id, top[15 - i]._id]),
  );
  return { ok: true, msg: `✅ لیگ حذفی (یک‌هشتم نهایی - هفته ${wk}) قرعه‌کشی و زمان‌بندی شد.` };
}

async function deleteKnockout() {
  const s = await getSetting('season');
  const res = await Fixture.deleteMany({ stage: { $ne: 'L' } });
  if (s && s.stage !== 'L') {
    await setSetting('season', { ...s, stage: 'L' });
  }
  return res.deletedCount
    ? `🗑 ${res.deletedCount} بازی لیگ حذفی حذف شد.`
    : 'بازی حذفی فعالی برای حذف وجود نداشت.';
}

async function progress(now) {
  const s = await getSetting('season');
  if (!s) return;
  if (s.stage === 'rest') {
    if (now >= atTime(s.next, 0, '00:00')) await createSeason(s.no + 1, s.next);
    return;
  }
  if (await Fixture.countDocuments({ played: false })) return;
  if (s.stage === 'L') {
    const top = (await sortedTeams()).slice(0, 16);
    if (top.length >= 16) {
      return createKO(
        s,
        'R16',
        Array.from({ length: 8 }, (_, i) => [top[i]._id, top[15 - i]._id]),
      );
    }
    return;
  }
  const prev = await Fixture.find({ season: s.no, stage: s.stage }).sort({ idx: 1 }).lean();
  if (!prev.length) return;
  if (KO_NEXT[s.stage]) {
    const w = prev.map((f) => f.pw);
    const pairs = [];
    for (let i = 0; i < w.length; i += 2) pairs.push([w[i], w[i + 1]]);
    return createKO(s, KO_NEXT[s.stage], pairs);
  }
  const champ = await Team.findById(prev[0].pw);
  if (champ) {
    champ.coins += CHAMP_COINS;
    await champ.save();
    if (champ.ownerUid) {
      api.send(champ.ownerUid, `🏆 تبریک! قهرمان فصل ${s.no} شدید! ${CHAMP_COINS} میلیون تومان جایزه.`);
    }
  }
  const next = addDays(dstr(now), 2);
  await setSetting('season', { ...s, stage: 'rest', next });
  if (champ) {
    await broadcast(
      `🏆🏆 قهرمان فصل ${s.no}: ${champ.name} 🏆🏆\n💰 جایزه: ${CHAMP_COINS} میلیون تومان\n\n📆 فصل ${s.no + 1} از ${new Date(
        ...next.split('-').map((x, i) => (i === 1 ? x - 1 : +x)),
      ).toLocaleDateString('fa-IR')} شروع می‌شود.`,
    );
  }
}

// ---------- اجرای سریع بازی‌های یک هفته و ارسال خروجی دقیق ----------
async function sendTable(chat, caption) {
  return api.sendImage(chat, await tableImage(), caption);
}

async function weekEnd(season, week, stage) {
  if (await Fixture.countDocuments({ season, day: week, played: false })) return;
  const [s, fx, nm] = await Promise.all([
    getSetting('season'),
    Fixture.find({ season, day: week }).sort({ idx: 1 }).lean(),
    nameMap(),
  ]);
  if (!fx.length) return;

  const teamCount = s?.teamCount || Object.keys(nm).length;
  const dateStr = (s?.startDate || dstr(new Date())).replace(/-/g, '/');
  const header =
    stage === 'L'
      ? `📋 نتایج هفته ${week} - فصل ${teamCount} تیمی - ${dateStr}`
      : `📋 نتایج هفته ${week} (${STAGE_FA[stage]}) - فصل ${teamCount} تیمی - ${dateStr}`;

  const lines = fx.map((f) => {
    const h = nm[String(f.home)]?.name || '؟';
    const a = nm[String(f.away)]?.name || '؟';
    return `${h} ${f.hg} - ${f.ag} ${a}${f.pen ? ' (پنالتی)' : ''}`;
  });

  const allInj = fx.flatMap((f) => f.injuries || []);
  const msg = [
    api.bold(header),
    '\n\n',
    api.quote(lines.join('\n')),
    ...(allInj.length
      ? ['\n\n', api.bold('🧑‍⚕️ اخبار مصدومیت:'), '\n', api.quote(allInj.map((x) => `- 🧑‍⚕️${x}`).join('\n'))]
      : []),
  ];

  await broadcast(msg);
  if (stage === 'L') {
    const img = await tableImage(`فصل ${teamCount} تیمی - ${dateStr}`);
    await broadcastImage(img, `🏆 جدول رده‌بندی پس از هفته ${week}`);
  }
}

async function runBatch(due) {
  if (!due.length) return;
  const teamIds = [...new Set(due.flatMap((f) => [String(f.home), String(f.away)]))];
  const teams = await Team.find({ _id: { $in: teamIds } });
  const tMap = new Map(teams.map((t) => [String(t._id), t]));

  const fxOps = [];
  const dmTasks = [];
  const weeksDone = new Map();

  for (const f of due) {
    const h = tMap.get(String(f.home));
    const a = tMap.get(String(f.away));
    if (!h || !a) continue;
    const ko = f.stage !== 'L';
    const r = simulateMatchInMem(h, a, !ko);
    let pw = r.hg > r.ag ? h._id : r.ag > r.hg ? a._id : null;
    let pen = null;
    if (ko && !pw) {
      const hw = Math.random() < 0.5 + (strength(h, true) - strength(a)) / 200;
      pw = hw ? h._id : a._id;
      pen = `${hw ? h.name : a.name} در پنالتی برنده شد`;
    }

    fxOps.push({
      updateOne: {
        filter: { _id: f._id },
        update: { $set: { played: true, hg: r.hg, ag: r.ag, pw, pen, injuries: r.inj } },
      },
    });
    weeksDone.set(`${f.season}:${f.day}`, f.stage);

    const cap = `⚽ هفته ${f.day}: ${h.name} ${r.hg} - ${r.ag} ${a.name}${pen ? '\n' + pen : ''}`;
    for (const t of [h, a]) {
      if (t.ownerUid) {
        dmTasks.push(api.send(t.ownerUid, `${cap}\n💰 بودجه فعلی: ${t.coins} میلیون تومان`));
      }
    }
  }

  const teamOps = [...tMap.values()].map((t) => ({
    updateOne: {
      filter: { _id: t._id },
      update: {
        $set: {
          p: t.p,
          w: t.w,
          d: t.d,
          l: t.l,
          gf: t.gf,
          ga: t.ga,
          pts: t.pts,
          coins: t.coins,
          players: t.players,
        },
      },
    },
  }));

  await Promise.all([
    teamOps.length ? Team.bulkWrite(teamOps) : Promise.resolve(),
    fxOps.length ? Fixture.bulkWrite(fxOps) : Promise.resolve(),
    Promise.allSettled(dmTasks),
  ]);

  for (const [k, st] of weeksDone) {
    const [se, wk] = k.split(':').map(Number);
    await weekEnd(se, wk, st);
  }
}

let running = false;
async function tick() {
  if (running) return;
  running = true;
  try {
    const now = new Date();
    await progress(now);
    const due = await Fixture.find({ played: false, at: { $lte: now } }).sort({ at: 1, idx: 1 }).lean();
    if (due.length) {
      await runBatch(due);
      await progress(new Date());
    }
  } finally {
    running = false;
  }
}

// شبیه‌سازی فوری هفته مشخص یا هفته بعدی
async function simulateWeek(weekNo) {
  if (running) return { ok: false, msg: 'یک شبیه‌سازی در حال انجام است.' };
  running = true;
  try {
    const s = await getSetting('season');
    if (!s) return { ok: false, msg: 'فصل فعالی وجود ندارد. ابتدا قرعه‌کشی فصل را بزنید.' };

    let targetWeek = weekNo;
    if (!targetWeek) {
      const first = await Fixture.findOne({ season: s.no, played: false }).sort({ day: 1 }).lean();
      if (!first) return { ok: false, msg: 'بازی باقی‌مانده‌ای در این فصل نیست.' };
      targetWeek = first.day;
    }

    const due = await Fixture.find({ season: s.no, day: targetWeek, played: false }).sort({ idx: 1 }).lean();
    if (!due.length) {
      return { ok: false, msg: `بازی انجام‌نشده‌ای برای هفته ${targetWeek} پیدا نشد.` };
    }

    await runBatch(due);
    await progress(new Date());
    return {
      ok: true,
      week: targetWeek,
      count: due.length,
      msg: `✅ شبیه‌سازی هفته ${targetWeek} با موفقیت انجام شد و نتایج ثبت گردید.`,
    };
  } finally {
    running = false;
  }
}

async function runNow() {
  const r = await simulateWeek();
  return r.msg;
}

async function upcomingText() {
  const s = await getSetting('season');
  if (!s) return 'هنوز فصلی شروع نشده.';
  if (s.stage === 'rest') {
    return `🏁 فصل ${s.no} تمام شد. فصل بعد: ${new Date(
      ...s.next.split('-').map((x, i) => (i === 1 ? x - 1 : +x)),
    ).toLocaleDateString('fa-IR')}`;
  }
  const f0 = await Fixture.findOne({ season: s.no, played: false }).sort({ day: 1 }).lean();
  if (!f0) return 'برنامه‌ای باقی نمانده.';
  return (await programText(f0.day, s)) || 'زمان‌بندی تنظیم نشده.';
}

async function inspectSchedule() {
  const [s, times, totalFx, playedFx, nextFx] = await Promise.all([
    getSetting('season'),
    slotTimes(),
    Fixture.countDocuments(),
    Fixture.countDocuments({ played: true }),
    Fixture.findOne({ played: false }).sort({ day: 1 }).lean(),
  ]);
  if (!s) return '⚠️ هنوز فصلی قرعه‌کشی نشده است.';
  const dateStr = (s.startDate || '').replace(/-/g, '/');
  return [
    api.bold('🔧 بررسی برنامه لیگ'),
    '\n\n',
    api.quote(
      [
        `📌 فصل فعال: فصل ${s.teamCount || 30} تیمی - ${dateStr}`,
        `📊 وضعیت: ${STAGE_FA[s.stage] || s.stage}`,
        `🎮 بازی‌های کل: ${totalFx} | انجام‌شده: ${playedFx} | باقی‌مانده: ${totalFx - playedFx}`,
        nextFx ? `⏭ هفته بعدی: هفته ${nextFx.day} (${nextFx.at ? hm(nextFx.at) : 'بدون ساعت'})` : '✅ تمام بازی‌ها انجام شده است.',
        `⏰ نوبت‌های روزانه (هر ساعت = ۱ هفته): ${times.map(fmtSlot).join(' | ')}`,
      ].join('\n'),
    ),
  ];
}

module.exports = {
  strength,
  lineup,
  FORMS,
  applyFormation,
  sendTable,
  tick,
  runNow,
  simulateWeek,
  startSeason,
  startKnockout,
  deleteKnockout,
  assignTimes,
  slotTimes,
  fmtSlot,
  broadcast,
  upcomingText,
  inspectSchedule,
};
