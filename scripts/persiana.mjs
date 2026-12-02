// جدول پخش پرشیانا → (۱) data/combat.json برای صفحهٔ رزمی  (۲) افزودن «channels» به بازی‌های فوتبال در data/matches.json
// کم‌مصرف: صفحه هر ۱۵ دقیقه گرفته می‌شود و فقط اگر متنش تغییر کرده باشد Gemini صدا زده می‌شود (نتیجه در state/persiana.json کش است).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SETTINGS } from '../config/settings.js';
import { ymd, zonedToMs } from '../shared/time.js';
import { channelId, extractEvents, fetchPage, findMatch, pageText } from './lib/persiana.mjs';

const P = SETTINGS.persiana;
const now = process.env.FAKE_NOW ? Date.parse(process.env.FAKE_NOW) : Date.now();
const FILE = 'state/persiana.json';
mkdirSync('state', { recursive: true });
mkdirSync('data', { recursive: true });
const st = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { fetchedAt: 0, hash: '', events: [] };
let changed = false;

if (now - st.fetchedAt >= P.refreshMinutes * 60000) {
  st.fetchedAt = now;
  changed = true;
  try {
    const page = await fetchPage(P.url);
    if (page.status !== 200) throw new Error(`HTTP ${page.status}`);
    const text = pageText(page.html);
    const hash = createHash('sha1').update(text).digest('hex');
    if (text.length < 300) console.warn(`متن صفحه خیلی کوتاه است (${text.length}) — احتمالاً با جاوااسکریپت ساخته می‌شود. «Probe» را اجرا کنید.`);
    else if (hash !== st.hash) {
      if (!process.env.GEMINI_API_KEY) console.warn('GEMINI_API_KEY تنظیم نشده؛ جدول پرشیانا خوانده نمی‌شود.');
      else {
        const today = new Date(now).toLocaleDateString('en-CA', { timeZone: P.siteTimeZone });
        st.events = await extractEvents(text, today);
        st.hash = hash;
        console.log(`persiana: ${st.events.length} event(s) extracted`);
      }
    }
  } catch (e) { console.error('persiana:', e.message); }
}

// تبدیل ساعت‌ها و فیلتر بازهٔ زمانی
const events = st.events
  .map((e) => ({ ...e, startIso: new Date(zonedToMs(e.start, P.siteTimeZone)).toISOString(), startMs: zonedToMs(e.start, P.siteTimeZone) }))
  .filter((e) => Number.isFinite(e.startMs) && e.startMs > now - 6 * 3600000 && e.startMs < now + 14 * 86400000);

// ── رزمی ──
const combat = events.filter((e) => e.sport === 'combat').sort((a, b) => a.startMs - b.startMs).map((e, i) => ({
  id: `c${i}-${e.startMs}`, sport: 'combat', league: e.league || '', title: e.title || '', home: e.home || '', away: e.away || '',
  start: e.startIso, channels: [channelId(e.channel)].filter(Boolean),
}));
writeFileSync('data/combat.json', JSON.stringify({ updatedAt: new Date(now).toISOString(), events: combat }));

// ── فوتبال: افزودن channels به بازی‌های ESPN ──
let tagged = 0;
if (existsSync('data/matches.json')) {
  const data = JSON.parse(readFileSync('data/matches.json', 'utf8'));
  for (const ev of events.filter((e) => e.sport === 'football')) {
    const m = findMatch(ev, data.matches);
    const id = channelId(ev.channel);
    if (m && id) { m.channels = [...new Set([...(m.channels || []), id])]; tagged++; }
  }
  writeFileSync('data/matches.json', JSON.stringify(data));
}
if (changed) writeFileSync(FILE, JSON.stringify(st));
console.log(`persiana: combat ${combat.length}, football matched ${tagged}/${events.filter((e) => e.sport === 'football').length}  (today ${ymd(now)})`);
