// نقطهٔ شروع مینی‌اپ: مسیریابی ۴ صفحه (خانه، ورزش افغانستان، رزمی، اخبار و حواشی) + بارگذاری داده.
// «هفته» تب جدا نیست؛ منوی آن داخل خانه می‌آید (کار R1-T2).
import { SETTINGS } from '../config/settings.js';
import { agoLabel } from '../shared/time.js';
import { getState, startAutoRefresh, subscribe } from './data.js';
import { initTelegram, startParam, tap } from './lib/tg.js';
import { HomePage } from './pages/home.js';
import { AfghanPage } from './pages/afghan.js';
import { CombatPage } from './pages/combat.js';
import { NewsPage } from './pages/news.js';

initTelegram();
document.title = SETTINGS.appName;
document.getElementById('brand-name').textContent = SETTINGS.appName;

const pages = { home: HomePage(), afghan: AfghanPage(), combat: CombatPage(), news: NewsPage() };
const view = document.getElementById('view');
const wrappers = {};
for (const [name, p] of Object.entries(pages)) {
  wrappers[name] = Object.assign(document.createElement('div'), { className: 'page' });
  wrappers[name].append(p.el);
  view.append(wrappers[name]);
}

let current = null;
function route() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1];
  const next = pages[name] ? name : 'home';
  if (next === current) return;
  if (current) { wrappers[current].classList.remove('on'); pages[current].onHide(); }
  current = next;
  wrappers[current].classList.add('on');
  pages[current].onShow();
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === current));
  window.scrollTo(0, 0);
}
document.querySelector('.tabs').addEventListener('click', tap);
window.addEventListener('hashchange', route);

// لینک‌های عمیق از کانال (?startapp=...):  home | news | combat | afghan | w_<id شبکه> (مثلاً w_varzesh)
// لینک‌های قدیمی week | today | live به خانه می‌روند.
const sp = startParam();
if (['news', 'combat', 'afghan'].includes(sp)) location.hash = `#/${sp}`;
route();
if (['week', 'today', 'live'].includes(sp)) setTimeout(() => pages.home.open(), 300);
if (sp.startsWith('w_')) setTimeout(() => pages.home.watch(sp.slice(2)), 400);

const updated = document.getElementById('updated');
subscribe((s) => {
  Object.values(pages).forEach((p) => p.onData(s));
  updated.textContent = s.failed && !s.loaded ? 'خطا در دریافت داده' : s.updatedAt ? `بروزرسانی: ${agoLabel(Date.parse(s.updatedAt))}` : '';
});
pages.home.onData(getState());
startAutoRefresh();
setInterval(() => { const s = getState(); if (s.updatedAt) updated.textContent = `بروزرسانی: ${agoLabel(Date.parse(s.updatedAt))}`; }, 30000);
