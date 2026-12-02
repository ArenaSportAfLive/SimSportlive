// منطق مشترک endpointهایی که مینی‌اپ صدا می‌زند.
import { EndpointError, db } from 'sdk';
import { all, get, json, run, sql } from './db.js';
import { camel, camelAll } from './util.js';

export const uid = (ctx) => {
  const u = ctx && ctx.initData && ctx.initData.user;
  if (!u) throw new EndpointError('کاربر مشخص نیست.');
  return u;
};

// ثبت/به‌روزرسانی کاربر (برای آمار)
export async function touch(ctx) {
  const u = uid(ctx);
  await run(
    'INSERT INTO users (tg_id, name, username) VALUES (:id, :n, :u) ON CONFLICT(tg_id) DO UPDATE SET name = excluded.name, username = excluded.username, last_seen = unixepoch()',
    { id: u.id, n: [u.first_name, u.last_name].filter(Boolean).join(' '), u: u.username || null });
  return u.id;
}

export const num = (v, name = 'id') => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new EndpointError(`${name} نامعتبر است.`);
  return n;
};

// میانگین و تعداد امتیازها + امتیاز خود کاربر
export async function ratingOf(kind, id, userId) {
  const r = await get`SELECT AVG(score) AS avg, COUNT(*) AS n FROM ratings WHERE kind = ${kind} AND target_id = ${id}`;
  const mine = await get`SELECT score FROM ratings WHERE kind = ${kind} AND target_id = ${id} AND user_id = ${userId}`;
  return { avg: r && r.n ? Math.round(r.avg * 10) / 10 : null, count: r ? r.n : 0, mine: mine ? mine.score : null };
}

export const TEAM_SLIM = 'id, name_fa, name_en, kind, sport, league_id, logo_id, city';
export const teamSlim = (id) => get`SELECT id, name_fa, name_en, kind, sport, league_id, logo_id, city FROM teams WHERE id = ${id}`;

export const parseSocial = (row) => (row ? { ...row, social: json(row.social) } : row);
export { all, get, run, sql, db, camel, camelAll, json };
