// دیتابیس ربات (SQLite روی Telegram Serverless). بعد از هر تغییر:  npx tgcloud push  و  npx tgcloud migrate
// نکته: کلید خارجی (foreign key) در این پلتفرم ممنوع است؛ ارتباط‌ها با ستون‌های ساده (team_id، ...) نگه داشته می‌شوند.
import { table, integer, text, index, uniqueIndex, sql } from 'sdk/db';

const now = sql`(unixepoch())`;

// کاربرانی که مینی‌اپ را باز کرده‌اند
export const users = table('users', {
  tgId: integer('tg_id').primaryKey(),
  name: text('name'),
  username: text('username'),
  firstSeen: integer('first_seen').default(now),
  lastSeen: integer('last_seen').default(now),
});

// تصویرها (لوگوی تیم، عکس بازیکن). به‌صورت base64 نگه داشته می‌شوند تا مینی‌اپ مستقیم بخواند.
export const images = table('images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  mime: text('mime').default('image/jpeg'),
  thumb: text('thumb'),     // نسخهٔ کوچک (لیست‌ها)
  full: text('full'),       // نسخهٔ بزرگ‌تر (صفحهٔ جزئیات)
  fileId: text('file_id'),  // برای فرستادن دوبارهٔ عکس در خود تلگرام
  created: integer('created_at').default(now),
});

export const leagues = table('leagues', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nameFa: text('name_fa').notNull(),
  nameEn: text('name_en'),
  sport: text('sport').notNull().default('football'),   // football | futsal | volleyball
  season: text('season'),
  logoId: integer('logo_id'),
  note: text('note'),
  created: integer('created_at').default(now),
});

// تیم‌های باشگاهی و ملی
export const teams = table('teams', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nameFa: text('name_fa').notNull(),
  nameEn: text('name_en'),
  kind: text('kind').notNull().default('club'),          // club | national
  sport: text('sport').notNull().default('football'),
  leagueId: integer('league_id'),
  city: text('city'),
  founded: text('founded'),
  stadium: text('stadium'),
  coach: text('coach'),
  bio: text('bio'),
  logoId: integer('logo_id'),
  social: text('social'),                                // JSON: {instagram, facebook, telegram, youtube, x, website}
  created: integer('created_at').default(now),
  updated: integer('updated_at').default(now),
}, (t) => ({ byLeague: index('idx_teams_league').on(t.leagueId), byKind: index('idx_teams_kind').on(t.kind) }));

// بازیکنان و اشخاص مهم تیم (type = player | staff)
export const people = table('people', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  teamId: integer('team_id'),
  type: text('type').notNull().default('player'),
  name: text('name').notNull(),
  role: text('role'),                                    // پست بازیکن یا سمت (مربی، رئیس باشگاه، ...)
  number: integer('number'),
  birth: text('birth'),
  nationality: text('nationality'),
  height: text('height'),
  bio: text('bio'),
  photoId: integer('photo_id'),
  social: text('social'),
  created: integer('created_at').default(now),
  updated: integer('updated_at').default(now),
}, (t) => ({ byTeam: index('idx_people_team').on(t.teamId) }));

export const matches = table('matches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  leagueId: integer('league_id'),
  sport: text('sport').notNull().default('football'),
  homeId: integer('home_id').notNull(),
  awayId: integer('away_id').notNull(),
  startTs: integer('start_ts').notNull(),                // ثانیهٔ UNIX
  venue: text('venue'),
  status: text('status').notNull().default('scheduled'), // scheduled | live | finished | postponed
  homeScore: integer('home_score'),
  awayScore: integer('away_score'),
  channel: text('channel'),                              // id شبکه از config/channels.js (اختیاری)
  note: text('note'),
  created: integer('created_at').default(now),
}, (t) => ({ byStart: index('idx_matches_start').on(t.startTs) }));

// امتیاز ۱ تا ۵ کاربران به تیم / بازیکن / بازی
export const ratings = table('ratings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  kind: text('kind').notNull(),                          // team | player | match
  targetId: integer('target_id').notNull(),
  score: integer('score').notNull(),
  ts: integer('ts').default(now),
}, (t) => ({ uq: uniqueIndex('uq_rating').on(t.userId, t.kind, t.targetId) }));

// تیم و بازیکن مورد علاقه (از هر نوع فقط یکی برای هر کاربر)
export const favorites = table('favorites', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  kind: text('kind').notNull(),                          // team | player
  targetId: integer('target_id').notNull(),
  ts: integer('ts').default(now),
}, (t) => ({ uq: uniqueIndex('uq_fav').on(t.userId, t.kind) }));

// رأی «بهترین بازیکن بازی»
export const motm = table('motm', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  matchId: integer('match_id').notNull(),
  playerId: integer('player_id').notNull(),
  ts: integer('ts').default(now),
}, (t) => ({ uq: uniqueIndex('uq_motm').on(t.userId, t.matchId) }));

// وضعیت گفتگوی ادمین با ربات (مرحلهٔ فرم)
export const sessions = table('sessions', {
  tgId: integer('tg_id').primaryKey(),
  state: text('state'),
  updated: integer('updated_at').default(now),
});


