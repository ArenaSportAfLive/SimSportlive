// صفحهٔ «رزمی»: شبکه‌های پرشیانا اسپورت + برنامهٔ رویدادها (از جدول پخش سایت پرشیانا، همهٔ ورزش‌های رزمی)
import { COMBAT_CHANNELS } from '../../config/channels.js';
import { inLiveWindow } from '../../shared/format.js';
import { addDays, dayGreg, dayLabel, timesFor, ymd } from '../../shared/time.js';
import { channelsFor, liveActions } from '../components/actions.js';
import { createPlayer } from '../components/player.js';
import { h } from '../lib/dom.js';
import { tap } from '../lib/tg.js';
import { openInVlc } from '../lib/vlc.js';

export function CombatPage() {
  let st = null;
  const player = createPlayer();
  const chans = channelsFor(COMBAT_CHANNELS);
  const btns = new Map();
  const grid = h('div', { class: 'ch-grid' }, chans.map((c) => {
    const b = h('button', { class: 'ch', onclick: () => watch(c) }, h('span', { class: 'ch-ic' }, c.icon || '📺'), h('span', {}, c.name));
    btns.set(c.id, b);
    return b;
  }));
  const list = h('div', {});
  const el = h('div', { class: 'stack' },
    h('div', {}, h('h2', {}, 'رزمی'), h('span', { class: 'sub' }, 'MMA • بوکس • کیک‌بوکس و ...')),
    h('section', { class: 'channels' }, h('p', { class: 'hint' }, 'پخش زندهٔ پرشیانا اسپورت'), player.el, grid),
    h('h2', {}, 'برنامهٔ رویدادها'), list);

  function watch(ch) {
    tap();
    btns.forEach((b, id) => b.classList.toggle('on', id === ch.id));
    player.play(ch);
    player.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function card(ev) {
    const start = Date.parse(ev.start);
    const live = inLiveWindow(start);
    const t = timesFor(start);
    return h('article', { class: `match ${live ? 'live' : 'upcoming'}` },
      h('div', { class: 'match-top' }, h('span', { class: 'chip-lg' }, ev.league || ev.sport || ''), live ? h('span', { class: 'badge live' }, '● در حال پخش') : null),
      h('div', { class: 'ev-row' },
        h('div', { class: 'ev-title' }, h('b', {}, ev.title || [ev.home, ev.away].filter(Boolean).join(' 🆚 ')), ev.title && ev.home ? h('small', {}, [ev.home, ev.away].filter(Boolean).join(' 🆚 ')) : null),
        h('div', { class: 'mid time' }, h('div', { class: 't1' }, t[0].time), t.slice(1).map((x) => h('small', {}, `${x.label} ${x.time}`)))),
      live && liveActions({ chans: channelsFor([...(ev.channels || []), ...COMBAT_CHANNELS]), onPlay: watch, onVlc: openInVlc }));
  }

  function render() {
    if (!st) return;
    const now = Date.now();
    const events = (st.combat || []).filter((e) => Date.parse(e.start) > now - 3 * 3600000).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    const today = ymd(now);
    list.replaceChildren();
    if (!events.length) return list.append(h('div', { class: 'notice' }, 'برنامهٔ رویدادی ثبت نشده است. شبکه‌های بالا را می‌توانید مستقیم ببینید.'));
    let lastDay = '';
    for (const ev of events) {
      const d = ymd(Date.parse(ev.start));
      if (d !== lastDay) {
        lastDay = d;
        list.append(h('div', { class: 'day-head' + (d === today ? ' today' : '') }, dayLabel(d), h('small', {}, dayGreg(d))));
      }
      list.append(card(ev));
    }
  }
  setInterval(() => { if (el.offsetParent !== null) render(); }, 30000);
  void addDays;
  return { el, onData(s) { st = s; render(); }, onShow() { render(); }, onHide() { player.stop(); } };
}
