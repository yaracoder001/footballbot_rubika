const cfg = require('./config');
const {
  User,
  Team,
  Store,
  Order,
  Listing,
  Fixture,
  getSetting,
  setSetting,
  getChannel,
  getGroup,
} = require('./db');
const api = require('./rubika');
const game = require('./game');
const { mono, quote, bold } = api;
const { POS_FA, PACKS, defaultPlayers, STADIUM_NAMES } = require('./data');

const L = {
  back: '🔙 بازگشت',
  myTeam: '⚽ تیم من',
  shop: '🛒 فروشگاه',
  table: '📊 جدول',
  fixtures: '📅 برنامه بازی‌ها',
  help: '📖 راهنما',
  creator: '👨‍💻 سازنده ربات',
  swap: '🔄 تعویض بازیکن',
  tactic: '🧠 تاکتیک',
  upgradeMenu: '⬆️ ارتقای تیم',
  upPlayer: '⭐ ارتقای بازیکن',
  upStadium: '🏟️ ارتقای ورزشگاه',
  upCoach: '🧑‍🏫 کادر فنی',
  upMedical: '🩺 کادر پزشکی',
  upFitness: '💪 آمادگی جسمانی',
  upMgmt: '📊 کادر مدیریتی',
  myCode: '🔑 کد تیم من',
  leave: '🚪 خروج از تیم',
  packs: '💰 پک‌های بودجه',
  stars: '⭐ بازیکنان ویژه',
  market: '🔁 بازار نقل‌وانتقال',
  mBuy: '🛍 خرید از بازار',
  mSell: '💸 فروش بازیکن',
  mMine: '📌 آگهی‌های من',

  // پنل ادمین و مدیریت (مطابق عکس ۲ + شاخه‌های بهینه)
  pClubSettings: '⚙️ تنظیمات باشگاه‌ها',
  pGetCode: '🔑 دریافت رمز باشگاه',
  pGiftVip: '🎁 اهدای بازیکن VIP',
  pClubMgmt: '🏟 مدیریت باشگاه',
  pKnockout: '🏆 لیگ حذفی',
  pDrawSeason: '🎲 قرعه‌کشی فصل',
  pLeagueMgmt: '🏆 مدیریت لیگ',
  pSimWeek: '⚽ شبیه‌سازی هفته',
  pInspectLeague: '🔧 بررسی برنامه لیگ',
  pDeleteKO: '🗑 حذف لیگ حذفی',
  pExitPanel: '⬅️ خروج از مدیریت',

  // شاخه‌های اصلی اضافی در پنل مدیریت (مالک)
  pVipStoreMgmt: '🎁 مدیریت VIP و فروشگاه',
  pGroupMgmt: '💬 تنظیمات گروه و کانال',
  pBackPanel: '🔙 بازگشت به پنل',

  // زیرشاخه‌های مدیریت باشگاه
  cAdd: '➕ افزودن باشگاه',
  cManage: '📋 مدیریت و ویرایش باشگاه',
  cBlock: '🚫 مسدود / رفع مسدودیت',
  cDelete: '🗑 حذف باشگاه',
  cFree: '🔓 آزادسازی باشگاه',
  cCoins: '💰 مدیریت بودجه',
  cListCodes: '📋 لیست باشگاه‌ها و رمزها',

  // زیرشاخه‌های مدیریت لیگ
  lSched: '⏰ زمان‌بندی بازی‌ها',

  // زیرشاخه‌های VIP و فروشگاه
  vList: '📋 لیست بازیکن VIP',
  vAddStore: '➕ افزودن VIP به فروشگاه',
  vOrders: '🧾 سفارش‌ها',

  // زیرشاخه‌های گروه
  gCast: '📢 پیام به گروه و کانال',
  gSetChan: '🔗 ثبت کانال',
  gStatus: '📊 وضعیت گروه و کانال',
};

const MENUS = {
  main: [[L.myTeam, L.shop], [L.table, L.fixtures], [L.help, L.creator]],
  team: [
    [L.swap, L.tactic],
    [L.upgradeMenu, L.myCode],
    [L.leave, L.back],
  ],
  upgrade: [
    [L.upPlayer, L.upStadium],
    [L.upCoach, L.upMedical],
    [L.upFitness, L.upMgmt],
    [L.back],
  ],
  shop: [[L.packs, L.stars], [L.market, L.back]],
  market: [[L.mBuy, L.mSell], [L.mMine, L.back]],

  // پنل ادمین مطابق عکس ۲
  admin: [
    [L.pClubSettings, L.pGetCode],
    [L.pGiftVip, L.pClubMgmt],
    [L.pKnockout, L.pDrawSeason, L.pLeagueMgmt],
    [L.pSimWeek, L.pInspectLeague],
    [L.pDeleteKO],
    [L.pExitPanel],
  ],

  // پنل مدیریت (مالک) - تعداد دکمه کمتر، همه‌چیز در زیرشاخه‌ها
  owner: [
    [L.pClubMgmt, L.pGetCode],
    [L.pLeagueMgmt],
    [L.pVipStoreMgmt],
    [L.pGroupMgmt, L.pClubSettings],
    [L.pExitPanel],
  ],

  // زیرمنوهای مدیریت
  clubMgmtOwner: [
    [L.cAdd, L.cManage],
    [L.cBlock, L.cDelete],
    [L.cFree, L.cCoins],
    [L.pBackPanel],
  ],
  clubMgmtAdmin: [
    [L.cAdd, L.cManage],
    [L.cBlock, L.cDelete],
    [L.cFree],
    [L.pBackPanel],
  ],
  leagueMgmt: [
    [L.pDrawSeason, L.pSimWeek],
    [L.pInspectLeague, L.lSched],
    [L.pKnockout, L.pDeleteKO],
    [L.pBackPanel],
  ],
  vipStoreMgmt: [
    [L.pGiftVip, L.vList],
    [L.vAddStore, L.vOrders],
    [L.pBackPanel],
  ],
  groupMgmt: [[L.gCast, L.gSetChan], [L.gStatus], [L.pBackPanel]],
  clubSettings: [[L.cListCodes, L.cFree], [L.pBackPanel]],
};

const MENU_TEXTS = new Set(Object.values(L));
const SKIP = '⏭ بدون عکس';
const CONFIRM_SEASON = '✅ تایید شروع سیزن';
const CONFIRM_DEL_CLUB = '✅ تایید حذف باشگاه';
const CAT = {
  '🧤 دروازه‌بان': 'GK',
  '🛡 مدافع': 'DEF',
  '🎯 هافبک': 'MID',
  '⚡ مهاجم': 'FWD',
};
const VIP_CAT = {
  '🧤 دروازه‌بان VIP': 'GK',
  '🛡 دفاع VIP': 'DEF',
  '🎯 هافبک VIP': 'MID',
  '⚽ مهاجم VIP': 'FWD',
};
const vipCatRows = (backBtn = L.back) => [
  ['🛡 دفاع VIP', '🧤 دروازه‌بان VIP'],
  ['⚽ مهاجم VIP', '🎯 هافبک VIP'],
  [backBtn],
];
const vipPlayerBtn = (s) => `✅ ${s.name} (LV ${s.lv || 15})`;
const vipPlayerRows = (stars, backBtn = L.back) => [...chunk(stars.map(vipPlayerBtn), 2), [backBtn]];
const findVipByBtn = (stars, txt) => {
  const clean = txt.replace(/^✅\s*/, '').replace(/\s*\(LV\s*\d+\)$/, '').trim();
  return stars.find((x) => x.name === clean);
};

const STYLE_FA = { attack: 'هجومی', balanced: 'متعادل', defense: 'دفاعی' };
const STYLE_BTN = { '⚔️ هجومی': 'attack', '⚖️ متعادل': 'balanced', '🛡 دفاعی': 'defense' };
const FORM_BTN = Object.keys(game.FORMS).map((f) => `📐 ${f}`);
const MAXLV = 10;
const MAX_PLAYER_LV = 15;
const MIN_SELL = 500;
const FEE = 0.05;

