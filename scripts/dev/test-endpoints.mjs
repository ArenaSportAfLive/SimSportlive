// آزمایش endpointهای مینی‌اپ با دیتابیس شبیه‌ساز:  node --no-warnings scripts/dev/test-endpoints.mjs
import { handle } from 'sdk';
import { ddl } from 'sdk/db';
const root = new URL('../../tgcloud/', import.meta.url).pathname;
await import(root + 'schema.js');
for (const s of ddl()) handle.exec(s);
const ep = async (n) => (await import(root + `endpoints/${n}.js`)).default;
const ctxOf = (id, name = 'User' + id) => ({ initData: { user: { id, first_name: name } } });
const now = Math.floor(Date.now() / 1000);

handle.exec(`
 INSERT INTO images (id, thumb, full) VALUES (1, 'THUMB1', 'FULL1');
 INSERT INTO leagues (id, name_fa, sport) VALUES (1, 'لیگ برتر افغانستان', 'football');
 INSERT INTO teams (id, name_fa, kind, sport, league_id, logo_id, social) VALUES (1, 'آتل کابل', 'club', 'football', 1, 1, '{"instagram":"https://instagram.com/a"}');
 INSERT INTO teams (id, name_fa, kind, sport) VALUES (2, 'شاهین', 'club', 'football');
 INSERT INTO teams (id, name_fa, kind, sport) VALUES (3, 'تیم ملی افغانستان', 'national', 'football');
 INSERT INTO people (id, team_id, type, name, role, number) VALUES (1, 1, 'player', 'احمد', 'FW', 10), (2, 1, 'player', 'کریم', 'GK', 1), (3, 2, 'player', 'وحید', 'DF', 4), (4, 1, 'staff', 'مربی', 'سرمربی', NULL);
 INSERT INTO matches (id, league_id, sport, home_id, away_id, start_ts, status, home_score, away_score) VALUES
   (1, 1, 'football', 1, 2, ${now - 3 * 86400}, 'finished', 2, 1), (2, 1, 'football', 2, 1, ${now + 86400}, 'scheduled', NULL, NULL);
`);

const ok = (c, m) => console.log((c ? '✅' : '❌'), m);
const home = await (await ep('afgHome'))({}, ctxOf(1));
ok(home.teams.length === 3 && home.matches.length === 2 && home.leagues[0].nameFa === 'لیگ برتر افغانستان', `afgHome: ${home.teams.length} تیم، ${home.matches.length} بازی`);
ok(home.matches[0].homeId === 1 && 'avgRating' in home.matches[0], 'camelCase و میانگین امتیاز بازی');

const team = await (await ep('afgTeam'))({ id: 1 }, ctxOf(1));
ok(team.people.length === 3 && team.people[0].type === 'player' && team.team.social.instagram, `afgTeam: ${team.people.length} فرد، شبکهٔ اجتماعی خوانده شد`);

const rate = await ep('afgRate');
let r = await rate({ kind: 'team', id: 1, score: 5 }, ctxOf(1));
r = await rate({ kind: 'team', id: 1, score: 3 }, ctxOf(2));
ok(r.avg === 4 && r.count === 2 && r.mine === 3, `امتیاز تیم: میانگین ${r.avg} از ${r.count} رأی`);
r = await rate({ kind: 'team', id: 1, score: 1 }, ctxOf(2));
ok(r.avg === 3 && r.count === 2, 'تغییر امتیاز جایگزین می‌شود، نه اضافه');
for (const bad of [{ kind: 'x', id: 1, score: 3 }, { kind: 'team', id: 1, score: 9 }, { kind: 'team', id: 99, score: 3 }, { kind: 'team', id: 'a', score: 3 }]) {
  try { await rate(bad, ctxOf(1)); ok(false, 'باید رد می‌شد ' + JSON.stringify(bad)); } catch (e) { ok(true, `رد شد: ${e.message}`); }
}

const fav = await ep('afgFav');
let f = await fav({ kind: 'player', id: 1 }, ctxOf(1));
f = await fav({ kind: 'player', id: 3 }, ctxOf(1));
ok(f.favorite.player === 3, 'بازیکن محبوب جدید جایگزین قبلی شد');
f = await fav({ kind: 'team', id: 1 }, ctxOf(1));
ok(f.favorite.team === 1 && f.favorite.player === 3, 'تیم و بازیکن محبوب مستقل‌اند');
f = await fav({ kind: 'player', id: 3, on: false }, ctxOf(1));
ok(f.favorite.player === null, 'حذف بازیکن محبوب');

const player = await (await ep('afgPlayer'))({ id: 1 }, ctxOf(1));
ok(player.person.name === 'احمد' && player.team.nameFa === 'آتل کابل', 'afgPlayer');

const motm = await ep('afgMotm');
let v = await motm({ matchId: 1, playerId: 1 }, ctxOf(1));
v = await motm({ matchId: 1, playerId: 3 }, ctxOf(2));
v = await motm({ matchId: 1, playerId: 1 }, ctxOf(3));
ok(v.tally[0].playerId === 1 && v.tally[0].votes === 2, 'رأی بهترین بازیکن شمرده شد');
try { await motm({ matchId: 2, playerId: 1 }, ctxOf(1)); ok(false, 'بازی آینده باید رد شود'); } catch (e) { ok(e.parameters.code === 'NOT_STARTED', 'رأی برای بازی شروع‌نشده رد شد'); }
try { await motm({ matchId: 1, playerId: 4 }, ctxOf(1)); ok(false, 'staff باید رد شود'); } catch (e) { ok(true, 'رأی به غیربازیکن رد شد'); }

const match = await (await ep('afgMatch'))({ id: 1 }, ctxOf(1));
ok(match.players.length === 3 && match.myVote === 1 && match.home.nameFa === 'آتل کابل', `afgMatch: ${match.players.length} بازیکن، رأی من ${match.myVote}`);

const players = await (await ep('afgPlayers'))({ q: 'اح' }, ctxOf(1));
ok(players.total === 1 && players.players[0].name === 'احمد', 'جست‌وجوی بازیکن');
const byTeam = await (await ep('afgPlayers'))({ teamId: 1 }, ctxOf(1));
ok(byTeam.total === 2, 'فیلتر تیم');

const top = await (await ep('afgTop'))({}, ctxOf(1));
ok(top.topTeams[0].id === 1 && top.favTeams[0].n === 1 && top.motmTop[0].id === 1, 'برترین‌ها');

const img = await (await ep('image'))({ id: 1, size: 'full' }, ctxOf(1));
ok(img.data === 'FULL1' && (await (await ep('image'))({ id: 1 }, ctxOf(1))).data === 'THUMB1', 'تصویر thumb/full');
try { await (await ep('afgHome'))({}, {}); ok(false, 'بدون کاربر باید خطا بدهد'); } catch (e) { ok(true, 'بدون initData رد شد'); }
console.log('users:', handle.prepare('SELECT COUNT(*) c FROM users').get().c);
