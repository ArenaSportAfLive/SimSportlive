// نمونهٔ «منبع». فایل‌هایی که با _ شروع شوند اجرا نمی‌شوند. برای منبع واقعی این فایل را کپی کنید (مثلاً afpl-futsal.mjs).
//
// هر منبع باید این‌ها را export کند:
//   id            شناسهٔ یکتا و ثابت (مثلاً 'afpl-futsal')
//   name          نام قابل‌خواندن
//   leagues       آرایه‌ای از { id, sport, name, nameEn?, season? }
//   fetchMatches  تابع async که آرایه‌ای از بازی‌ها برمی‌گرداند (شکل بازی: docs/adr/0001-afghan-data-contract.md)
//
// قواعد: فقط منبع‌هایی که اجازه می‌دهند؛ بدون ورود/دورزدن محدودیت؛ احترام به robots.txt؛ زمان‌ها را به UTC (با Z) بدهید.
export const id = 'example';
export const name = 'نمونه';
export const leagues = [{ id: 'example-league', sport: 'futsal', name: 'لیگ نمونه' }];

export async function fetchMatches(/* { now } */) {
  return [
    {
      id: 'example:2026-12-10:a-b',          // پایدار: منبع + تاریخ + نام‌ها (با هر بار اجرا یکسان باشد)
      sport: 'futsal',
      league: 'example-league',
      kickoff: '2026-12-10T10:30:00Z',
      phase: 'upcoming',                      // upcoming | live | finished | postponed
      home: { name: 'تیم الف', score: null },
      away: { name: 'تیم ب', score: null },
      channels: [],                           // مثلاً ['rta-sport'] (idهای config/channels.js)
    },
  ];
}