const en = (x) =>
  x.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const fmt = (n) => Number(n).toLocaleString('en-US');
const pl = (p, i) =>
  `${i + 1}) ${p.injury ? '🤕' : ''}${p.premium ? '🎖' : ''}${p.name} | ${POS_FA[p.pos]} | LV ${p.lv ?? 0}`;
const chunk = (a, n = 2) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const teamBtn = (t) => `${t.blocked ? '🚫 ' : ''}${t.name}`;
const teamRows = (ts, backBtn = L.back) => [...chunk(ts.map(teamBtn), 2), [backBtn]];
const findTeam = (txt) => Team.findOne({ name: txt.replace(/^🚫\s*/, '').trim() });
const dep = (price) => Math.max(200, Math.round(price * 0.1));
const isStaff = (u) => u.role === 'owner' || u.role === 'admin';
const myTeam = (u) => (u.teamId ? Team.findById(u.teamId) : null);
const code6 = () => 'GK-' + Math.random().toString(36).slice(2, 8).toUpperCase();

async function menu(chat, u, name, text) {
  if (u.state !== null || (u.ctx && Object.keys(u.ctx).length > 0)) {
    u.state = null;
    u.ctx = {};
    u.markModified('ctx');
    await u.save();
  }
  const key = name === 'panel' ? (u.role === 'owner' ? 'owner' : 'admin') : name;
  return api.send(chat, text || 'منوی اصلی', MENUS[key]);
}

const ask = async (chat, u, state, text, rows, ctx) => {
  u.state = state;
  if (ctx !== undefined) {
    u.ctx = ctx;
    u.markModified('ctx');
  }
  await u.save();
  return api.send(chat, text, rows || [[isStaff(u) ? L.pBackPanel : L.back]]);
};

async function logout(u, chat, text) {
  if (u.teamId) {
    u.role = 'user';
    u.state = null;
    u.ctx = {};
    u.markModified('ctx');
    await u.save();
  } else {
    await User.deleteOne({ _id: u._id });
  }
  return api.send(chat, text, [['/start']]);
}

async function readPhoto(t, m) {
  if (t === SKIP) return { id: null };
  const id = m?.file?.file_id;
  return id ? { id } : null;
}

async function announce(caption, photoId) {
  const [ch, grp] = await Promise.all([getChannel(), getGroup()]);
  const targets = [...new Set([ch, grp].filter(Boolean))];
  if (!targets.length) return '⚠️ گروه یا کانالی متصل نشده است.';
  for (const c of targets) {
    if (photoId) {
      if (await api.sendFileId(c, photoId, caption)) continue;
      const buf = await api.download(photoId);
      if (buf) {
        await api.sendImage(c, buf, caption);
        continue;
      }
    }
    await api.send(c, caption);
  }
  return '📡 در کانال/گروه منتشر شد.';
}


const transferAnnouncement = (teamName, playerName) => [
  bold('🌪 توفان در رختکن | ورود یک فاتح بزرگ 🌪'),
  '\n\n',
  quote(
    `⚔️ باشگاه [${teamName}] پرده از بزرگترین شکار فصل خود برداشت: [${playerName}] با عقد قراردادی سنگین و پرسروصدا به اردوی تیم ملحق شد.\n\n` +
      `🗣️ یکی از نزدیکان باشگاه در گفت‌وگویی اختصاصی اذعان داشت: «این خرید فقط برای گل زدن نیست؛ ما یک رهبر و یک ژنرال را به میدان آوردیم.»`,
  ),
  '\n\n📊 از امروز معادلات تمام رقبا باید بر اساس حضور این غول جدید بازنویسی شود.',
];

const pLv = (p) => p.lv ?? 0;
const pLine = (p) => `         • ${p.name}${p.premium ? ' 🎖' : ''} (LV ${pLv(p)})${p.injury ? ` 🤕(${p.injury})` : ''}`;

function lineupText(t) {
  const st = t.players.filter((p) => p.slot !== null).sort((a, b) => a.slot - b.slot);
  const bench = t.players.filter((p) => p.slot === null);
  const sec = (arr, pos) => arr.filter((p) => p.pos === pos).map(pLine).join('\n') || '         • —';
  const cDef = st.filter((p) => p.pos === 'DEF').length;
  const cMid = st.filter((p) => p.pos === 'MID').length;
  const cFwd = st.filter((p) => p.pos === 'FWD').length;
  return (
    `📋 ترکیب اصلی\n` +
    `🧤 دروازه‌بان:\n${sec(st, 'GK')}\n\n` +
    `🛡️ دفاع (${cDef}):\n${sec(st, 'DEF')}\n\n` +
    `🎯 هافبک (${cMid}):\n${sec(st, 'MID')}\n\n` +
    `⚽ حمله (${cFwd}):\n${sec(st, 'FWD')}\n\n` +
    `🪑 نیمکت\n` +
    `🧤 دروازه‌بان‌های نیمکت:\n${sec(bench, 'GK')}\n\n` +
    `🛡️ دفاع‌های نیمکت:\n${sec(bench, 'DEF')}\n\n` +
    `🎯 هافبک‌های نیمکت:\n${sec(bench, 'MID')}\n\n` +
    `⚽ مهاجمان نیمکت:\n${sec(bench, 'FWD')}`
  );
}

function statusText(t) {
  const stadiumTitle = t.stadiumName || STADIUM_NAMES[t.key] || `ورزشگاه ${t.name}`;
  const injured = t.players.filter((p) => p.injury > 0);
  const healthLine = injured.length
    ? `🤕 مصدومان: ${injured.map((p) => `${p.name} (${p.injury} بازی)`).join('، ')}`
    : '✅ همه بازیکنان سالم هستند.';
  return [
    bold(`🏟 ${t.name}${t.blocked ? ' (🚫 مسدود)' : ''}`),
    '\n👔 سرمربی: ',
    mono(t.managerName || 'تنظیم‌نشده'),
    `\n🏟️ ورزشگاه: ${stadiumTitle} (سطح ${t.stadium || 1})\n💰 سرمایه باشگاه: `,
    bold(`${fmt(t.coins)} میلیون تومان`),
    '\n\n',
    bold('👥 کادرهای باشگاه:'),
    '\n',
    quote(
      `🧑‍🏫 کادر فنی: سطح ${t.coach || 1}\n` +
        `🩺 کادر پزشکی: سطح ${t.medical || t.staff || 1}\n` +
        `💪 کادر آمادگی جسمانی: سطح ${t.fitness || 1}\n` +
        `📊 کادر مدیریتی: سطح ${t.management || 1}`,
    ),
    `\n\n${healthLine}\n\n`,
    quote(lineupText(t)),
  ];
}

const packsText = () => [
  '💰 پک‌های بودجه (پرداخت با تومان)\n\n',
  quote(PACKS.map((p) => `🪙 ${fmt(p.coins)} میلیون تومان — ${fmt(p.price)} تومان`).join('\n')),
];

const starsText = (stars) => {
  const segs = ['⭐ بازیکنان ویژه VIP (پرداخت با تومان)\n'];
  for (const [lbl, pos] of Object.entries(CAT)) {
    const l = stars.filter((s) => s.pos === pos);
    if (!l.length) continue;
    segs.push(`\n${lbl}\n`, quote(l.map((s) => `${s.name} | ${s.rating} | ${fmt(s.price)} تومان`).join('\n')), '\n');
  }
  if (segs.length === 1) segs.push('\nفعلاً بازیکنی نیست.');
  return segs;
};

const catRows = (backBtn = L.back) => [Object.keys(CAT).slice(0, 2), Object.keys(CAT).slice(2), [backBtn]];
const starsIn = async (pos) => Store.find({ pos }).sort({ price: 1 }).lean();

