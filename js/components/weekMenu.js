// منوی «برنامهٔ هفته» داخل صفحهٔ خانه (کار R1-T2)
// عنوان بسته است؛ با باز شدن، ۷ روز از امروز می‌آید. هر روز یک بخش بازشو و فقط یک روز هم‌زمان باز است.
// دکمه‌های هفتهٔ قبل/بعد ۷ روز جلو یا عقب می‌برند. کارت‌ها همان matchCard با mode: 'week' هستند.
import { byTime, kickoffMs } from '../../shared/format.js';
import { addDays, dayGreg, dayLabel, dayShort, ymd } from '../../shared/time.js';
import { matchCard } from './matchCard.js';
import { h } from '../lib/dom.js';
import { tap } from '../lib/tg.js';

export function createWeekMenu() {
  let st = null, offset = 0, open = false, openDay = null;

  const arrow = h('span', { class: 'wk-arrow', 'aria-hidden': 'true' }, '▾');
  const toggle = h('button', { class: 'wk-toggle', 'aria-expanded': 'false', onclick: () => { tap(); open = !open; render(); } },
    h('span', {}, 'برنامهٔ هفته'), arrow);

  const prev = h('button', { 'aria-label': 'هفتهٔ قبل', onclick: () => step(-1) }, '›');
  const next = h('button', { 'aria-label': 'هفتهٔ بعد', onclick: () => step(1) }, '‹');
  const title = h('div', { class: 't' });
  const nav = h('div', { class: 'week-nav' }, prev, title, next);
  const days = h('div', { class: 'wk-days' });
  const body = h('div', { class: 'wk-body hidden' }, nav, days);
  const el = h('div', { class: 'wk' }, toggle, body);

  function step(d) { tap(); offset += d; openDay = null; render(); }

  function render() {
    toggle.setAttribute('aria-expanded', String(open));
    arrow.textContent = open ? '▴' : '▾';
    body.classList.toggle('hidden', !open);
    if (!open) return;

    const today = ymd(Date.now());
    const start = addDays(today, offset * 7);   // ۷ روز از امروز (امروز اول)
    const end = addDays(start, 6);
    const range = `${dayShort(start)} تا ${dayShort(end)}`;
    title.replaceChildren(offset === 0 ? '۷ روز آینده' : offset === -1 ? 'هفتهٔ گذشته' : offset === 1 ? 'هفتهٔ آینده' : range, h('small', {}, range));

    if (!st || !st.loaded) {
      prev.disabled = next.disabled = true;
      return days.replaceChildren(h('div', { class: 'notice' }, 'در حال بارگذاری…'));
    }

    const ds = st.matches.map((m) => ymd(kickoffMs(m))).sort();
    prev.disabled = !ds.length || ds[0] >= start;
    next.disabled = !ds.length || ds[ds.length - 1] <= end;

    const items = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i);
      const ms = st.matches.filter((m) => ymd(kickoffMs(m)) === d).sort(byTime);
      const isOpen = openDay === d;
      const head = h('button', {
        class: 'wk-day' + (d === today ? ' today' : '') + (isOpen ? ' on' : ''),
        'aria-expanded': String(isOpen),
        onclick: () => { tap(); openDay = isOpen ? null : d; render(); },
      },
        h('span', { class: 'wk-day-name' }, dayLabel(d), h('small', {}, dayGreg(d))),
        h('span', { class: 'wk-count' }, ms.length ? `${ms.length} بازی` : 'بدون بازی'),
        h('span', { class: 'wk-arrow', 'aria-hidden': 'true' }, isOpen ? '▴' : '▾'));
      items.push(h('section', { class: 'wk-item' }, head, isOpen && h('div', { class: 'wk-panel' },
        ms.length ? ms.map((m) => matchCard(m, { showLeague: true, mode: 'week' })) : h('div', { class: 'day-none' }, 'بازی‌ای نیست'))));
    }
    days.replaceChildren(...items);
  }

  return { el, update(s) { st = s; render(); } };
}
