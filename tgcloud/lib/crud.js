// خواندن/نوشتن/حذف موجودیت‌ها (لیگ، تیم، بازیکن، بازی، ...). فقط ستون‌های تعریف‌شده در entities.js مجاز است.
import { db } from 'sdk';
import { ENTITIES, REFS, fa } from './entities.js';
import { json, raw, run, sql } from './db.js';
import { clip, esc, kabulToTs, normUrl, tsToKabul } from './util.js';

const E = (name) => { const e = ENTITIES[name]; if (!e) throw new Error('unknown entity ' + name); return e; };
const WHERE = (e) => raw(e.where || '1 = 1');
const hasUpdated = (e) => e.table === 'teams' || e.table === 'people';

export async function list(name, page = 0, size = 8, teamId = null) {
  const e = E(name);
  const extra = teamId ? raw(` AND team_id = ${Number(teamId)}`) : raw('');
  const rows = await db.all(sql`SELECT * FROM ${raw(e.table)} WHERE ${WHERE(e)}${extra} ORDER BY ${raw(e.order || 'id DESC')} LIMIT ${size} OFFSET ${page * size}`);
  const t = await db.get(sql`SELECT COUNT(*) AS c FROM ${raw(e.table)} WHERE ${WHERE(e)}${extra}`);
  return { rows, total: t ? t.c : 0 };
}

export const getRow = (name, id) => db.get(sql`SELECT * FROM ${raw(E(name).table)} WHERE id = ${Number(id)}`);

async function nameOf(table, col, id) {
  if (!id) return '—';
  const r = await db.get(sql`SELECT ${raw(col)} AS n FROM ${raw(table)} WHERE id = ${Number(id)}`);
  return r ? r.n : '؟';
}

// عنوان قابل‌خواندن یک ردیف
export async function label(name, row) {
  if (name === 'match') {
    return `${await nameOf('teams', 'name_fa', row.home_id)} 🆚 ${await nameOf('teams', 'name_fa', row.away_id)} — ${tsToKabul(row.start_ts)}`;
  }
  const e = E(name);
  const base = row[e.titleCol] || '—';
  if (name === 'player' || name === 'staff') return `${base} (${await nameOf('teams', 'name_fa', row.team_id)})`;
  return base;
}

// مقدار یک فیلد (فیلدهای social.* از ستون JSON خوانده می‌شوند)
export function raw_value(row, f) {
  if (f.k.startsWith('social.')) return json(row.social)[f.k.slice(7)] ?? null;
  return row[f.k] ?? null;
}

export async function display(f, row) {
  const v = raw_value(row, f);
  if (v === null || v === '' || v === undefined) return '—';
  switch (f.type) {
    case 'select': return fa(f.options, v);
    case 'ref': return esc(await nameOf(REFS[f.ref].table, REFS[f.ref].col, v));
    case 'datetime': return tsToKabul(v);
    case 'photo': return '🖼 دارد';
    case 'long': return esc(clip(v, 140));
    case 'url': return esc(clip(v, 60));
    default: return esc(v);
  }
}

// تبدیل ورودی متنی کاربر به مقدار ذخیره‌شدنی. خطا → { error }
export function parseInput(f, text) {
  const t = String(text).trim();
  if (f.type === 'number') return /^-?\d+$/.test(t) ? { value: Number(t) } : { error: 'فقط عدد (انگلیسی) بفرستید.' };
  if (f.type === 'datetime') { const ts = kabulToTs(t); return ts ? { value: ts } : { error: 'قالب درست: 2026-12-05 16:30' }; }
  if (f.type === 'url') return t.length < 2 ? { error: 'آدرس یا نام کاربری را بفرستید.' } : { value: normUrl(f.platform, t) };
  return t ? { value: t } : { error: 'خالی است.' };
}

function split(e, data) {
  const cols = {};
  const soc = {};
  for (const [k, v] of Object.entries(data)) {
    if (k.startsWith('social.')) soc[k.slice(7)] = v;
    else if (e.fields.some((f) => f.k === k) || k in e.defaults) cols[k] = v;
  }
  return { cols, soc };
}