const HELP = [
  bold('⚽ Global Kick'), '\n\n',
  quote(`۱) با /team و رمز تیم وارد تیمتان شوید (رمز را از «کد تیم من» دوباره می‌بینید).
۲) از «تیم من» ترکیب، تاکتیک و ارتقاها را مدیریت کنید.
۳) «فروشگاه»: پک بودجه و بازیکن VIP (با تومان) + بازار نقل‌وانتقال (خرید/فروش بازیکن بین تیم‌ها با گرو).
۴) هر فصل ۵۸ هفته رفت‌وبرگشت است و هر نوبت ساعت (۱۴، ۱۶، ۱۸، ۲۰، ۲۲، ۰۰) معادل یک هفته کامل بازی‌هاست.`),
  '\n\nدستورها: /start  /team  /panel',
];

const CREATOR_INFO = [
  bold('👨\u200d💻 سازنده ربات'),
  '\n\n',
  quote(
    'این ربات توسط علیرضا صامدی ساخته شده است.\n\n' +
      '⚽ Global Kick یک ربات هوشمند مدیریت لیگ و جام حذفی فوتبال در روبیکاست که امکان هدایت باشگاه‌ها، ارتقای بازیکنان و کادرها، بازار نقل‌وانتقالات، بازیکنان VIP و شبیه‌سازی خودکار مسابقات را فراهم می‌کند.',
  ),
  '\n\n💡 برای ادامه همکاری، سفارش ربات اختصاصی یا دریافت و توسعه این پروژه می‌توانید از طریق آیدی زیر در ارتباط باشید:\n🆔 ',
  mono('@fcalireza001'),
];

const S = {};

// ---------- ورود/خروج ----------
S.join = async (u, t, chat, m) => {
  if (u.teamId) return menu(chat, u, 'main', 'شما قبلاً تیم دارید.');
  const team = await Team.findOne({ joinCode: t.trim().toUpperCase() });
  if (!team) return api.send(chat, '❌ کد نامعتبر است. دوباره بفرستید:');
  if (team.blocked) return api.send(chat, '❌ این باشگاه توسط مدیریت مسدود شده است.');
  if (team.ownerUid && team.ownerUid !== u.uid) return api.send(chat, '❌ این تیم صاحب دارد.');
  team.ownerUid = u.uid;
  const uname = await api.getUserDisplayName(chat, m, u.uid);
  if (uname) team.managerName = uname;
  await team.save();
  u.teamId = team._id;
  await u.save();
  return menu(chat, u, 'main', `🎉 شما سرمربی ${team.name} هستید.\n💰 ${fmt(team.coins)} میلیون تومان`);
};

S.pass = async (u, t, chat) => {
  if (t === cfg.ownerPass) u.role = 'owner';
  else if (t === cfg.adminPass) u.role = 'admin';
  else return api.send(chat, '❌ رمز اشتباه است.');
  await u.save();
  return menu(chat, u, 'panel', u.role === 'owner' ? '👑 پنل مدیریت' : '🛡 پنل ادمین');
};

// ---------- تعویض بازیکن ----------
S.swapcat = async (u, t, chat) => {
  const pos = CAT[t];
  if (!pos) return api.send(chat, 'یکی از دسته‌ها را انتخاب کنید.');
  const team = await myTeam(u);
  const bench = team.players.filter((p) => p.slot === null && p.pos === pos);
  if (!bench.length) return api.send(chat, 'در این پست ذخیره ندارید.');
  return ask(chat, u, 'swap1', `کدام ${POS_FA[pos]} ذخیره وارد زمین شود؟`, [...bench.map((p, i) => [pl(p, i)]), [L.back]], { pos });
};

S.swap1 = async (u, t, chat) => {
  const team = await myTeam(u);
  const pos = u.ctx.pos;
  const bench = team.players.filter((p) => p.slot === null && p.pos === pos);
  const p = bench[parseInt(t, 10) - 1];
  if (!p) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const same = team.players.filter((x) => x.slot !== null && x.pos === pos);
  return ask(chat, u, 'swap2', `کدام بازیکن اصلی جای ${p.name} بیرون برود؟`, [...same.map((x, i) => [pl(x, i)]), [L.back]], {
    pos,
    bench: String(p._id),
  });
};

S.swap2 = async (u, t, chat) => {
  const team = await myTeam(u);
  const bp = team.players.id(u.ctx.bench);
  const same = team.players.filter((x) => x.slot !== null && x.pos === bp.pos);
  const out = same[parseInt(t, 10) - 1];
  if (!out) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  bp.slot = out.slot;
  out.slot = null;
  await team.save();
  return menu(chat, u, 'team', [bold(`✅ ${bp.name} جایگزین ${out.name} شد.`), '\n\n', quote(lineupText(team))]);
};

S.tac = async (u, t, chat) => {
  const team = await myTeam(u);
  if (STYLE_BTN[t]) {
    team.style = STYLE_BTN[t];
    await team.save();
    return api.send(chat, `✅ سبک بازی: ${STYLE_FA[team.style]}`);
  }
  const f = t.replace('📐 ', '');
  if (game.FORMS[f]) {
    if (!game.applyFormation(team, f)) return api.send(chat, '❌ برای این چیدمان بازیکن کافی ندارید.');
    await team.save();
    return api.send(chat, `✅ چیدمان ${f} اعمال شد.\n\n${lineupText(team)}`);
  }
  return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
};

S.upg = async (u, t, chat) => {
  const team = await myTeam(u);
  const p = team.players[parseInt(t, 10) - 1];
  if (!p) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const cur = p.lv ?? 0;
  if (cur >= MAX_PLAYER_LV) return api.send(chat, `این بازیکن به سقف لول (${MAX_PLAYER_LV}) رسیده است.`);
  const c = (cur + 1) * 150;
  if (team.coins < c) return api.send(chat, `❌ بودجه کافی نیست. هزینه: ${fmt(c)} میلیون تومان | موجودی: ${fmt(team.coins)}`);
  team.coins -= c;
  p.lv = cur + 1;
  await team.save();
  return ask(chat, u, 'upg', `✅ ${p.name} به LV ${p.lv} رسید. (−${fmt(c)} | باقی: ${fmt(team.coins)} میلیون تومان)`, [
    ...team.players.map((x, i) => [pl(x, i)]),
    [L.back],
  ]);
};

// ---------- فروشگاه ----------
S.packs = async (u, t, chat) => {
  const pk = PACKS.find((p) => t.includes(fmt(p.coins)) && t.includes(fmt(p.price)));
  if (!pk) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const team = await myTeam(u);
  const no = (await Order.countDocuments()) + 1;
  await Order.create({ no, kind: 'coins', uid: u.uid, teamId: team._id, teamName: team.name, coins: pk.coins, price: pk.price });
  for (const o of await User.find({ role: 'owner' }).lean()) api.send(o.uid, `🧾 سفارش #${no}: ${team.name} - ${fmt(pk.coins)} میلیون تومان`);
  return menu(
    chat,
    u,
    'shop',
    `🧾 سفارش #${no} ثبت شد.\n💰 ${fmt(pk.coins)} میلیون تومان | 💵 ${fmt(pk.price)} تومان\n\n✅ سفارش شما برای بررسی به مدیریت ارسال شد و پس از تایید، به بودجه باشگاه اضافه می‌شود.`,
  );
};

S.starcat = async (u, t, chat) => {
  const pos = VIP_CAT[t] || CAT[t];
  if (!pos) return api.send(chat, 'یکی از دسته‌ها را انتخاب کنید.');
  const stars = await starsIn(pos);
  if (!stars.length) return api.send(chat, 'در این دسته بازیکنی نیست.');
  return ask(
    chat,
    u,
    'buyStar',
    `🌟 بازیکنان VIP موجود در پست ${POS_FA[pos]}:\nبرای خرید روی نام بازیکن کلیک کنید.`,
    vipPlayerRows(stars, L.back),
    { pos },
  );
};

