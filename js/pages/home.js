// صفحهٔ ۱: خانه — اسلایدشوی بازی‌های امروز + لیست بازی‌های امروز.
// دکمهٔ «تماشای زنده شبکه‌ها» حذف شد: فقط کنار بازیِ «در حال پخش»، دکمهٔ همان شبکه‌های تعیین‌شده می‌آید
// و پلیر با زدن آن دکمه زیر اسلایدشو باز می‌شود. بعد از پایان بازی، پیام «پایان یافت» و نتیجه.
// منوی «برنامهٔ هفته» در ظرف #week-menu (زیر لیست) می‌آید — کار R1-T2 (Sana)؛ کد آن در components/weekMenu.js است.
import { CHANNELS } from '../../config/channels.js';
import { isOnAir, kickoffMs } from '../../shared/format.js';
import { dayLabel, ymd } from '../../shared/time.js';
import { createSlider } from '../components/slider.js';
import { createPlayer } from '../components/player.js';
import { createWeekMenu } from '../components/weekMenu.js';
import { matchCard, matchSlide } from '../components/matchCard.js';
import { h } from '../lib/dom.js';
import { tap } from '../lib/tg.js';
import { openInVlc } from '../lib/vlc.js';

const rank = (m) => (isOnAir(m) ? 0 : m.phase === 'upcoming' ? 1 : m.phase === 'finished' ? 2 : 3);
const sortToday = (a, b) => rank(a) - rank(b) || kickoffMs(a) - kickoffMs(b);

export function HomePage() {
  let st = null;
  const slider = createSlider();
  const heading = h('h2', {}, 'بازی‌های امروز');
  const hero = h('section', { class: 'hero' },
    h('div', { class: 'hero-head' }, heading, h('span', { class: 'sub' }, dayLabel(ymd(Date.now())))), slider.el);

  // ── پلیر: فقط وقتی کاربر دکمهٔ شبکهٔ یک بازی را بزند ──
  const player = createPlayer();
  const playerBox = h('section', { class: 'channels hidden', id: 'player-box' },
    player.el,
    h('button', { class: 'btn-ghost more', onclick: () => closePlayer() }, '✕ بستن پخش'));

  // ── لیست بازی‌های امروز ──
  const rows = h('div', { class: 'today-list' });
  // منوی برنامهٔ هفته (R1-T2 / Sana): عنوان بسته، با زدن باز می‌شود
  const weekMenu = createWeekMenu();
  const weekBox = h('section', { id: 'week-menu', 'data-task': 'R1-T2' }, weekMenu.el);
  const el = h('div', { class: 'stack' }, hero, playerBox, h('h2', {}, 'لیست بازی‌های امروز'), rows, weekBox);

  function watch(ch) {
    tap();
    playerBox.classList.remove('hidden');
    player.play(ch);
    playerBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function closePlayer() {
    player.close();
    playerBox.classList.add('hidden');
  }
  // لینک‌های قدیمی (live/week/today) و رویداد open-channels: فقط به لیست بازی‌ها می‌رود
  const open = () => rows.scrollIntoView({ behavior: 'smooth', block: 'start' });

  function render() {
    if (!st) return;
    weekMenu.update(st);
    const today = ymd(Date.now());
    const ms = st.matches.filter((m) => ymd(kickoffMs(m)) === today).sort(sortToday);
    let slides = ms, title = 'بازی‌های امروز';
    if (!ms.length) {
      slides = st.matches.filter((m) => m.phase === 'upcoming').slice(0, 8);
      title = 'بازی‌های پیش‌رو';
    }
    heading.textContent = title;
    if (!st.loaded) {
      slider.setSlides([h('div', { class: 'empty' }, 'در حال بارگذاری…')]);
      return rows.replaceChildren(h('div', { class: 'notice' }, 'در حال بارگذاری…'));
    }
    slider.setSlides(slides.length ? slides.map(matchSlide) : [h('div', { class: 'empty' }, 'بازی‌ای برنامه‌ریزی نشده است.')]);
    rows.replaceChildren(...(ms.length
      ? ms.map((m) => matchCard(m, { showLeague: true, mode: 'home', onPlay: watch, onVlc: openInVlc }))
      : [h('div', { class: 'notice' }, 'امروز بازی‌ای در این شش لیگ نیست.')]));
  }

  // هر ۳۰ ثانیه وضعیت «در حال پخش» با ساعت گوشی دوباره بررسی می‌شود
  setInterval(() => { if (el.offsetParent !== null) render(); }, 30000);
  window.addEventListener('open-channels', open);

  return {
    el, onData(s) { st = s; render(); }, open,
    // ?startapp=w_<id>: پخش مستقیم یک شبکه (از دکمه‌های پست کانال)
    watch: (id) => { const ch = CHANNELS.find((c) => c.id === id); if (ch) watch(ch); else open(); },
    onShow() { slider.start(); render(); }, onHide() { slider.stop(); player.stop(); },
  };
}
