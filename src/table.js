const fs = require('fs');
const os = require('os');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const FONT_FILE = path.join(PUBLIC_DIR, 'IRANSansWeb.ttf');

// پیکربندی fontconfig در لینوکس/رندر برای شناسایی قطعی فونت IRANSansWeb
if (fs.existsSync(FONT_FILE) && !process.env.FONTCONFIG_FILE && fs.existsSync('/etc/fonts/fonts.conf')) {
  const confPath = path.join(os.tmpdir(), 'globalkick-fonts.conf');
  const conf = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <include>/etc/fonts/fonts.conf</include>
  <dir>${PUBLIC_DIR.replace(/&/g, '&amp;')}</dir>
</fontconfig>`;
  try {
    fs.writeFileSync(confPath, conf, 'utf8');
    process.env.FONTCONFIG_FILE = confPath;
  } catch {}
}

const sharp = require('sharp');
sharp.cache({ memory: 64, files: 0 });
sharp.concurrency(1);
const { Team, getSetting } = require('./db');

const esc = (s) =>
  String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

const FONT = "'IRANSansWeb', IRANSans, Vazirmatn, 'Noto Sans Arabic', Tahoma, 'DejaVu Sans', sans-serif";
const FONT_B64 = fs.existsSync(FONT_FILE) ? fs.readFileSync(FONT_FILE).toString('base64') : '';
const FONT_STYLE = FONT_B64
  ? `<defs><style>@font-face{font-family:'IRANSansWeb';src:url('data:font/ttf;base64,${FONT_B64}') format('truetype');font-weight:normal;font-style:normal;}</style></defs>`
  : '';

// خروجی با کیفیت بالا (PNG تمام‌رنگی و وضوح بالا)
const renderPng = (svg) =>
  sharp(Buffer.from(svg), { density: 144 })
    .png({ compressionLevel: 6 })
    .toBuffer();

async function sortedTeams() {
  const teams = await Team.find({ blocked: { $ne: true } })
    .select('key name color abbr p w d l gf ga pts')
    .lean();
  return teams.sort(
    (a, b) =>
      b.pts - a.pts ||
      b.gf - b.ga - (a.gf - a.ga) ||
      b.gf - a.gf ||
      a.name.localeCompare(b.name, 'fa'),
  );
}

const TABLE_CACHE = new Map();
const TABLE_CACHE_TTL = 15000;
function invalidateTableCache() { TABLE_CACHE.clear(); }

async function tableImage(customTitle) {
  const cacheKey = customTitle || '__default__';
  const hit = TABLE_CACHE.get(cacheKey);
  if (hit && Date.now() - hit.at < TABLE_CACHE_TTL) return hit.buf;
  const [teams, season] = await Promise.all([sortedTeams(), getSetting('season')]);
  const dateStr = (season?.startDate || new Date().toISOString().slice(0, 10)).replace(/-/g, '/');
  const title = customTitle || `فصل ${teams.length} تیمی - ${dateStr}`;

  const W = 920;
  const RH = 36;
  const headerY = 76;
  const top = 114;
  const H = top + teams.length * RH + 48;

  const cols = [
    ['امتیاز', 68],
    ['تفاضل', 142],
    ['خورده', 214],
    ['زده', 278],
    ['باخت', 340],
    ['مساوی', 402],
    ['برد', 462],
    ['بازی', 520],
  ];

  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="${FONT}">
${FONT_STYLE}
<rect width="100%" height="100%" fill="#0b1220"/>
<text x="${W / 2}" y="44" font-size="25" font-weight="bold" fill="#f8fafc" text-anchor="middle">${esc(fa(title))}</text>
<line x1="20" y1="62" x2="${W - 20}" y2="62" stroke="#1e293b" stroke-width="1"/>
<text x="875" y="${headerY + 18}" font-size="16" font-weight="bold" fill="#94a3b8" text-anchor="middle">رتبه</text>
<text x="750" y="${headerY + 18}" font-size="16" font-weight="bold" fill="#94a3b8" text-anchor="middle">تیم</text>`;

  cols.forEach(([label, x]) => {
    s += `<text x="${x}" y="${headerY + 18}" font-size="16" font-weight="bold" fill="#94a3b8" text-anchor="middle">${label}</text>`;
  });

  teams.forEach((t, i) => {
    const rowTop = top + i * RH;
    const textY = rowTop + 24;
    const gd = t.gf - t.ga;
    const gdStr = gd > 0 ? `+${gd}` : `${gd}`;
    const isTop3 = i < 3;
    const fill = isTop3 ? '#132242' : i % 2 ? '#111b2e' : '#0e1627';
    const stroke = isTop3 ? ' stroke="#2563eb" stroke-width="2"' : '';

    s += `<rect x="18" y="${rowTop + 1}" width="${W - 36}" height="${RH - 3}" rx="5" fill="${fill}"${stroke}/>`;
    s += `<text x="875" y="${textY}" font-size="16" font-weight="${isTop3 ? 'bold' : 'normal'}" fill="#cbd5e1" text-anchor="middle">${fa(i + 1)}</text>`;

    s += `<text x="828" y="${textY}" font-size="17" font-weight="${isTop3 ? 'bold' : 'normal'}" fill="#f8fafc" text-anchor="end">${esc(t.name)}</text>`;

    const vals = [t.pts, gdStr, t.ga, t.gf, t.l, t.d, t.w, t.p];
    cols.forEach(([, x], k) => {
      const isPts = k === 0;
      const isGd = k === 1;
      const color = isPts ? '#f8fafc' : isGd ? (gd > 0 ? '#e2e8f0' : gd < 0 ? '#cbd5e1' : '#94a3b8') : '#e2e8f0';
      s += `<text x="${x}" y="${textY}" font-size="16" font-weight="${isPts ? 'bold' : 'normal'}" fill="${color}" text-anchor="middle">${fa(vals[k])}</text>`;
    });
  });

  const footerY = top + teams.length * RH + 30;
  s += `<text x="${W / 2}" y="${footerY}" font-size="15" fill="#94a3b8" text-anchor="middle">تعداد تیم‌ها: ${fa(teams.length)} | به‌روزرسانی: امروز</text>`;

  const buf = await renderPng(s + '</svg>');
  TABLE_CACHE.set(cacheKey, { at: Date.now(), buf });
  return buf;
}

