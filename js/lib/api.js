// صدا زدن endpointهای ربات (Telegram Serverless) + کش تصویرها.
// داخل تلگرام: Telegram.WebApp.Serverless.call. بیرون از آن (آزمایش محلی): POST /api/<name>
import { tg } from './tg.js';

export function call(name, input = {}) {
  return new Promise((resolve, reject) => {
    const S = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.Serverless;
    if (S && S.call) {
      S.call(name, input, (err, res) => (err ? reject(err) : resolve(res)));
    } else if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      fetch(`/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) })
        .then((r) => r.json()).then((j) => (j.error ? reject(j.error) : resolve(j))).catch(reject);
    } else {
      reject({ type: 'NO_BACKEND', message: 'این بخش فقط داخل مینی‌اپ تلگرام کار می‌کند.' });
    }
  });
}

// ── تصویر: id → data URL (با کش و محدودیت هم‌زمانی) ──
const cache = new Map();
const queue = [];
let active = 0;
function pump() {
  while (active < 4 && queue.length) {
    const job = queue.shift();
    active++;
    call('image', { id: job.id, size: job.size })
      .then((r) => job.resolve(`data:${r.mime};base64,${r.data}`), () => job.resolve(null))
      .finally(() => { active--; pump(); });
  }
}
export function imageUrl(id, size = 'thumb') {
  if (!id) return Promise.resolve(null);
  const key = `${id}:${size}`;
  if (!cache.has(key)) cache.set(key, new Promise((resolve) => { queue.push({ id, size, resolve }); pump(); }));
  return cache.get(key);
}
export const errText = (e) => (e && e.message) || 'خطا در ارتباط با سرور';
void tg;
