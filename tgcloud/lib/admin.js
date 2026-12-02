// پنل ادمین داخل ربات: افزودن/ویرایش/حذف لیگ، تیم، تیم ملی، بازیکن، اشخاص مهم و بازی‌ها.
// گفتگو مرحله‌به‌مرحله است و وضعیتش در جدول sessions نگه داشته می‌شود (handlerها بی‌حافظه‌اند).
import { api, BotApiError, db } from 'sdk';
import { ADMIN_IDS } from './config.js';
import { display, getRow, insert, label, list, parseInput, raw_value, refOptions, remove, update } from './crud.js';
import { ENTITIES, REFS } from './entities.js';
import { get, json, run, sql } from './db.js';
import { esc, toBase64 } from './util.js';

export const isAdmin = (id) => ADMIN_IDS.includes(id);
const PAGE = 8;
const MENU = ['league', 'team', 'national', 'player', 'staff', 'match'];

// ───────────── ابزارهای تلگرام ─────────────
const btn = (text, data) => ({ text, callback_data: data });
const send = (chat_id, text, rows) => api.sendMessage({
  chat_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true },
  ...(rows ? { reply_markup: { inline_keyboard: rows } } : {}),
});
// اگر پیام قابل ویرایش بود ویرایش می‌کند، وگرنه پیام تازه می‌فرستد
async function show(cq, text, rows) {
  const m = cq.message;
  try {
    return await api.editMessageText({ chat_id: m.chat.id, message_id: m.message_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: rows } });
  } catch (e) {
    if (!(e instanceof BotApiError) || e.code !== 400) throw e;
    if (/not modified/i.test(e.description)) return null;
    return send(m.chat.id, text, rows);
  }
}
const short = (s) => String(s).split('(')[0].trim();

// ───────────── وضعیت گفتگو ─────────────
async function getSession(id) {
  const r = await get`SELECT state FROM sessions WHERE tg_id = ${id}`;
  return r ? json(r.state, null) : null;
}
const setSession = (id, st) => run(
  'INSERT INTO sessions (tg_id, state) VALUES (:id, :s) ON CONFLICT(tg_id) DO UPDATE SET state = excluded.state, updated_at = unixepoch()',
  { id, s: JSON.stringify(st) });
const clearSession = (id) => run('DELETE FROM sessions WHERE tg_id = :id', { id });

// ───────────── منوها ─────────────
export async function homeMenu(chat, cq) {
  const rows = [];
  for (let i = 0; i < MENU.length; i += 2) {
    rows.push(MENU.slice(i, i + 2).map((n) => btn(`${ENTITIES[n].icon} ${ENTITIES[n].plural}`, `l:${n}:0`)));
  }
  rows.push([btn('📊 آمار', 'st')]);
  const text = '🛠 <b>پنل مدیریت ورزش افغانستان</b>\nیک بخش را انتخاب کنید:';
  return cq ? show(cq, text, rows) : send(chat, text, rows);
}

async function listView(cq, name, page, teamId) {
  const e = ENTITIES[name];
  const { rows, total } = await list(name, page, PAGE, teamId);
  const kb = [];
  for (const r of rows) kb.push([btn(String(await label(name, r)).slice(0, 55), `v:${name}:${r.id}`)]);
  const nav = [];
  if (page > 0) nav.push(btn('◀️ قبلی', `l:${name}:${page - 1}${teamId ? ':' + teamId : ''}`));
  if ((page + 1) * PAGE < total) nav.push(btn('بعدی ▶️', `l:${name}:${page + 1}${teamId ? ':' + teamId : ''}`));
  if (nav.length) kb.push(nav);
  kb.push([btn(`➕ ${e.fa} جدید`, `n:${name}${teamId ? ':' + teamId : ''}`)]);
  kb.push([btn('🏠 منو', 'h')]);
  return show(cq, `${e.icon} <b>${e.plural}</b> — ${total} مورد`, kb);
}

async function itemText(name, row) {
  const e = ENTITIES[name];
  let t = `${e.icon} <b>${esc(await label(name, row))}</b>  <code>#${row.id}</code>\n\n`;
  for (const f of e.fields) t += `• ${esc(short(f.label))}: ${await display(f, row)}\n`;
  return t;
}

async function itemView(cq, chat, name, id) {
  const e = ENTITIES[name];
  const row = await getRow(name, id);
  if (!row) return cq ? show(cq, 'پیدا نشد.', [[btn('🏠 منو', 'h')]]) : send(chat, 'پیدا نشد.');
  const kb = [];
  for (let i = 0; i < e.fields.length; i += 2) {
    kb.push(e.fields.slice(i, i + 2).map((f, j) => btn(`✏️ ${short(f.label)}`.slice(0, 30), `e:${name}:${id}:${i + j}`)));
  }
  const extra = [];
  if (e.fields.some((f) => f.type === 'photo' && row[f.k])) extra.push(btn('🖼 دیدن عکس', `ph:${name}:${id}`));
  if (name === 'team' || name === 'national') {
    extra.push(btn('👟 بازیکنان', `l:player:0:${id}`), btn('➕ بازیکن', `n:player:${id}`));
    kb.push([btn('👔 اشخاص مهم', `l:staff:0:${id}`), btn('➕ شخص مهم', `n:staff:${id}`)]);
  }
  if (extra.length) kb.push(extra);
  kb.push([btn('🗑 حذف', `d:${name}:${id}`), btn('⬅️ فهرست', `l:${name}:0`), btn('🏠 منو', 'h')]);
  const text = await itemText(name, row);
  return cq ? show(cq, text, kb) : send(chat, text, kb);
}