const cnt = (arr) => {
  const m = {};
  arr.forEach((x) => (m[x] = (m[x] || 0) + 1));
  return Object.entries(m).map(([n, c]) => (c > 1 ? `${n} ×${c}` : n));
};

async function resultImage({ title, home, away, hg, ag, hs, as, note }) {
  const a = cnt(hs).slice(0, 6);
  const b = cnt(as).slice(0, 6);
  const H = 200 + Math.max(a.length, b.length) * 28;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${H}" font-family="${FONT}">
${FONT_STYLE}
<rect width="720" height="${H}" fill="#0b1220"/><rect width="720" height="60" fill="#172554"/>
<text x="360" y="39" font-size="22" font-weight="bold" fill="#fff" text-anchor="middle">${esc(fa(title))}</text>
<text x="170" y="125" font-size="26" fill="#fff" text-anchor="middle">${esc(home)}</text>
<text x="550" y="125" font-size="26" fill="#fff" text-anchor="middle">${esc(away)}</text>
<text x="360" y="130" font-size="64" font-weight="bold" fill="#facc15" text-anchor="middle">${fa(hg)} - ${fa(ag)}</text>`;
  if (note) s += `<text x="360" y="168" font-size="18" fill="#93c5fd" text-anchor="middle">${esc(note)}</text>`;
  a.forEach((n, i) => (s += `<text x="170" y="${205 + i * 28}" font-size="19" fill="#cbd5e1" text-anchor="middle">⚽ ${esc(n)}</text>`));
  b.forEach((n, i) => (s += `<text x="550" y="${205 + i * 28}" font-size="19" fill="#cbd5e1" text-anchor="middle">⚽ ${esc(n)}</text>`));
  const buf = await renderPng(s + '</svg>');
  TABLE_CACHE.set(cacheKey, { at: Date.now(), buf });
  return buf;
}

module.exports = { tableImage, resultImage, sortedTeams, invalidateTableCache };
