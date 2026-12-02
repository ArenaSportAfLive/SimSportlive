// فهرست بازیکنان (با جست‌وجو و فیلتر تیم) — صفحه‌بندی‌شده
import { all, camelAll, get, num, touch } from '../lib/app.js';

export default async function (input = {}, ctx) {
  await touch(ctx);
  const q = String(input.q || '').trim().slice(0, 40);
  const limit = Math.min(Math.max(Number(input.limit) || 30, 1), 60);
  const offset = Math.max(Number(input.offset) || 0, 0);
  const teamId = input.teamId ? num(input.teamId, 'teamId') : null;
  const like = '%' + q + '%';
  const rows = await all`
    SELECT p.id, p.team_id, p.name, p.role, p.number, p.photo_id,
           (SELECT AVG(score) FROM ratings r WHERE r.kind = 'player' AND r.target_id = p.id) AS avg_rating
    FROM people p
    WHERE p.type = 'player' AND (${teamId} IS NULL OR p.team_id = ${teamId}) AND (${q} = '' OR p.name LIKE ${like})
    ORDER BY p.name LIMIT ${limit} OFFSET ${offset}`;
  const total = await get`
    SELECT COUNT(*) AS n FROM people p
    WHERE p.type = 'player' AND (${teamId} IS NULL OR p.team_id = ${teamId}) AND (${q} = '' OR p.name LIKE ${like})`;
  return { players: camelAll(rows), total: total ? total.n : 0 };
}