S.buyStar = async (u, t, chat) => {
  const team = await myTeam(u);
  const stars = await starsIn(u.ctx.pos);
  const s = findVipByBtn(stars, t) || stars[parseInt(t, 10) - 1];
  if (!s) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  if (team.players.some((p) => p.premium && p.name === s.name)) return api.send(chat, 'این بازیکن را قبلاً دارید.');
  const no = (await Order.countDocuments()) + 1;
  await Order.create({
    no,
    kind: 'player',
    uid: u.uid,
    teamId: team._id,
    teamName: team.name,
    price: s.price,
    starName: s.name,
    starPos: s.pos,
    starRating: s.rating,
  });
  for (const o of await User.find({ role: 'owner' }).lean()) {
    api.send(o.uid, `🧾 سفارش VIP #${no}: ${team.name} - ${s.name} (${fmt(s.price)} تومان)`);
  }
  return menu(
    chat,
    u,
    'shop',
    `🧾 سفارش #${no} ثبت شد.\n⭐ ${s.name} (LV ${s.lv || 15}) | 💵 ${fmt(s.price)} تومان\n\n✅ سفارش شما برای بررسی به مدیریت ارسال شد و پس از تایید، بازیکن به تیم شما اضافه می‌شود.`,
  );
};

// ---------- بازار نقل‌وانتقال ----------
S.sell1 = async (u, t, chat) => {
  const team = await myTeam(u);
  const p = team.players.filter((x) => x.slot === null)[parseInt(t, 10) - 1];
  if (!p) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  return ask(
    chat,
    u,
    'sell2',
    `قیمت فروش ${p.name} را (به میلیون تومان، حداقل ${MIN_SELL}) بنویسید.\n🔒 گرو: ۱۰٪ قیمت (حداقل ۲۰۰ میلیون تومان) از موجودی شما کسر و پس از فروش یا لغو برگردانده می‌شود.\n💸 کارمزد فروش: ۵٪`,
    [[L.back]],
    { pid: String(p._id) },
  );
};

S.sell2 = async (u, t, chat) => {
  const price = parseInt(en(t).replace(/[,٬]/g, ''), 10);
  if (isNaN(price) || price < MIN_SELL) return api.send(chat, `عدد معتبر (حداقل ${MIN_SELL}) بنویسید.`);
  const team = await myTeam(u);
  const p = team.players.id(u.ctx.pid);
  if (!p || p.slot !== null) return menu(chat, u, 'market', 'بازیکن در دسترس نیست.');
  const d = dep(price);
  if (team.coins < d) return api.send(chat, `❌ برای گرو ${fmt(d)} میلیون تومان لازم است. موجودی: ${fmt(team.coins)}`);
  const snap = { name: p.name, pos: p.pos, rating: p.rating, lv: p.lv ?? 0, premium: p.premium };
  team.coins -= d;
  team.players.pull(p._id);
  await team.save();
  const no = (await Listing.countDocuments()) + 1;
  await Listing.create({ no, sellerTeam: team._id, sellerUid: u.uid, sellerName: team.name, player: snap, price, deposit: d });
  return menu(chat, u, 'market', `✅ آگهی #${no} ثبت شد: ${snap.name} - ${fmt(price)} میلیون تومان\n🔒 گرو ${fmt(d)} میلیون تومان نگه داشته شد.`);
};

S.mbuy = async (u, t, chat) => {
  const l = (await Listing.find({ status: 'active', sellerUid: { $ne: u.uid } }).sort({ price: 1 }).limit(30))[parseInt(t, 10) - 1];
  if (!l) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const buyer = await myTeam(u);
  if (buyer.coins < l.price) return api.send(chat, `❌ بودجه کافی نیست. قیمت: ${fmt(l.price)} | موجودی: ${fmt(buyer.coins)}`);
  if (!(await Listing.findOneAndUpdate({ _id: l._id, status: 'active' }, { status: 'sold' }))) {
    return api.send(chat, 'این آگهی دیگر فعال نیست.');
  }
  buyer.coins -= l.price;
  buyer.players.push({ ...l.player, slot: null });
  await buyer.save();
  const seller = await Team.findById(l.sellerTeam);
  const fee = Math.round(l.price * FEE);
  const gain = l.price - fee + l.deposit;
  seller.coins += gain;
  await seller.save();
  api.send(l.sellerUid, `💸 ${l.player.name} فروخته شد!\n+${fmt(l.price - fee)} میلیون تومان (کارمزد ${fmt(fee)}) + برگشت گرو ${fmt(l.deposit)}`);
  await announce(transferAnnouncement(buyer.name, l.player.name));
  return menu(chat, u, 'market', `✅ ${l.player.name} به ذخیره‌های شما اضافه شد.`);
};

S.mcancel = async (u, t, chat) => {
  const m = t.match(/#(\d+)/);
  const l = m && (await Listing.findOneAndUpdate({ no: +m[1], sellerUid: u.uid, status: 'active' }, { status: 'cancelled' }));
  if (!l) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const team = await myTeam(u);
  team.players.push({ ...l.player, slot: null });
  team.coins += l.deposit;
  await team.save();
  return menu(chat, u, 'market', `✅ آگهی لغو شد. بازیکن و گرو (${fmt(l.deposit)} میلیون تومان) برگشت.`);
};

// ---------- پنل مدیریت و ادمین ----------
S.pCode = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  if (team.blocked) return api.send(chat, 'این باشگاه مسدود است.');
  if (team.ownerUid) return api.send(chat, 'این تیم صاحب دارد.');
  team.joinCode = code6();
  await team.save();
  return menu(chat, u, 'panel', [`✅ رمز ${team.name}:\n`, mono(team.joinCode), '\n\nروی رمز بزنید تا کپی شود.']);
};

S.pFree = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  if (team.ownerUid) await User.updateOne({ uid: team.ownerUid }, { teamId: null });
  team.ownerUid = null;
  team.joinCode = null;
  await team.save();
  return menu(chat, u, 'panel', `✅ ${team.name} آزاد شد (رمز قبلی باطل شد).`);
};

S.pCoins1 = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  return ask(
    chat,
    u,
    'pCoins2',
    `مبلغ بودجه (میلیون تومان) برای ${team.name} (منفی = کسر):`,
    [PACKS.slice(0, 3).map((p) => String(p.coins)), [L.pBackPanel]],
    { team: team.key },
  );
};

S.pCoins2 = async (u, t, chat) => {
  const n = parseInt(en(t).replace(/,/g, ''), 10);
  if (isNaN(n)) return api.send(chat, 'عدد وارد کنید.');
  const team = await Team.findOne({ key: u.ctx.team });
  team.coins = Math.max(0, team.coins + n);
  await team.save();
  if (team.ownerUid) api.send(team.ownerUid, `🪙 مدیریت ${fmt(n)} میلیون تومان اضافه کرد. موجودی: ${fmt(team.coins)}`);
  return menu(chat, u, 'panel', `✅ موجودی ${team.name}: ${fmt(team.coins)}`);
};

// شبیه‌سازی هفته (مطابق عکس ۲)
S.pSimWeek = async (u, t, chat) => {
  const w = parseInt(en(t).trim(), 10);
  if (isNaN(w) || w < 1) return api.send(chat, 'لطفاً شماره هفته را فقط به صورت عدد معتبر وارد کنید:');
  await api.send(chat, `⏳ در حال شبیه‌سازی بازی‌های هفته ${w}...`);
  const res = await game.simulateWeek(w);
  await api.send(chat, res.msg);
  return menu(chat, u, 'panel', 'به پنل مدیریت بازگشتید.');
};

