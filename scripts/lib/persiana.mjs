// جدول پخش پرشیانا اسپورت (persianasports.com/matches): برنامهٔ فوتبال ۶ لیگ + همهٔ ورزش‌های رزمی (جز کشتی کج).
// صفحه را می‌گیریم، متنش را به Gemini می‌دهیم تا فهرست ساختارمند بدهد، و فوتبال‌ها را با بازی‌های ESPN تطبیق می‌دهیم.
import { SETTINGS } from '../../config/settings.js';
import { LEAGUES } from '../../config/leagues.js';
import { extractJson } from './gemini.mjs';

const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

export async function fetchPage(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fa,en;q=0.8' }, redirect: 'follow' });
  const html = await r.text();
  return { status: r.status, type: r.headers.get('content-type') || '', html };
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// HTML → متن خوانا (به‌علاوهٔ JSON داخلی صفحه مثل __NEXT_DATA__ که معمولاً همهٔ داده را دارد)
export function pageText(html) {
  const out = [];
  const nd = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nd) out.push('[PAGE_DATA] ' + nd[1].slice(0, 30000));
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d|\/section|\/article)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ');
  out.push(decode(body).replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim());
  return out.join('\n').slice(0, 40000);
}

const SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      sport: { type: 'STRING', enum: ['football', 'combat'] },
      league: { type: 'STRING' }, title: { type: 'STRING' }, home: { type: 'STRING' }, away: { type: 'STRING' },
      start: { type: 'STRING' }, channel: { type: 'STRING' },
    },
    required: ['sport', 'start'],
  },
};

export function buildPrompt(text, todayLocal) {
  const leagues = LEAGUES.map((l) => l.news).join('، ');
  return [
    'متن زیر از صفحهٔ «برنامهٔ مسابقات» یک شبکهٔ ورزشی است. رویدادهای آینده و در حال پخش را به‌صورت آرایهٔ JSON استخراج کن.',
    `قواعد: فقط فوتبال این شش رقابت (sport=football): ${leagues}. فوتبال بقیهٔ لیگ‌ها را نیاور.`,
    'ورزش‌های رزمی را همه بیاور (sport=combat)، مثل MMA، UFC، بوکس، کیک‌بوکس، موی‌تای، جودو و ...، ولی «کشتی کج» (Pro Wrestling، WWE) را نیاور.',
    'نام تیم‌ها (home/away) را به انگلیسی و نام رسمی بنویس؛ برای رزمی، نام مبارزها را در home/away و نام رویداد را در title بگذار.',
    `start = «زمان شروع» دقیقاً همان‌طور که در صفحه نوشته شده (بدون تبدیل منطقهٔ زمانی)، با قالب YYYY-MM-DDTHH:mm. امروز در این صفحه ${todayLocal} است؛ «امروز/فردا» را بر همان اساس حساب کن.`,
    'channel = نام شبکه‌ای که رویداد را پخش می‌کند، مثل «Persiana Sport 1» یا «Persiana Fight».',
    'اگر چیزی پیدا نشد آرایهٔ خالی بده. چیزی از خودت اضافه نکن.',
    '--- متن صفحه ---', text,
  ].join('\n');
}

export async function extractEvents(text, todayLocal) {
  const out = await extractJson(buildPrompt(text, todayLocal), SCHEMA);
  return Array.isArray(out) ? out : [];
}

// «Persiana Sport 2» / «پرشیانا اسپورت ۳» / «Persiana Fight» → id شبکه در config/channels.js
const FA_DIGITS = { '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
export function channelId(text) {
  const t = String(text || '').toLowerCase();
  if (/fight|فایت|رزمی/.test(t)) return 'psfight';
  const m = t.match(/([1-4۱-۴])\s*$/) || t.match(/(?:sport|sports|اسپورت)\s*([1-4۱-۴])/);
  if (m) return `ps${FA_DIGITS[m[1]] ?? m[1]}`;
  return null;
}

// ───── تطبیق نام تیم‌ها ─────
const ALIAS = { 'man city': 'manchester city', 'man utd': 'manchester united', 'man united': 'manchester united', spurs: 'tottenham', psg: 'paris saint germain', inter: 'internazionale', 'inter milan': 'internazionale', atletico: 'atletico madrid', 'bayern': 'bayern munich', 'dortmund': 'borussia dortmund' };
const STOP = new Set(['fc', 'cf', 'afc', 'ac', 'as', 'sc', 'club', 'de', 'the', 'and', 'ssc', 'calcio', 'football']);
export const norm = (s) => {
  let t = String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return ALIAS[t] || t;
};
const tokens = (s) => norm(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w));

export function sameTeam(a, team) {
  const A = tokens(a);
  if (!A.length) return false;
  for (const name of [team.name, team.short, team.abbr]) {
    if (!name) continue;
    const B = tokens(name);
    if (norm(a) === norm(name)) return true;
    if (A.some((w) => w.length >= 4 && B.includes(w))) return true;
  }
  return false;
}

// برای یک رویداد فوتبال، بازی ESPN را پیدا می‌کند (هر دو تیم + ساعت شروع حداکثر ۳ ساعت اختلاف)
export function findMatch(ev, matches, toleranceMs = 3 * 3600000) {
  const t = Date.parse(ev.startIso);
  return matches.find((m) => Math.abs(Date.parse(m.kickoff) - t) <= toleranceMs &&
    ((sameTeam(ev.home, m.home) && sameTeam(ev.away, m.away)) || (sameTeam(ev.home, m.away) && sameTeam(ev.away, m.home))));
}
void SETTINGS;