// ───────────── فرم: پرسیدن هر فیلد ─────────────
const fieldOf = (st) => ENTITIES[st.ent].fields.find((f) => f.k === st.cur);

async function ask(chat, st, msgForEdit) {
  const f = fieldOf(st);
  const rows = [];
  const cancel = [btn('❌ لغو', 'x')];
  let text = `<b>${esc(f.label)}</b>`;
  if (f.type === 'select') {
    f.options.forEach((o) => rows.push([btn(o.fa, `o:${o.v}`)]));
    text += '\nیکی را انتخاب کنید:';
  } else if (f.type === 'ref') {
    const { rows: opts, total } = await refOptions(f.ref, st.q || '', st.page || 0, PAGE);
    opts.forEach((o) => rows.push([btn(String(o.n).slice(0, 50), `r:${o.id}`)]));
    const nav = [];
    if ((st.page || 0) > 0) nav.push(btn('◀️', `rp:${st.page - 1}`));
    if (((st.page || 0) + 1) * PAGE < total) nav.push(btn('▶️', `rp:${(st.page || 0) + 1}`));
    if (nav.length) rows.push(nav);
    text += `\nیکی را انتخاب کنید یا بخشی از نام را بنویسید تا جست‌وجو شود.${total ? '' : '\n⚠️ هنوز موردی ثبت نشده است.'}`;
  } else if (f.type === 'photo') {
    text += '\nعکس را (به‌صورت Photo، نه فایل) بفرستید.';
  } else if (f.type === 'datetime') {
    text += '\nبه وقت کابل بفرستید، مثل: <code>2026-12-05 16:30</code>';
  } else if (f.type === 'number') {
    text += '\nفقط عدد بفرستید.';
  } else if (f.type === 'url') {
    text += '\nآدرس کامل یا فقط نام کاربری (مثلاً @name) بفرستید.';
  } else {
    text += '\nمتن را بفرستید.';
  }
  const skipRow = [];
  if (!f.req || st.mode === 'edit') skipRow.push(btn(st.mode === 'edit' ? '🧹 پاک کردن مقدار' : '⏭ رد کردن', 'sk'));
  rows.push([...skipRow, ...cancel]);
  if (msgForEdit) return show(msgForEdit, text, rows);
  return send(chat, text, rows);
}

async function beginAdd(chat, name, preset, cq) {
  const e = ENTITIES[name];
  const queue = e.fields.filter((f) => f.req && !(preset && f.k === 'team_id')).map((f) => f.k);
  const data = preset ? { team_id: Number(preset) } : {};
  const st = { mode: 'add', ent: name, data, queue, cur: queue[0], page: 0, q: '' };
  await setSession(chat, st);
  if (!queue.length) return finish(chat, st, cq);
  return ask(chat, st, null);
}

async function finish(chat, st) {
  const e = ENTITIES[st.ent];
  let id = st.id;
  if (st.mode === 'add') id = await insert(st.ent, st.data);
  else await update(st.ent, st.id, st.data);
  await clearSession(chat);
  await send(chat, st.mode === 'add' ? `✅ ${e.fa} ذخیره شد. برای تکمیل بقیهٔ اطلاعات، فیلدها را ویرایش کنید.` : '✅ ذخیره شد.');
  return itemView(null, chat, st.ent, id);
}

async function advance(chat, st, value, cq) {
  const f = fieldOf(st);
  if (value !== undefined) st.data[f.k] = value;
  st.queue.shift();
  st.page = 0; st.q = '';
  if (!st.queue.length) return finish(chat, st);
  st.cur = st.queue[0];
  await setSession(chat, st);
  return ask(chat, st, null);
}

// ذخیرهٔ عکس: دو اندازه (کوچک برای لیست، بزرگ‌تر برای جزئیات)
async function storePhoto(photo) {
  const sorted = [...photo].sort((a, b) => a.width - b.width);
  const thumbSz = sorted.find((p) => p.width >= 240) || sorted[sorted.length - 1];
  const fullSz = [...sorted].reverse().find((p) => p.width <= 900) || sorted[0];
  const thumb = toBase64(await api.getFileContent(thumbSz.file_id));
  const full = fullSz.file_id === thumbSz.file_id ? thumb : toBase64(await api.getFileContent(fullSz.file_id));
  const res = await run('INSERT INTO images (mime, thumb, full, file_id) VALUES (:m, :t, :f, :fid)',
    { m: 'image/jpeg', t: thumb, f: full, fid: sorted[sorted.length - 1].file_id });
  return Number(res.lastInsertRowid);
}

