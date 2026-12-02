// جزئیات یک بازیکن/شخص مهم
import { EndpointError } from 'sdk';
import { camel, get, json, num, ratingOf, teamSlim, touch } from '../lib/app.js';

export default async function ({ id }, ctx) {
  const userId = await touch(ctx);
  id = num(id);
  const p = await get`SELECT * FROM people WHERE id = ${id}`;
  if (!p) throw new EndpointError('پیدا نشد.', { code: 'NOT_FOUND' });
  const team = p.team_id ? await teamSlim(p.team_id) : null;
  const fav = await get`SELECT 1 AS x FROM favorites WHERE user_id = ${userId} AND kind = 'player' AND target_id = ${id}`;
  const favCount = await get`SELECT COUNT(*) AS n FROM favorites WHERE kind = 'player' AND target_id = ${id}`;
  const motmCount = await get`SELECT COUNT(*) AS n FROM motm WHERE player_id = ${id}`;
  return {
    person: { ...camel(p), social: json(p.social) },
    team: camel(team),
    rating: await ratingOf('player', id, userId),
    isFavorite: !!fav,
    favoriteCount: favCount ? favCount.n : 0,
    motmCount: motmCount ? motmCount.n : 0,
  };
}