// مدیریت باشگاه: افزودن، ویرایش، مسدود، حذف
S.cAdd1 = async (u, t, chat) => {
  if (t.length < 2 || t.length > 30) return api.send(chat, 'نام باشگاه معتبر (۲ تا ۳۰ کاراکتر) بنویسید:');
  if (await Team.findOne({ name: t.trim() })) return api.send(chat, 'باشگاهی با این نام وجود دارد. نام دیگری بنویسید:');
  return ask(chat, u, 'cAdd2', `قدرت پایه باشگاه «${t.trim()}» را بین ۵۰ تا ۹۵ وارد کنید (مثلاً 78):`, [['72', '76', '80', '84'], [L.pBackPanel]], {
    name: t.trim(),
  });
};

S.cAdd2 = async (u, t, chat) => {
  const base = parseInt(en(t).trim(), 10);
  if (isNaN(base) || base < 50 || base > 95) return api.send(chat, 'عددی بین ۵۰ تا ۹۵ وارد کنید:');
  const key = 'C' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const colors = ['#2563eb', '#dc2626', '#16a34a', '#eab308', '#7c3aed', '#0ea5e9', '#ea580c'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const abbr = key.slice(1, 4);
  const team = await Team.create({
    key,
    name: u.ctx.name,
    color,
    abbr,
    players: defaultPlayers(key, u.ctx.name, base),
  });
  return menu(chat, u, 'panel', `✅ باشگاه ${team.name} با قدرت پایه ${base} اضافه شد.`);
};

S.cBlock = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  team.blocked = !team.blocked;
  if (team.blocked && team.ownerUid) {
    await User.updateOne({ uid: team.ownerUid }, { teamId: null });
    team.ownerUid = null;
    team.joinCode = null;
  }
  await team.save();
  return menu(
    chat,
    u,
    'panel',
    team.blocked
      ? `🚫 باشگاه ${team.name} مسدود شد (در فصل جدید شرکت نمی‌کند).`
      : `✅ مسدودیت باشگاه ${team.name} برداشته شد.`,
  );
};

S.cDel1 = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  return ask(chat, u, 'cDel2', `⚠️ آیا از حذف کامل باشگاه «${team.name}» مطمئن هستید؟`, [[CONFIRM_DEL_CLUB], [L.pBackPanel]], {
    key: team.key,
  });
};

S.cDel2 = async (u, t, chat) => {
  if (t !== CONFIRM_DEL_CLUB) return api.send(chat, 'برای حذف، دکمه تایید را بزنید.');
  const team = await Team.findOne({ key: u.ctx.key });
  if (!team) return menu(chat, u, 'panel', 'باشگاه پیدا نشد.');
  if (team.ownerUid) await User.updateOne({ uid: team.ownerUid }, { teamId: null });
  await Fixture.deleteMany({ played: false, $or: [{ home: team._id }, { away: team._id }] });
  await Team.deleteOne({ _id: team._id });
  return menu(chat, u, 'panel', `🗑 باشگاه ${team.name} حذف شد.`);
};

S.cManage1 = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const rows = [
    ['✏️ تغییر نام', '🔑 ساخت رمز جدید'],
    ['🚫 مسدود / رفع مسدودیت', '🔓 آزادسازی مالک'],
    ...(u.role === 'owner' ? [['🪙 تغییر بودجه', '🗑 حذف باشگاه']] : [['🗑 حذف باشگاه']]),
    [L.pBackPanel],
  ];
  return ask(chat, u, 'cManage2', statusText(team), rows, { key: team.key });
};

S.cManage2 = async (u, t, chat) => {
  const team = await Team.findOne({ key: u.ctx.key });
  if (!team) return menu(chat, u, 'panel', 'باشگاه پیدا نشد.');
  if (t === '✏️ تغییر نام') return ask(chat, u, 'cRename', `نام جدید برای ${team.name} را بنویسید:`, [[L.pBackPanel]], { key: team.key });
  if (t === '🔑 ساخت رمز جدید') {
    if (team.blocked) return api.send(chat, 'ابتدا مسدودیت باشگاه را بردارید.');
    team.joinCode = code6();
    await team.save();
    return menu(chat, u, 'panel', [`✅ رمز جدید ${team.name}:\n`, mono(team.joinCode)]);
  }
  if (t === '🔓 آزادسازی مالک') {
    if (team.ownerUid) await User.updateOne({ uid: team.ownerUid }, { teamId: null });
    team.ownerUid = null;
    team.joinCode = null;
    await team.save();
    return menu(chat, u, 'panel', `✅ ${team.name} آزاد شد.`);
  }
  if (t === '🚫 مسدود / رفع مسدودیت') {
    team.blocked = !team.blocked;
    if (team.blocked && team.ownerUid) {
      await User.updateOne({ uid: team.ownerUid }, { teamId: null });
      team.ownerUid = null;
      team.joinCode = null;
    }
    await team.save();
    return menu(chat, u, 'panel', team.blocked ? `🚫 ${team.name} مسدود شد.` : `✅ مسدودیت ${team.name} برداشته شد.`);
  }
  if (t === '🪙 تغییر بودجه' && u.role === 'owner') {
    return ask(chat, u, 'pCoins2', `مبلغ بودجه (میلیون تومان) برای ${team.name} (منفی = کسر):`, [PACKS.slice(0, 3).map((p) => String(p.coins)), [L.pBackPanel]], {
      team: team.key,
    });
  }
  if (t === '🗑 حذف باشگاه') {
    return ask(chat, u, 'cDel2', `⚠️ آیا از حذف کامل باشگاه «${team.name}» مطمئن هستید؟`, [[CONFIRM_DEL_CLUB], [L.pBackPanel]], {
      key: team.key,
    });
  }
  return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
};

S.cRename = async (u, t, chat) => {
  if (t.length < 2 || t.length > 30) return api.send(chat, 'نام معتبر بنویسید.');
  const team = await Team.findOne({ key: u.ctx.key });
  if (!team) return menu(chat, u, 'panel', 'باشگاه پیدا نشد.');
  team.name = t.trim();
  await team.save();
  return menu(chat, u, 'panel', `✅ نام باشگاه به «${team.name}» تغییر یافت.`);
};

// اهدای VIP
S.pStar1 = async (u, t, chat) => {
  const team = await findTeam(t);
  if (!team) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  return ask(chat, u, 'pStarCat', `🌟 پست بازیکن VIP برای ${team.name} را انتخاب کنید:`, vipCatRows(L.pBackPanel), { team: team.key });
};

S.pStarCat = async (u, t, chat) => {
  const pos = VIP_CAT[t] || CAT[t];
  if (!pos) return api.send(chat, 'یکی از دسته‌ها را انتخاب کنید.');
  const stars = await starsIn(pos);
  if (!stars.length) return api.send(chat, 'در این دسته بازیکنی نیست.');
  return ask(chat, u, 'pStar2', `🌟 بازیکنان VIP موجود در پست ${POS_FA[pos]}:\nروی نام بازیکن کلیک کنید:`, vipPlayerRows(stars, L.pBackPanel), {
    team: u.ctx.team,
    pos,
  });
};

S.pStar2 = async (u, t, chat) => {
  const stars = await starsIn(u.ctx.pos);
  const s = findVipByBtn(stars, t) || stars[parseInt(t, 10) - 1];
  if (!s) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  return ask(
    chat,
    u,
    'pStarPhoto',
    '📸 عکس بازیکن را بفرستید (همان عکس اصلی، بدون ویرایش، در کانال/گروه منتشر می‌شود) یا «بدون عکس».',
    [[SKIP], [L.pBackPanel]],
    { team: u.ctx.team, star: String(s._id) },
  );
};

S.pStarPhoto = async (u, t, chat, m) => {
  const ph = await readPhoto(t, m);
  if (!ph) return api.send(chat, 'یک عکس بفرستید یا «بدون عکس» را بزنید.');
  const s = await Store.findById(u.ctx.star);
  const team = await Team.findOne({ key: u.ctx.team });
  team.players.push({ name: s.name, pos: s.pos, rating: s.rating, lv: s.lv || 15, premium: true, slot: null });
  await team.save();
  if (team.ownerUid) api.send(team.ownerUid, `⭐ بازیکن ویژه ${s.name} از طرف مدیریت به تیم شما اضافه شد!`);
  const r = await announce(transferAnnouncement(team.name, s.name), ph.id);
  return menu(chat, u, 'panel', `✅ ${s.name} به ${team.name} اضافه شد.\n${r}`);
};