export async function insert(name, data) {
  const e = E(name);
  const { cols, soc } = split(e, { ...e.defaults, ...data });
  if (Object.keys(soc).length) cols.social = JSON.stringify(soc);
  const keys = Object.keys(cols);
  const res = await run(`INSERT INTO ${e.table} (${keys.join(',')}) VALUES (${keys.map((k) => ':' + k).join(',')})`, cols);
  return Number(res.lastInsertRowid);
}

export async function update(name, id, data) {
  const e = E(name);
  const { cols, soc } = split(e, data);
  if (Object.keys(soc).length) {
    const cur = await getRow(name, id);
    cols.social = JSON.stringify({ ...json(cur && cur.social), ...soc });
  }
  const keys = Object.keys(cols);
  if (!keys.length) return;
  await run(`UPDATE ${e.table} SET ${keys.map((k) => `${k} = :${k}`).join(', ')}${hasUpdated(e) ? ', updated_at = unixepoch()' : ''} WHERE id = :id`, { ...cols, id });
}

// حذف همراه با پاک‌سازی داده‌های وابسته (چون کلید خارجی نداریم، دستی انجام می‌شود)
export async function remove(name, id) {
  const e = E(name);
  const row = await getRow(name, id);
  if (!row) return;
  const dropImage = (imgId) => (imgId ? run('DELETE FROM images WHERE id = :id', { id: imgId }) : null);
  if (e.table === 'leagues') {
    await run('UPDATE teams SET league_id = NULL WHERE league_id = :id', { id });
    await run('UPDATE matches SET league_id = NULL WHERE league_id = :id', { id });
    await dropImage(row.logo_id);
  } else if (e.table === 'teams') {
    const ppl = await db.all(sql`SELECT id, photo_id FROM people WHERE team_id = ${id}`);
    for (const p of ppl) await remove('player', p.id);
    const ms = await db.all(sql`SELECT id FROM matches WHERE home_id = ${id} OR away_id = ${id}`);
    for (const m of ms) await remove('match', m.id);
    await run("DELETE FROM ratings WHERE kind = 'team' AND target_id = :id", { id });
    await run("DELETE FROM favorites WHERE kind = 'team' AND target_id = :id", { id });
    await dropImage(row.logo_id);
  } else if (e.table === 'people') {
    await run("DELETE FROM ratings WHERE kind = 'player' AND target_id = :id", { id });
    await run("DELETE FROM favorites WHERE kind = 'player' AND target_id = :id", { id });
    await run('DELETE FROM motm WHERE player_id = :id', { id });
    await dropImage(row.photo_id);
  } else if (e.table === 'matches') {
    await run("DELETE FROM ratings WHERE kind = 'match' AND target_id = :id", { id });
    await run('DELETE FROM motm WHERE match_id = :id', { id });
  }
  await run(`DELETE FROM ${e.table} WHERE id = :id`, { id });
}

// گزینه‌های انتخابی برای فیلد ref (با جست‌وجوی اختیاری)
export async function refOptions(ref, q, page, size = 8) {
  const r = REFS[ref];
  const rows = q
    ? await db.all(sql`SELECT id, ${raw(r.col)} AS n FROM ${raw(r.table)} WHERE ${raw(r.col)} LIKE ${'%' + q + '%'} ORDER BY ${raw(r.col)} LIMIT ${size} OFFSET ${page * size}`)
    : await db.all(sql`SELECT id, ${raw(r.col)} AS n FROM ${raw(r.table)} ORDER BY ${raw(r.col)} LIMIT ${size} OFFSET ${page * size}`);
  const t = q
    ? await db.get(sql`SELECT COUNT(*) AS c FROM ${raw(r.table)} WHERE ${raw(r.col)} LIKE ${'%' + q + '%'}`)
    : await db.get(sql`SELECT COUNT(*) AS c FROM ${raw(r.table)}`);
  return { rows, total: t ? t.c : 0 };
}
