// بررسی یک صفحه از سرور GitHub:  node scripts/probe.mjs <url>
// نشان می‌دهد صفحه باز می‌شود یا نه، و آیا داده در خود HTML هست یا با جاوااسکریپت ساخته می‌شود.
import { fetchPage, pageText } from './lib/persiana.mjs';

const url = process.argv[2] || 'https://persianasports.com/matches';
const t0 = Date.now();
try {
  const p = await fetchPage(url);
  const text = pageText(p.html);
  console.log(`URL: ${url}\nHTTP ${p.status} | ${p.type} | ${p.html.length} بایت HTML | ${Date.now() - t0}ms`);
  console.log(`__NEXT_DATA__: ${/__NEXT_DATA__/.test(p.html) ? 'دارد' : 'ندارد'} | متن خوانا: ${text.length} کاراکتر | اسکریپت: ${(p.html.match(/<script/g) || []).length}`);
  const apis = [...new Set([...p.html.matchAll(/["'(](https?:\/\/[^"'\s)]*(?:api|graphql|json)[^"'\s)]*|\/api\/[^"'\s)]*)/gi)].map((m) => m[1]))].slice(0, 12);
  if (apis.length) console.log('آدرس‌های API احتمالی:\n' + apis.join('\n'));
  console.log('\n--- ۲۰۰۰ کاراکتر اول متن ---\n' + text.slice(0, 2000));
  if (p.status !== 200) console.log('\n⚠️ پاسخ ۲۰۰ نیست؛ احتمالاً سایت دسترسی از سرورهای GitHub را محدود کرده است.');
  else if (text.length < 300) console.log('\n⚠️ متن کم است؛ احتمالاً صفحه با جاوااسکریپت ساخته می‌شود و باید آدرس API آن را پیدا کنیم.');
} catch (e) { console.log('خطا:', e.message); process.exit(1); }