// ───────────── ورودی‌ها ─────────────
export async function handleMessage(msg) {
  const chat = msg.chat.id;
  const text = (msg.text || '').trim();

  if (text === '/admin' || text === '/menu') { await clearSession(chat); await homeMenu(chat); return true; }
  if (text === '/cancel') { await clearSession(chat); await send(chat, 'لغو شد.', [[btn('🏠 منو', 'h')]]); return true; }

  const st = await getSession(chat);
  if (!st || !st.cur) return false;
  const f = fieldOf(st);

  if (f.type === 'photo') {
    if (!msg.photo) { await send(chat, 'لطفاً عکس را به‌صورت Photo بفرستید.'); return true; }
    const imgId = await storePhoto(msg.photo);
    if (st.mode === 'edit') {
      const old = await getRow(st.ent, st.id);
      if (old && old[f.k]) await run('DELETE FROM images WHERE id = :id', { id: old[f.k] });
    }
    await advance(chat, st, imgId);
    return true;
  }
  if (f.type === 'select') { await send(chat, 'از دکمه‌ها انتخاب کنید.'); return true; }
  if (f.type === 'ref') {
    if (!text) return true;
    st.q = text; st.page = 0;
    await setSession(chat, st);
    await ask(chat, st, null);
    return true;
  }
  if (!text) return true;
  const parsed = parseInput(f, text);
  if (parsed.error) { await send(chat, `⚠️ ${parsed.error}`); return true; }
  await advance(chat, st, parsed.value);
  return true;
}

export async function handleCallback(cq) {
  const chat = cq.message.chat.id;
  const [a, b, c, d] = cq.data.split(':');
  const ack = (text) => api.answerCallbackQuery({ callback_query_id: cq.id, ...(text ? { text } : {}) }).catch(() => {});
  await ack();

  if (a === 'h') { await clearSession(chat); return homeMenu(chat, cq); }
  if (a === 'l') return listView(cq, b, Number(c || 0), d ? Number(d) : null);
  if (a === 'v') return itemView(cq, chat, b, Number(c));
  if (a === 'n') return beginAdd(chat, b, c, cq);
  if (a === 'ph') {
    const e = ENTITIES[b]; const row = await getRow(b, Number(c));
    const f = e.fields.find((x) => x.type === 'photo' && row && row[x.k]);
    if (!f) return null;
    const img = await get`SELECT file_id FROM images WHERE id = ${row[f.k]}`;
    return img && img.file_id ? api.sendPhoto({ chat_id: chat, photo: img.file_id }) : null;
  }
  if (a === 'e') {
    const e = ENTITIES[b]; const f = e.fields[Number(d)];
    if (!f) return null;
    const st = { mode: 'edit', ent: b, id: Number(c), data: {}, queue: [f.k], cur: f.k, page: 0, q: '' };
    await setSession(chat, st);
    return ask(chat, st, null);
  }
  if (a === 'd') {
    return show(cq, '⚠️ مطمئنید؟ همهٔ اطلاعات وابسته (بازیکنان، بازی‌ها، امتیازها) هم پاک می‌شوند.',
      [[btn('✅ بله، حذف کن', `dy:${b}:${c}`), btn('انصراف', `v:${b}:${c}`)]]);
  }
  if (a === 'dy') { await remove(b, Number(c)); return listView(cq, b, 0, null); }
  if (a === 'st') {
    const n = async (t) => (await get`SELECT COUNT(*) AS c FROM ${sql.raw(t)}`).c;
    const text = `📊 <b>آمار</b>\nکاربران: ${await n('users')}\nلیگ‌ها: ${await n('leagues')}\nتیم‌ها: ${await n('teams')}\nافراد: ${await n('people')}\nبازی‌ها: ${await n('matches')}\nامتیازها: ${await n('ratings')}\nرأی بهترین بازیکن: ${await n('motm')}`;
    return show(cq, text, [[btn('🏠 منو', 'h')]]);
  }

  // انتخاب‌های داخل فرم
  const st = await getSession(chat);
  if (a === 'x') { await clearSession(chat); return show(cq, 'لغو شد.', [[btn('🏠 منو', 'h')]]); }
  if (!st || !st.cur) return null;
  if (a === 'o') return advance(chat, st, b, cq);
  if (a === 'r') return advance(chat, st, Number(b), cq);
  if (a === 'rp') { st.page = Number(b); await setSession(chat, st); return ask(chat, st, cq); }
  if (a === 'sk') {
    const f = fieldOf(st);
    if (st.mode === 'edit' && f.type === 'photo') {
      const old = await getRow(st.ent, st.id);
      if (old && old[f.k]) await run('DELETE FROM images WHERE id = :id', { id: old[f.k] });
    }
    return advance(chat, st, st.mode === 'edit' ? null : undefined, cq);
  }
  return null;
}
void db; void raw_value; void REFS;
