const mongoose = require('mongoose');
const { Schema } = mongoose;
const cfg = require('./config');
const { TEAMS, defaultPlayers, STARS } = require('./data');

const PlayerS = new Schema({
  name: String,
  pos: String,
  rating: Number,
  lv: { type: Number, default: 0 },
  premium: { type: Boolean, default: false },
  slot: { type: Number, default: null },
  goals: { type: Number, default: 0 },
  injury: { type: Number, default: 0 }, // تعداد بازی باقی‌مانده از مصدومیت
});

const TeamS = new Schema({
  key: { type: String, unique: true },
  name: String,
  color: { type: String, default: '#3b82f6' },
  abbr: { type: String, default: '' },
  blocked: { type: Boolean, default: false }, // مسدود بودن باشگاه
  joinCode: { type: String, default: null },
  ownerUid: { type: String, default: null },
  managerName: { type: String, default: null },
  stadiumName: { type: String, default: null },
  coins: { type: Number, default: cfg.startCoins },
  coach: { type: Number, default: 1 },
  medical: { type: Number, default: 1 },
  fitness: { type: Number, default: 1 },
  management: { type: Number, default: 1 },
  staff: { type: Number, default: 1 },
  stadium: { type: Number, default: 1 },
  players: [PlayerS],
  formation: { type: String, default: '4-3-3' },
  style: { type: String, default: 'balanced' },
  p: { type: Number, default: 0 },
  w: { type: Number, default: 0 },
  d: { type: Number, default: 0 },
  l: { type: Number, default: 0 },
  gf: { type: Number, default: 0 },
  ga: { type: Number, default: 0 },
  pts: { type: Number, default: 0 },
});
TeamS.index({ blocked: 1, pts: -1 });
TeamS.index({ name: 1 });
TeamS.index({ ownerUid: 1 });
TeamS.index({ joinCode: 1 });

const UserS = new Schema({
  uid: { type: String, unique: true },
  role: { type: String, default: 'user' },
  teamId: { type: Schema.Types.ObjectId, default: null },
  state: { type: String, default: null },
  ctx: { type: Schema.Types.Mixed, default: {} },
});

const StoreS = new Schema({
  name: String,
  pos: String,
  rating: Number,
  lv: { type: Number, default: 15 },
  price: Number,
  photo: String,
}); // قیمت: تومان

const OrderS = new Schema(
  {
    no: Number,
    kind: { type: String, default: 'coins' }, // coins | player
    uid: String,
    teamId: Schema.Types.ObjectId,
    teamName: String,
    coins: Number,
    price: Number,
    starName: String,
    starPos: String,
    starRating: Number,
    status: { type: String, default: 'pending' },
  },
  { timestamps: true },
);
OrderS.index({ status: 1 });

const ListingS = new Schema(
  {
    no: Number,
    sellerTeam: Schema.Types.ObjectId,
    sellerUid: String,
    sellerName: String,
    player: Schema.Types.Mixed,
    price: Number,
    deposit: Number,
    status: { type: String, default: 'active' },
  },
  { timestamps: true },
);
ListingS.index({ status: 1, price: 1 });

const SettingS = new Schema({
  key: { type: String, unique: true },
  value: Schema.Types.Mixed,
});

const FixtureS = new Schema({
  season: Number,
  stage: { type: String, default: 'L' },
  day: Number, // شماره هفته در لیگ یا روز حذفی
  idx: Number,
  slot: Number,
  at: Date,
  home: Schema.Types.ObjectId,
  away: Schema.Types.ObjectId,
  played: { type: Boolean, default: false },
  hg: Number,
  ag: Number,
  pw: Schema.Types.ObjectId,
  pen: String,
  injuries: { type: [String], default: [] },
});
FixtureS.index({ played: 1, at: 1, idx: 1 });
FixtureS.index({ season: 1, day: 1, idx: 1 });
FixtureS.index({ season: 1, stage: 1, idx: 1 });

const M = {
  Team: mongoose.model('Team', TeamS),
  User: mongoose.model('User', UserS),
  Store: mongoose.model('Store', StoreS),
  Order: mongoose.model('Order', OrderS),
  Listing: mongoose.model('Listing', ListingS),
  Setting: mongoose.model('Setting', SettingS),
  Fixture: mongoose.model('Fixture', FixtureS),
};

// کش تنظیمات در حافظه برای افزایش سرعت
const settingsCache = new Map();

M.getSetting = async (k) => {
  if (settingsCache.has(k)) return settingsCache.get(k);
  const val = (await M.Setting.findOne({ key: k }).lean())?.value;
  settingsCache.set(k, val);
  return val;
};

M.setSetting = async (k, v) => {
  settingsCache.set(k, v);
  return M.Setting.updateOne({ key: k }, { value: v }, { upsert: true });
};

M.getChannel = async () => (await M.getSetting('channel')) || cfg.channel;
M.getGroup = async () => (await M.getSetting('group')) || cfg.group;

M.connect = async () => {
  await mongoose.connect(cfg.mongo, { maxPoolSize: 10, minPoolSize: 2, serverSelectionTimeoutMS: 10000, socketTimeoutMS: 45000 });
  if ((await M.Team.countDocuments()) === 0) {
    await M.Team.insertMany(
      TEAMS.map(([key, name, base, color, abbr]) => ({
        key,
        name,
        color,
        abbr,
        players: defaultPlayers(key, name, base),
      })),
    );
    console.log(`✅ ${TEAMS.length} باشگاه پیش‌فرض ساخته شد`);
  }

  // مهاجرت یک‌باره: اسم‌های عمومی قدیمی به اسم واقعی‌نما
  if (!(await M.getSetting('migrated_v1'))) {
    const GENERIC = /^(دروازه‌بان|مدافع|هافبک|مهاجم) \d+ /;
    for (const t of await M.Team.find()) {
    const def = TEAMS.find((x) => x[0] === t.key);
    const base = def?.[2] || 75;
    const fresh = defaultPlayers(t.key, t.name, base);
    let ch = false;
    t.players.forEach((p, i) => {
      if (!p.premium && GENERIC.test(p.name) && fresh[i]) {
        p.name = fresh[i].name;
        ch = true;
      }
    });
    if (!t.color && def?.[3]) {
      t.color = def[3];
      ch = true;
    }
    if (!t.abbr && def?.[4]) {
      t.abbr = def[4];
      ch = true;
    }
      if (ch) await t.save();
    }
    await M.setSetting('migrated_v1', true);
  }

  if ((await M.Store.countDocuments()) === 0 && STARS.length) {
    await M.Store.insertMany(STARS);
  }
};

module.exports = M;
