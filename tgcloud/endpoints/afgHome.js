// داده‌های اصلی صفحهٔ ورزش افغانستان: لیگ‌ها، تیم‌ها، بازی‌های اخیر/آینده و علاقه‌مندی‌های کاربر
import { all, camelAll, num, touch, ratingOf } from '../lib/app.js';

export default async function (input, ctx) {
  const userId = await touch(ctx);
  const now = Math.floor(Date.now() / 1000);
  const leagues = await all`SELECT id, name_fa, name_en, sport, season, logo_id FROM leagues ORDER BY id`;
  const teams = await all`SELECT id, name_fa, name_en, kind, sport, league_id, logo_id, city FROM teams ORDER BY name_fa`;
  const matches = await all`
    SELECT m.*, (SELECT AVG(score) FROM ratings r WHERE r.kind = 'match' AND r.target_id = m.id) AS avg_rating,
           (SELECT COUNT(*) FROM ratings r WHERE r.kind = 'match' AND r.target_id = m.id) AS rating_count
    FROM matches m WHERE m.start_ts BETWEEN ${now - 10 * 86400} AND ${now + 30 * 86400} ORDER BY m.start_ts`;
  const favs = await all`SELECT kind, target_id FROM favorites WHERE user_id = ${userId}`;
  const favorite = { team: null, player: null };
  for (const f of favs) favorite[f.kind] = f.target_id;
  void num; void ratingOf;
  return { now, leagues: camelAll(leagues), teams: camelAll(teams), matches: camelAll(matches), favorite };
}
