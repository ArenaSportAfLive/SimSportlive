// کمک‌های کوچک برای نوشتن کوئری‌ها (فقط SQL خام؛ ساده و قابل‌پیش‌بینی)
import { db } from 'sdk';
import { sql } from 'sdk/db';

// db.all`...${value}` — مقدارها به‌صورت پارامتر بسته می‌شوند
export const all = (strings, ...v) => db.all(sql(strings, ...v));
export const get = (strings, ...v) => db.get(sql(strings, ...v));
// نوشتن با پارامتر نام‌دار:  run('UPDATE t SET a=:a WHERE id=:id', { a: 1, id: 2 })
export const run = (text, params = {}) => {
  const named = {};
  for (const [k, v] of Object.entries(params)) named[':' + k] = v === undefined ? null : v;
  return db.run(text, named);
};

export const json = (s, fallback = {}) => { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } };
export const nowSec = () => Math.floor(Date.now() / 1000);

// برای ساختن کوئری‌های پویا (نام جدول‌ها فقط از تنظیمات خودمان می‌آید، نه از ورودی کاربر)
export { sql };
export const raw = (s) => sql.raw(s);
