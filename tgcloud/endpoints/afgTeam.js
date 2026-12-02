// جزئیات یک تیم: اطلاعات، افراد (بازیکنان و اشخاص مهم)، امتیاز و بازی‌های اخیر
import { EndpointError } from 'sdk';
import { all, camel, camelAll, get, json, num, ratingOf, touch } from '../lib/app.js';

export default async function ({ id }, ctx) {
  const userId = await touch(ctx);
  id = num(id);
  const t = await get`SELECT * FROM teams WHERE id = ${id}`;
  if (!t) throw new EndpointError('تیم پیدا نشد.', { code: 'NOT_FOUND' });
  const people = await all`
    SELECT p.id, p.type, p.name, p.role, p.number, p.photo_id,
           (SELECT AVG(score) FROM ratings r WHERE r.kind = 'player' AND r.target_id = p.id) AS avg_rating
    FROM people p WHERE p.team_id = ${id} ORDER BY p.type ASC, p.number IS NULL, p.number, p.name`;
  const matches = await all`
    SELECT * FROM matches WHERE home_id = ${id} OR away_id = ${id} ORDER BY start_ts DESC LIMIT 10`;
  const fav = await get`SELECT 1 AS x FROM favorites WHERE user_id = ${userId} AND kind = 'team' AND target_id = ${id}`;
  const favCount = await get`SELECT COUNT(*) AS n FROM favorites WHERE kind = 'team' AND target_id = ${id}`;
  return {
    team: { ...camel(t), social: json(t.social) },
    people: camelAll(people),
    matches: camelAll(matches),
    rating: await ratingOf('team', id, userId),
    isFavorite: !!fav,
    favoriteCount: favCount ? favCount.n : 0,
  };
}
