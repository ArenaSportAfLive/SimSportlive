// امتیاز ۱ تا ۵ به تیم / بازیکن / بازی
import { EndpointError } from 'sdk';
import { sql } from 'sdk/db';
import { get, num, ratingOf, run, touch } from '../lib/app.js';

const TABLES = { team: 'teams', player: 'people', match: 'matches' };

export default async function ({ kind, id, score }, ctx) {
  const userId = await touch(ctx);
  if (!TABLES[kind]) throw new EndpointError('نوع نامعتبر است.');
  id = num(id);
  score = Number(score);
  if (!Number.isInteger(score) || score < 1 || score > 5) throw new EndpointError('امتیاز باید بین ۱ تا ۵ باشد.');
  const exists = await get`SELECT 1 AS x FROM ${sql.raw(TABLES[kind])} WHERE id = ${id}`;
  if (!exists) throw new EndpointError('پیدا نشد.', { code: 'NOT_FOUND' });
  await run(
    'INSERT INTO ratings (user_id, kind, target_id, score) VALUES (:u, :k, :t, :s) ON CONFLICT(user_id, kind, target_id) DO UPDATE SET score = excluded.score, ts = unixepoch()',
    { u: userId, k: kind, t: id, s: score });
  return ratingOf(kind, id, userId);
}
