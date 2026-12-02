// برترین‌ها: بالاترین امتیاز و محبوب‌ترین تیم‌ها و بازیکنان
import { all, camelAll, touch } from '../lib/app.js';

export default async function (input, ctx) {
  await touch(ctx);
  const topTeams = await all`
    SELECT t.id, t.name_fa, t.logo_id, t.sport, AVG(r.score) AS avg, COUNT(*) AS n
    FROM ratings r JOIN teams t ON t.id = r.target_id WHERE r.kind = 'team'
    GROUP BY t.id ORDER BY avg DESC, n DESC LIMIT 10`;
  const topPlayers = await all`
    SELECT p.id, p.name, p.photo_id, p.team_id, AVG(r.score) AS avg, COUNT(*) AS n
    FROM ratings r JOIN people p ON p.id = r.target_id WHERE r.kind = 'player'
    GROUP BY p.id ORDER BY avg DESC, n DESC LIMIT 10`;
  const favTeams = await all`
    SELECT t.id, t.name_fa, t.logo_id, t.sport, COUNT(*) AS n
    FROM favorites f JOIN teams t ON t.id = f.target_id WHERE f.kind = 'team'
    GROUP BY t.id ORDER BY n DESC LIMIT 10`;
  const favPlayers = await all`
    SELECT p.id, p.name, p.photo_id, p.team_id, COUNT(*) AS n
    FROM favorites f JOIN people p ON p.id = f.target_id WHERE f.kind = 'player'
    GROUP BY p.id ORDER BY n DESC LIMIT 10`;
  const motmTop = await all`
    SELECT p.id, p.name, p.photo_id, p.team_id, COUNT(*) AS n
    FROM motm v JOIN people p ON p.id = v.player_id GROUP BY p.id ORDER BY n DESC LIMIT 10`;
  return {
    topTeams: camelAll(topTeams), topPlayers: camelAll(topPlayers),
    favTeams: camelAll(favTeams), favPlayers: camelAll(favPlayers), motmTop: camelAll(motmTop),
  };
}