S.vListCat = async (u, t, chat) => {
  const pos = VIP_CAT[t] || CAT[t];
  if (!pos) return api.send(chat, 'یکی از دسته‌ها را انتخاب کنید.');
  const stars = await starsIn(pos);
  if (!stars.length) return api.send(chat, 'در این دسته بازیکنی نیست.');
  return ask(chat, u, 'vListShow', `🌟 بازیکنان VIP موجود در پست ${POS_FA[pos]}:`, vipPlayerRows(stars, L.pBackPanel), { pos });
};

S.vListShow = async (u, t, chat) => {
  const stars = await starsIn(u.ctx.pos);
  const s = findVipByBtn(stars, t);
  if (!s) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  return api.send(chat, [bold(`⭐ ${s.name}`), '\n\n', quote(`📍 پست: ${POS_FA[s.pos]}\n🎖 لول: LV ${s.lv || 15}\n💵 قیمت: ${fmt(s.price)} تومان`)]);
};

// افزودن VIP به فروشگاه
S.ps1 = async (u, t, chat) => {
  const pos = CAT[t];
  if (!pos) return api.send(chat, 'یکی از دسته‌ها را انتخاب کنید.');
  return ask(chat, u, 'ps2', `✍️ مرحله ۲/۴ — نام بازیکن (${t}) را بنویسید:`, [[L.pBackPanel]], { pos });
};
S.ps2 = async (u, t, chat) => {
  if (t.length < 2 || t.length > 40) return api.send(chat, 'نام معتبر بنویسید.');
  return ask(chat, u, 'ps3', '⭐ مرحله ۳/۴ — امتیاز بازیکن (۶۰ تا ۹۹):', [[L.pBackPanel]], { ...u.ctx, name: t });
};
S.ps3 = async (u, t, chat) => {
  const r = parseInt(en(t), 10);
  if (isNaN(r) || r < 60 || r > 99) return api.send(chat, 'عددی بین ۶۰ تا ۹۹ بنویسید.');
  return ask(chat, u, 'ps4', '💵 مرحله ۴/۴ — قیمت واقعی به «تومان» (مثلاً 450000):', [[L.pBackPanel]], { ...u.ctx, rating: r });
};
S.ps4 = async (u, t, chat) => {
  const p = parseInt(en(t).replace(/[,٬]/g, ''), 10);
  if (isNaN(p) || p < 1000) return api.send(chat, 'قیمت معتبر به تومان بنویسید.');
  return ask(chat, u, 'pStorePhoto', '📸 عکس بازیکن را بفرستید یا «بدون عکس».', [[SKIP], [L.pBackPanel]], { ...u.ctx, price: p });
};
S.pStorePhoto = async (u, t, chat, m) => {
  const ph = await readPhoto(t, m);
  if (!ph) return api.send(chat, 'یک عکس بفرستید یا «بدون عکس» را بزنید.');
  const c = u.ctx;
  await Store.create({ name: c.name, pos: c.pos, rating: c.rating, lv: 15, price: c.price, photo: ph.id });
  const r = await announce(`⭐ بازیکن ویژه جدید در فروشگاه Global Kick!\n👤 ${c.name} | ${POS_FA[c.pos]} | ${c.rating}\n💵 قیمت: ${fmt(c.price)} تومان`, ph.id);
  return menu(chat, u, 'panel', `✅ به فروشگاه اضافه شد.\n${r}`);
};

