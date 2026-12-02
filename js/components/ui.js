// قطعه‌های مشترک رابط: تصویر تنبل، ستاره‌ها، دکمهٔ ورزش، پنجرهٔ جزئیات (sheet)، لینک‌های اجتماعی
import { h } from '../lib/dom.js';
import { imageUrl } from '../lib/api.js';
import { openLink, tap, tg } from '../lib/tg.js';

const FALLBACK = { team: '🛡', player: '👤', league: '🏆' };

// تصویر گرد/چهارگوش با جای‌گزین ایموجی تا زمانی که بارگذاری شود
export function avatar(id, { size = 'md', kind = 'team', full = false, round = false } = {}) {
  const el = h('span', { class: `av av-${size}${round ? ' round' : ''}` }, FALLBACK[kind] || '•');
  if (id) {
    imageUrl(id, full ? 'full' : 'thumb').then((url) => {
      if (!url) return;
      el.textContent = '';
      el.append(h('img', { src: url, alt: '' }));
    });
  }
  return el;
}

// ستاره‌های امتیاز: onRate اگر باشد قابل کلیک است
export function stars(value, { onRate, big = false } = {}) {
  const el = h('span', { class: `stars${big ? ' big' : ''}` });
  const draw = (v) => {
    el.replaceChildren(...[1, 2, 3, 4, 5].map((i) => h('button', {
      class: `star${v && i <= Math.round(v) ? ' on' : ''}`, type: 'button', disabled: !onRate, 'aria-label': `${i} ستاره`,
      onclick: onRate ? async () => { tap(); await onRate(i); } : null,
    }, '★')));
  };
  draw(value);
  el.redraw = draw;
  return el;
}

export const avgLabel = (r) => (r && r.count ? `${r.avg} (${r.count} رأی)` : 'هنوز رأی ندارد');

// لینک‌های شبکه‌های اجتماعی (فقط مواردی که مقدار دارند)
const ICON = { instagram: 'اینستاگرام', facebook: 'فیسبوک', telegram: 'تلگرام', youtube: 'یوتیوب', x: 'ایکس', website: 'وب‌سایت' };
export function socialLinks(social = {}) {
  const items = Object.entries(social).filter(([, v]) => v);
  if (!items.length) return null;
  return h('div', { class: 'social' }, items.map(([k, v]) => h('a', { href: v, class: 'soc', onclick: (e) => { e.preventDefault(); openLink(v); } }, ICON[k] || k)));
}

export const infoRows = (pairs) => {
  const rows = pairs.filter(([, v]) => v !== null && v !== undefined && v !== '');
  return rows.length ? h('dl', { class: 'info' }, rows.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])) : null;
};

// ── پنجرهٔ جزئیات (از پایین باز می‌شود) ──
let current = null;
export function openSheet(title, bodyNode) {
  closeSheet();
  const close = () => closeSheet();
  const sheet = h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === sheet) close(); } },
    h('div', { class: 'sheet' },
      h('div', { class: 'sheet-bar' }, h('strong', {}, title), h('button', { class: 'x', onclick: close, 'aria-label': 'بستن' }, '✕')),
      h('div', { class: 'sheet-body' }, bodyNode)));
  document.body.append(sheet);
  requestAnimationFrame(() => sheet.classList.add('on'));
  document.body.classList.add('noscroll');
  if (tg && tg.BackButton) { tg.BackButton.show(); tg.BackButton.onClick(close); current = { sheet, close }; } else current = { sheet, close };
  return sheet;
}
export function closeSheet() {
  if (!current) return;
  const { sheet, close } = current;
  current = null;
  try { if (tg && tg.BackButton) { tg.BackButton.offClick(close); tg.BackButton.hide(); } } catch { /* ignore */ }
  sheet.classList.remove('on');
  document.body.classList.remove('noscroll');
  setTimeout(() => sheet.remove(), 220);
}

export const loading = (t = 'در حال بارگذاری…') => h('div', { class: 'notice' }, t);
export const failure = (e) => h('div', { class: 'notice err' }, (e && e.message) || 'خطا در ارتباط با سرور');
