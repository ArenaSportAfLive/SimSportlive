// تیم / بازیکن مورد علاقه (از هر نوع فقط یکی؛ انتخاب تازه جایگزین قبلی می‌شود)
import { EndpointError } from 'sdk';
import { all, get, num, run, touch } from '../lib/app.js';

export default async function ({ kind, id, on = true }, ctx) {
  const userId = await touch(ctx);
  if (kind !== 'team' && kind !== 'player') throw new EndpointError('نوع نامعتبر است.');
  id = num(id);
  if (on) {
    const exists = kind === 'team' ? await get`SELECT 1 AS x FROM teams WHERE id = ${id}` : await get`SELECT 1 AS x FROM people WHERE id = ${id}`;
    if (!exists) throw new EndpointError('پیدا نشد.', { code: 'NOT_FOUND' });
    await run(
      'INSERT INTO favorites (user_id, kind, target_id) VALUES (:u, :k, :t) ON CONFLICT(user_id, kind) DO UPDATE SET target_id = excluded.target_id, ts = unixepoch()',
      { u: userId, k: kind, t: id });
  } else {
    await run('DELETE FROM favorites WHERE user_id = :u AND kind = :k AND target_id = :t', { u: userId, k: kind, t: id });
  }
  const favs = await all`SELECT kind, target_id FROM favorites WHERE user_id = ${userId}`;
  const favorite = { team: null, player: null };
  for (const f of favs) favorite[f.kind] = f.target_id;
  const count = await get`SELECT COUNT(*) AS n FROM favorites WHERE kind = ${kind} AND target_id = ${id}`;
  return { favorite, count: count ? count.n : 0 };
}