S.pOrder = async (u, t, chat) => {
  const m = t.match(/#(\d+)/);
  const o = m && (await Order.findOne({ no: +m[1], status: 'pending' }));
  if (!o) return api.send(chat, 'از دکمه‌ها انتخاب کنید.');
  const ok = t.startsWith('✅');
  o.status = ok ? 'done' : 'rejected';
  await o.save();
  if (!ok) {
    api.send(o.uid, `❌ سفارش #${o.no} رد شد.`);
    return menu(chat, u, 'panel', '❌ رد شد.');
  }
  const team = await Team.findById(o.teamId);
  if (o.kind === 'player') {
    team.players.push({ name: o.starName, pos: o.starPos, rating: o.starRating, lv: 15, premium: true, slot: null });
    api.send(o.uid, `✅ سفارش #${o.no} تایید شد. ⭐ ${o.starName} به ذخیره‌های شما اضافه شد.`);
    await announce(transferAnnouncement(team.name, o.starName));
  } else {
    team.coins += o.coins;
    api.send(o.uid, `✅ سفارش #${o.no} تایید شد. ${fmt(o.coins)} میلیون تومان اضافه شد.`);
  }
  await team.save();
  return menu(chat, u, 'panel', '✅ تایید و اعمال شد.');
};

S.pCast = async (u, t, chat) => {
  const [ch, grp] = await Promise.all([getChannel(), getGroup()]);
  const targets = [...new Set([ch, grp].filter(Boolean))];
  if (!targets.length) return menu(chat, u, 'panel', '⚠️ گروه یا کانالی متصل نشده است.');
  await Promise.allSettled(targets.map((c) => api.send(c, `📢 ${t}`)));
  return menu(chat, u, 'panel', '✅ در گروه و کانال منتشر شد.');
};

S.pChan = async (u, t, chat) => {
  const ch = t.trim();
  const isAdmin = await api.isBotAdminInGroup(ch);
  if (!isAdmin) {
    return api.send(chat, '❌ ربات در این کانال ادمین نیست یا شناسه اشتباه است! ابتدا ربات را در کانال ادمین کنید و دوباره شناسه را بفرستید:');
  }
  await setSetting('channel', ch);
  await api.send(ch, '✅ ربات Global Kick به این کانال متصل شد.');
  return menu(chat, u, 'panel', '✅ کانال با موفقیت ثبت شد و پیام تست ارسال گردید.');
};

S.pSched = async (u, t, chat) => {
  const m = en(t).match(/(\d{1,2}):(\d{2})/);
  if (!m || +m[1] > 23 || +m[2] > 59) return api.send(chat, 'قالب اشتباه. مثال: 14:00');
  await setSetting('schedule', { start: `${m[1].padStart(2, '0')}:${m[2]}` });
  await game.assignTimes();
  const times = await game.slotTimes();
  await game.broadcast(`⏰ زمان‌بندی مسابقات Global Kick\nهر روز ۶ هفته در ساعت‌های: ${times.map(game.fmtSlot).join(' | ')}`);
  return menu(chat, u, 'panel', `✅ ثبت شد. نوبت‌های روزانه: ${times.map(game.fmtSlot).join(' | ')}`);
};

S.pSeason = async (u, t, chat) => {
  if (t !== CONFIRM_SEASON) return api.send(chat, 'برای شروع، دکمه تایید را بزنید.');
  const s = await getSetting('season');
  const sd = await game.startSeason((s?.no || 0) + 1);
  return menu(
    chat,
    u,
    'panel',
    sd ? `✅ فصل جدید قرعه‌کشی و شروع شد. روز اول: ${sd}\nبرنامه در گروه اعلام شد.` : '⚠️ حداقل ۲ باشگاه فعال لازم است.',
  );
};

async function route(u, t, chat, m) {
  if (t === '/start') return menu(chat, u, 'main', '⚽ به Global Kick خوش آمدید!\nورود به تیم: /team');
  if (t === '/team') return ask(chat, u, 'join', 'رمز تیم را بفرستید:', [[L.back]]);
  if (t === '/panel') {
    return isStaff(u)
      ? menu(chat, u, 'panel', u.role === 'owner' ? '👑 پنل مدیریت' : '🛡 پنل ادمین')
      : ask(chat, u, 'pass', '🔐 رمز پنل را وارد کنید:', [[L.back]]);
  }
  if (t === L.back) return menu(chat, u, 'main');
  if (t === L.pBackPanel && isStaff(u)) return menu(chat, u, 'panel', 'به پنل مدیریت بازگشتید.');
  if (t === L.pExitPanel) return logout(u, chat, '🚪 از پنل مدیریت خارج شدید. برای شروع دوباره /start بزنید.');

  if (MENU_TEXTS.has(t)) {
    if (u.state !== null) {
      u.state = null;
      await u.save();
    }
  } else if (u.state && S[u.state]) {
    return S[u.state](u, t, chat, m);
  }

  switch (t) {
    case L.help:
      return api.send(chat, HELP);
    case L.creator:
      return api.send(chat, CREATOR_INFO);
    case L.table:
      return game.sendTable(chat);
    case L.fixtures:
      return api.send(chat, await game.upcomingText());
  }

  const staff = isStaff(u);
  const owner = u.role === 'owner';
  const needTeam = () => api.send(chat, '⚠️ هنوز تیم ندارید. با /team و رمز تیم وارد شوید.');
  const team = await myTeam(u);

  switch (t) {
    case L.myTeam:
      if (!team) return needTeam();
      if (!team.managerName) {
        const uname = await api.getUserDisplayName(chat, m, u.uid);
        if (uname) {
          team.managerName = uname;
          await team.save();
        }
      }
      return menu(chat, u, 'team', statusText(team));
    case L.upgradeMenu:
      return team ? menu(chat, u, 'upgrade', '⬆️ کدام بخش تیم را ارتقا می‌دهید؟') : needTeam();
    case L.myCode:
      return team
        ? api.send(chat, ['🔑 رمز تیم شما (روی رمز بزنید تا کپی شود):\n', team.joinCode ? mono(team.joinCode) : '—', '\n\nبرای ورود دوباره: /team'])
        : needTeam();
    case L.leave: {
      if (!team) return needTeam();
      const c = team.joinCode;
      team.ownerUid = null;
      await team.save();
      return logout(Object.assign(u, { teamId: null, role: staff ? u.role : 'user' }), chat, [
        `🚪 از تیم ${team.name} خارج شدید.\nبرای ورود دوباره /team و این رمز:\n`,
        c ? mono(c) : '—',
      ]);
    }
    case L.swap:
      if (!team) return needTeam();
      return ask(chat, u, 'swapcat', 'کدام پست؟', catRows());
    case L.tactic:
      if (!team) return needTeam();
      return ask(
        chat,
        u,
        'tac',
        `🧠 تاکتیک: ${team.formation || '4-3-3'} | ${STYLE_FA[team.style || 'balanced']}\n\n📐 چیدمان: بهترین بازیکنان هر پست خودکار انتخاب می‌شوند.`,
        [...chunk(FORM_BTN, 3), Object.keys(STYLE_BTN), [L.back]],
      );
    case L.upPlayer:
      if (!team) return needTeam();
      return ask(chat, u, 'upg', `کدام بازیکن +۱ لول شود؟ (سقف LV 15 | هزینه = (LV+۱)×۱۵۰ میلیون تومان)\n💰 ${fmt(team.coins)} میلیون تومان`, [
        ...team.players.map((p, i) => [pl(p, i)]),
        [L.back],
      ]);
    case L.upCoach:
    case L.upMedical:
    case L.upFitness:
    case L.upMgmt:
    case L.upStadium: {
      if (!team) return needTeam();
      const map = {
        [L.upCoach]: 'coach',
        [L.upMedical]: 'medical',
        [L.upFitness]: 'fitness',
        [L.upMgmt]: 'management',
        [L.upStadium]: 'stadium',
      };
      const f = map[t];
      const cur = team[f] || 1;
      if (cur >= MAXLV) return api.send(chat, 'به سقف سطح رسیده.');
      const c = cur * 600;
      if (team.coins < c) return api.send(chat, `❌ بودجه کافی نیست. هزینه: ${fmt(c)} میلیون تومان | موجودی: ${fmt(team.coins)}`);
      team.coins -= c;
      team[f] = cur + 1;
      await team.save();
      return api.send(chat, `✅ ${t} به سطح ${team[f]} ارتقا یافت (−${fmt(c)} | باقی: ${fmt(team.coins)} میلیون تومان)`);
    }
    case L.shop:
      return team ? menu(chat, u, 'shop', '🛒 فروشگاه') : needTeam();
    case L.packs:
      if (!team) return needTeam();
      return ask(chat, u, 'packs', packsText(), [...PACKS.map((p) => [`🪙 ${fmt(p.coins)} میلیون تومان — ${fmt(p.price)} تومان`]), [L.back]]);
    case L.stars:
      if (!team) return needTeam();
      return ask(
        chat,
        u,
        'starcat',
        '🌟 به VIP Market خوش آمدید!\nبازیکنان افسانه‌ای فوتبال را با قیمت ویژه خریداری کنید.',
        vipCatRows(L.back),
      );
    case L.market:
      return team
        ? menu(chat, u, 'market', ['🔁 بازار نقل‌وانتقال\n\n', quote('فروش بازیکن نیازمند گرو (۱۰٪ قیمت) است.\nکارمزد فروش: ۵٪')])
        : needTeam();
    case L.mSell: {
      if (!team) return needTeam();
      const bench = team.players.filter((p) => p.slot === null);
      if (!bench.length) return api.send(chat, 'ذخیره‌ای برای فروش ندارید.');
      return ask(chat, u, 'sell1', `کدام ذخیره را بفروشید؟\n💰 موجودی: ${fmt(team.coins)}`, [...bench.map((p, i) => [pl(p, i)]), [L.back]]);
    }
    case L.mBuy: {
      if (!team) return needTeam();
      const ls = await Listing.find({ status: 'active', sellerUid: { $ne: u.uid } }).sort({ price: 1 }).limit(30).lean();
      if (!ls.length) return api.send(chat, 'فعلاً آگهی‌ای نیست.');
      const row = (l, i) => `${i + 1}) ${l.player.premium ? '⭐' : ''}${l.player.name} | ${POS_FA[l.player.pos]} | ${l.player.rating} | ${fmt(l.price)} میلیون تومان`;
      return ask(chat, u, 'mbuy', `🛍 آگهی‌ها (موجودی شما: ${fmt(team.coins)})`, [...ls.map((l, i) => [row(l, i)]), [L.back]]);
    }
    case L.mMine: {
      if (!team) return needTeam();
      const ls = await Listing.find({ sellerUid: u.uid, status: 'active' }).lean();
      if (!ls.length) return api.send(chat, 'آگهی فعالی ندارید.');
      return ask(
        chat,
        u,
        'mcancel',
        ls.map((l) => `#${l.no} ${l.player.name} - ${fmt(l.price)} میلیون تومان`).join('\n') + '\n\nبرای لغو انتخاب کنید:',
        [...ls.map((l) => [`❌ لغو #${l.no}`]), [L.back]],
      );
    }
  }

  if (staff) {
    const getAll = () => Team.find().select('key name ownerUid blocked joinCode').sort({ name: 1 }).lean();
    switch (t) {
      // زیرمنوهای شاخه‌های اصلی
      case L.pClubMgmt:
        return menu(chat, u, owner ? 'clubMgmtOwner' : 'clubMgmtAdmin', '🏟 مدیریت باشگاه‌ها');
      case L.pLeagueMgmt:
        return menu(chat, u, 'leagueMgmt', '🏆 مدیریت لیگ و مسابقات');
      case L.pClubSettings:
        return menu(chat, u, 'clubSettings', '⚙️ تنظیمات باشگاه‌ها');
      case L.pVipStoreMgmt:
        if (owner) return menu(chat, u, 'vipStoreMgmt', '🎁 مدیریت VIP و فروشگاه');
        break;
      case L.pGroupMgmt:
        if (owner) return menu(chat, u, 'groupMgmt', '💬 تنظیمات گروه و کانال');
        break;

      // عملیات لیگ و بازی‌ها
      case L.pDrawSeason:
        return ask(
          chat,
          u,
          'pSeason',
          '⚠️ با قرعه‌کشی فصل جدید، جدول ریست و برنامه ۵۸ هفته‌ای (رفت‌وبرگشت) ساخته می‌شود. تایید می‌کنید؟',
          [[CONFIRM_SEASON], [L.pBackPanel]],
        );
      case L.pSimWeek: {
        const s = await getSetting('season');
        const activeCount = await Team.countDocuments({ blocked: { $ne: true } });
        const dateStr = (s?.startDate || new Date().toISOString().slice(0, 10)).replace(/-/g, '/');
        return ask(
          chat,
          u,
          'pSimWeek',
          [bold('⚽ شبیه‌سازی هفته'), '\n\n', quote(`فصل فعال: فصل ${s?.teamCount || activeCount} تیمی - ${dateStr}`), '\nلطفاً شماره هفته مورد نظر را وارد کنید (فقط عدد):'],
          [[L.pBackPanel]],
        );
      }
      case L.pInspectLeague:
        return api.send(chat, await game.inspectSchedule());
      case L.pKnockout: {
        const r = await game.startKnockout();
        return api.send(chat, r.msg);
      }
      case L.pDeleteKO:
        return api.send(chat, await game.deleteKnockout());
      case L.lSched: {
        const sc = await getSetting('schedule');
        const times = await game.slotTimes();
        return ask(
          chat,
          u,
          'pSched',
          `⏰ شروع فعلی: ${sc?.start || cfg.defaultStart} (${times.map(game.fmtSlot).join(' | ')})\n\nهر نوبت ساعت = ۱ هفته بازی‌ها.\nبرای تغییر ساعت شروع، ساعت جدید را بفرستید (مثلاً 14:00):`,
          [[L.pBackPanel]],
        );
      }

      // عملیات باشگاه‌ها
      case L.pGetCode:
        return ask(chat, u, 'pCode', 'تیم بدون صاحب را انتخاب کنید:', teamRows((await getAll()).filter((x) => !x.ownerUid && !x.blocked), L.pBackPanel));
      case L.cFree:
        return ask(chat, u, 'pFree', 'کدام تیم آزاد شود؟', teamRows((await getAll()).filter((x) => x.ownerUid), L.pBackPanel));
      case L.cAdd:
        return ask(chat, u, 'cAdd1', '➕ نام باشگاه جدید را بنویسید:', [[L.pBackPanel]]);
      case L.cManage:
        return ask(chat, u, 'cManage1', 'کدام باشگاه را مدیریت می‌کنید؟', teamRows(await getAll(), L.pBackPanel));
      case L.cBlock:
        return ask(chat, u, 'cBlock', 'کدام باشگاه مسدود / رفع مسدودیت شود؟', teamRows(await getAll(), L.pBackPanel));
      case L.cDelete:
        return ask(chat, u, 'cDel1', 'کدام باشگاه حذف شود؟', teamRows(await getAll(), L.pBackPanel));
      case L.cListCodes: {
        const segs = ['🔑 وضعیت و رمز باشگاه‌ها:\n\n'];
        (await getAll()).forEach((x) => segs.push(`${teamBtn(x)}: `, x.joinCode ? mono(x.joinCode) : '—', x.ownerUid ? ' 👤\n' : '\n'));
        return api.send(chat, segs);
      }
      case L.pGiftVip:
        return ask(chat, u, 'pStar1', 'تیم را انتخاب کنید:', teamRows((await getAll()).filter((x) => !x.blocked), L.pBackPanel));
    }
  }

  if (owner) {
    switch (t) {
      case L.cCoins:
        return ask(chat, u, 'pCoins1', 'تیم را انتخاب کنید:', teamRows(await Team.find().select('name blocked').sort({ name: 1 }).lean(), L.pBackPanel));
      case L.vList:
        return ask(chat, u, 'vListCat', '🌟 لیست بازیکنان VIP\nپست مورد نظر را انتخاب کنید:', vipCatRows(L.pBackPanel));
      case L.vAddStore:
        return ask(chat, u, 'ps1', '🆕 ساخت بازیکن ویژه\n\n📍 مرحله ۱/۴ — پست بازیکن:', catRows(L.pBackPanel));
      case L.gStatus: {
        const [ch, grp] = await Promise.all([getChannel(), getGroup()]);
        return api.send(
          chat,
          `📊 وضعیت اتصال:\n` +
            `• گروه: ${grp ? '✅ متصل' : '⚠️ متصل نیست'}\n` +
            `• کانال: ${ch ? '✅ متصل' : '⚠️ متصل نیست'}\n\n` +
            'برای اتصال گروه یا کانال:\n۱) ربات را اضافه و ادمین کنید.\n۲) داخل گروه/کانال دستور /connect را بزنید (یا از «🔗 ثبت کانال» شناسه کانال را بدهید).',
        );
      }
      case L.gSetChan:
        return ask(chat, u, 'pChan', 'شناسه (chat_id) کانال را بفرستید (ربات باید در کانال ادمین باشد):', [[L.pBackPanel]]);
      case L.gCast:
        return ask(chat, u, 'pCast', 'متن پیام برای ارسال به «گروه و کانال» را بنویسید:', [[L.pBackPanel]]);
      case L.vOrders: {
        const os = await Order.find({ status: 'pending' }).lean();
        if (!os.length) return api.send(chat, 'سفارشی در انتظار نیست.');
        return ask(
          chat,
          u,
          'pOrder',
          os.map((o) => `#${o.no} ${o.teamName}: ${o.kind === 'player' ? '⭐ ' + o.starName : fmt(o.coins) + ' میلیون تومان'} / ${fmt(o.price)} تومان`).join('\n'),
          [...os.map((o) => [`✅ تایید #${o.no}`, `❌ رد #${o.no}`]), [L.pBackPanel]],
        );
      }
    }
  }

  return api.send(chat, 'از دکمه‌های منو استفاده کنید یا /start بزنید.', MENUS.main);
}

async function handle(upd) {
  const m = upd.new_message;
  if (!m || upd.type !== 'NewMessage') return;
  const chat = upd.chat_id;
  const text = (m.text || '').trim();
  if (!text && !m.file) return;
  const uid = m.sender_id || chat;
  const u = (await User.findOne({ uid })) || (await User.create({ uid }));
  if (chat.startsWith('g') || chat.startsWith('c')) {
    const isChannel = chat.startsWith('c');
    if (text === '/connect' || text === '/setgroup' || text === '/setchannel') {
      if (!isStaff(u)) {
        return api.send(chat, '⚠️ ابتدا در پیوی ربات دستور /panel را بزنید و وارد پنل مدیریت شوید، سپس /connect را ارسال کنید.');
      }
      const isAdmin = await api.isBotAdminInGroup(chat);
      if (!isAdmin) {
        return api.send(chat, `❌ ربات در این ${isChannel ? 'کانال' : 'گروه'} ادمین نیست! لطفاً ابتدا ربات را ادمین کنید و دوباره /connect را بزنید.`);
      }
      await setSetting(isChannel ? 'channel' : 'group', chat);
      return api.send(chat, `✅ ربات با موفقیت به این ${isChannel ? 'کانال' : 'گروه'} متصل شد و دسترسی ادمین تایید گردید. نتایج و جدول بازی‌ها همزمان ارسال می‌شود.`);
    }
    const [connectedGroup, connectedChannel] = await Promise.all([getGroup(), getChannel()]);
    if ((connectedGroup === chat || connectedChannel === chat) && (text === '/table' || text === 'جدول' || text === L.table)) {
      return game.sendTable(chat);
    }
    return;
  }
  return route(u, text, chat, m);
}

module.exports = { handle };
