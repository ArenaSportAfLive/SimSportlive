// سرور آزمایشی محلی:  node --no-warnings scripts/dev/server.mjs   →  http://localhost:8790
// فایل‌های سایت + /api/<endpoint> (با دیتابیس شبیه‌سازی‌شده و داده‌ی نمونه). فقط برای توسعه است.
import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
mkdirSync(join(root, 'node_modules'), { recursive: true });
const link = join(root, 'node_modules/sdk');
if (!existsSync(link)) symlinkSync('../scripts/dev/sdk-shim', link);

const { handle } = await import('sdk');
const { ddl } = await import('sdk/db');
await import(join(root, 'tgcloud/schema.js'));
for (const s of ddl()) handle.exec(s);

// ── داده‌ی نمونه ──
const svg = (txt, c) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${c}"/><text x="50" y="66" font-size="48" text-anchor="middle" fill="#fff" font-family="sans-serif">${txt}</text></svg>`).toString('base64');
const now = Math.floor(Date.now() / 1000);
const teams = [['آتل کابل', 'ک', '#0B1F4B', 'کابل'], ['شاهین آسمایی', 'ش', '#E5243B', 'کابل'], ['دی سپین غر', 'د', '#16306B', 'کابل'], ['ابومسلم هرات', 'ا', '#7A1F2B', 'هرات'], ['خورشید قندهار', 'خ', '#1B3F8B', 'قندهار'], ['مهرین', 'م', '#3D195B', 'بلخ']];
teams.forEach(([n, l, c, city], i) => {
  handle.prepare('INSERT INTO images (id, mime, thumb, full) VALUES (?, ?, ?, ?)').run(i + 1, 'image/svg+xml', svg(l, c), svg(l, c));
  handle.prepare("INSERT INTO teams (id, name_fa, name_en, kind, sport, league_id, logo_id, city, founded, stadium, coach, bio, social) VALUES (?, ?, ?, 'club', ?, 1, ?, ?, '2012', 'ورزشگاه غازی', 'مربی نمونه', ?, ?)")
    .run(i + 1, n, n, i === 5 ? 'volleyball' : 'football', i + 1, city, 'باشگاهی با تاریخچهٔ پرافتخار در لیگ برتر افغانستان.', JSON.stringify({ instagram: 'https://instagram.com/x', telegram: 'https://t.me/x', website: 'https://example.com' }));
});
handle.exec("INSERT INTO images (id, mime, thumb, full) VALUES (20, 'image/svg+xml', '" + svg('🇦🇫', '#222') + "', '" + svg('🇦🇫', '#222') + "')");
handle.exec("INSERT INTO leagues (id, name_fa, sport, season) VALUES (1, 'لیگ برتر افغانستان', 'football', '2026'), (2, 'لیگ والیبال', 'volleyball', '2026')");
handle.exec("INSERT INTO teams (id, name_fa, kind, sport, logo_id, coach, bio) VALUES (7, 'تیم ملی فوتبال افغانستان', 'national', 'football', 20, 'سرمربی نمونه', 'نمایندهٔ فوتبال افغانستان در رقابت‌های بین‌المللی.')");
const names = ['احمد رضایی', 'کریم نوری', 'وحید صدیقی', 'فرید امینی', 'نور محمد', 'بصیر احمدی', 'جواد حیدری', 'حمید یوسفی'];
names.forEach((n, i) => {
  handle.prepare('INSERT INTO images (id, mime, thumb, full) VALUES (?, ?, ?, ?)').run(30 + i, 'image/svg+xml', svg('👤', ['#0B1F4B', '#E5243B', '#16306B'][i % 3]), svg('👤', '#0B1F4B'));
  handle.prepare("INSERT INTO people (team_id, type, name, role, number, birth, nationality, height, bio, photo_id, social) VALUES (?, 'player', ?, ?, ?, '1999-04-12', 'افغانستان', '178', 'بازیکن با استعداد و ملی‌پوش.', ?, ?)")
    .run((i % 6) + 1, n, ['FW', 'GK', 'DF', 'MF'][i % 4], i + 1, 30 + i, JSON.stringify({ instagram: 'https://instagram.com/p' }));
});
handle.exec("INSERT INTO people (team_id, type, name, role) VALUES (1, 'staff', 'محمد آریا', 'رئیس باشگاه')");
const H = 3600;
[[1, 2, -50 * H, 'finished', 2, 1], [3, 4, -26 * H, 'finished', 0, 0], [1, 3, -0.4 * H, 'live', 1, 0], [2, 5, 3 * H, 'scheduled'], [4, 1, 30 * H, 'scheduled'], [6, 6, 5 * H, 'scheduled']].forEach(([h, a, d, st, hs, as], i) => {
  handle.prepare('INSERT INTO matches (league_id, sport, home_id, away_id, start_ts, status, home_score, away_score, channel) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(h === 6 ? 'volleyball' : 'football', h === 6 ? 6 : h, h === 6 ? 2 : a, now + d, st, hs ?? null, as ?? null, st === 'live' ? 'rta-sport' : null);
});
handle.exec("INSERT INTO ratings (user_id, kind, target_id, score) VALUES (5,'team',1,5),(6,'team',1,4),(5,'player',1,5),(7,'match',1,4)");
handle.exec("INSERT INTO favorites (user_id, kind, target_id) VALUES (5,'team',1),(6,'team',1),(7,'player',1)");
handle.exec("INSERT INTO motm (user_id, match_id, player_id) VALUES (5,1,1),(6,1,1),(7,1,2)");

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const userId = Number(process.env.DEV_USER || 999);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      let body = '';
      for await (const c of req) body += c;
      const name = url.pathname.slice(5).replace(/[^A-Za-z0-9_]/g, '');
      const mod = await import(join(root, `tgcloud/endpoints/${name}.js`));
      try {
        const out = await mod.default(JSON.parse(body || '{}'), { initData: { user: { id: userId, first_name: 'Dev' } } });
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
      } catch (e) {
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ error: { message: e.message, parameters: e.parameters, type: e.type || 'INTERNAL' } }));
      }
      return;
    }
    let p = normalize(join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!p.startsWith(root) || !existsSync(p) || lstatSync(p).isDirectory()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(readFileSync(p));
  } catch (e) { res.writeHead(500).end(String(e)); }
}).listen(8790, () => console.log('http://localhost:8790'));
