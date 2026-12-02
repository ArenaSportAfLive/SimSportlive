// رأی «بهترین بازیکن بازی» (برای هر بازی هر کاربر یک رأی؛ رأی بعدی جایگزین می‌شود)
import { EndpointError } from 'sdk';
import { all, camelAll, get, num, run, touch } from '../lib/app.js';

export default async function ({ matchId, playerId }, ctx) {
  const userId = await touch(ctx);
  matchId = num(matchId, 'matchId');
  playerId = num(playerId, 'playerId');
  const m = await get`SELECT * FROM matches WHERE id = ${matchId}`;
  if (!m) throw new EndpointError('بازی پیدا نشد.', { code: 'NOT_FOUND' });
  if (m.status === 'scheduled' && m.start_ts > Math.floor(Date.now() / 1000)) throw new EndpointError('هنوز بازی شروع نشده است.', { code: 'NOT_STARTED' });
  const p = await get`SELECT team_id FROM people WHERE id = ${playerId} AND type = 'player'`;
  if (!p || (p.team_id !== m.home_id && p.team_id !== m.away_id)) throw new EndpointError('این بازیکن در این بازی نیست.');
  await run(
    'INSERT INTO motm (user_id, match_id, player_id) VALUES (:u, :m, :p) ON CONFLICT(user_id, match_id) DO UPDATE SET player_id = excluded.player_id, ts = unixepoch()',
    { u: userId, m: matchId, p: playerId });
  const tally = await all`SELECT player_id, COUNT(*) AS votes FROM motm WHERE match_id = ${matchId} GROUP BY player_id ORDER BY votes DESC`;
  return { myVote: playerId, tally: camelAll(tally) };
}
