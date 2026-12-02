// جزئیات یک بازی + رأی «بهترین بازیکن بازی»
import { EndpointError } from 'sdk';
import { all, camel, camelAll, get, num, ratingOf, teamSlim, touch } from '../lib/app.js';

export default async function ({ id }, ctx) {
  const userId = await touch(ctx);
  id = num(id);
  const m = await get`SELECT * FROM matches WHERE id = ${id}`;
  if (!m) throw new EndpointError('بازی پیدا نشد.', { code: 'NOT_FOUND' });
  const players = await all`
    SELECT p.id, p.team_id, p.name, p.role, p.number, p.photo_id,
           (SELECT COUNT(*) FROM motm v WHERE v.match_id = ${id} AND v.player_id = p.id) AS votes
    FROM people p WHERE p.type = 'player' AND p.team_id IN (${m.home_id}, ${m.away_id})
    ORDER BY p.team_id, p.number IS NULL, p.number, p.name`;
  const mine = await get`SELECT player_id FROM motm WHERE user_id = ${userId} AND match_id = ${id}`;
  return {
    match: camel(m), home: camel(await teamSlim(m.home_id)), away: camel(await teamSlim(m.away_id)),
    players: camelAll(players), myVote: mine ? mine.player_id : null,
    rating: await ratingOf('match', id, userId),
  };
}
