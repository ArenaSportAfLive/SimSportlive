import { api, calls, files, handle } from 'sdk';
import { ddl } from 'sdk/db';
const root = new URL('../../tgcloud/', import.meta.url).pathname;
await import(root + 'schema.js');
for (const s of ddl()) handle.exec(s);
const msgH = (await import(root + 'handlers/message.js')).default;
const cbH = (await import(root + 'handlers/callback_query.js')).default;
const ADMIN = 8043897855;
let cbId = 0;
const say = async (text, extra = {}) => { calls.length = 0; await msgH({ chat: { id: ADMIN, type: 'private' }, from: { id: ADMIN }, text, ...extra }); return calls.map(c => c.method + ': ' + (c.params.text || '').slice(0, 70).replace(/\n/g, ' ')); };
const tap = async (data) => { calls.length = 0; await cbH({ id: String(++cbId), from: { id: ADMIN }, data, message: { chat: { id: ADMIN }, message_id: 1 } }); return calls.filter(c => c.method !== 'answerCallbackQuery').map(c => c.method + ': ' + (c.params.text || '').slice(0, 80).replace(/\n/g, ' ')); };
const last = () => calls[calls.length - 1].params;
const rowsOf = () => (last().reply_markup?.inline_keyboard || []).flat().map(b => b.callback_data);

console.log('1) /admin →', await say('/admin'));
console.log('2) لیگ جدید →', await tap('n:league'));
console.log('3) نام لیگ →', await say('لیگ برتر افغانستان'));
console.log('4) ورزش (select) →', await tap('o:football'));
handle.exec("SELECT 1");
// تیم‌ها
for (const [name, ent] of [['آتل کابل', 'team'], ['شاهین آسمایی', 'team']]) {
  await tap('n:team'); await say(name); await tap('o:football');
}
console.log('5) تیم‌ها →', handle.prepare('SELECT id,name_fa,kind,sport FROM teams').all());
// لوگوی تیم ۱: ویرایش فیلد عکس
const fieldIdx = (ent, k) => ({ team: ['name_fa','sport','league_id','name_en','city','founded','stadium','coach','logo_id','bio'], player: ['name','team_id','role','number','birth','nationality','height','photo_id','bio'] }[ent]).indexOf(k);
console.log('6) ویرایش لوگو →', await tap(`e:team:1:${fieldIdx('team','logo_id')}`));
files['big'] = new Uint8Array([9,9,9,9]);
console.log('7) ارسال عکس →', await say('', { photo: [{ file_id: 'small', width: 90, height: 90 }, { file_id: 'mid', width: 320, height: 320 }, { file_id: 'big', width: 800, height: 800 }] }));
console.log('   images:', handle.prepare('SELECT id, length(thumb) t, length(full) f, file_id FROM images').all(), '| logo_id:', handle.prepare('SELECT logo_id FROM teams WHERE id=1').get());
// ویرایش فیلد لیگ (ref)
console.log('8) لیگ تیم (ref) →', await tap(`e:team:1:${fieldIdx('team','league_id')}`), rowsOf());
console.log('   انتخاب →', await tap('r:1'));
// بازیکن با تیم از پیش انتخاب‌شده
console.log('9) بازیکن جدید برای تیم ۱ →', await tap('n:player:1'));
console.log('   نام →', await say('احمد رضایی'));
console.log('   DB:', handle.prepare('SELECT id,team_id,type,name FROM people').all());
// شبکهٔ اجتماعی
const socIdx = ['name','team_id','role','number','birth','nationality','height','photo_id','bio','social.instagram'].indexOf('social.instagram');
await tap(`e:player:1:${socIdx}`); console.log('10) اینستاگرام →', await say('@ahmad_r'));
console.log('    social:', handle.prepare('SELECT social FROM people WHERE id=1').get());
// ورودی نامعتبر
await tap('e:player:1:3'); console.log('11) شماره نامعتبر →', await say('abc')); console.log('    شماره معتبر →', await say('10'));
// بازی
await tap('n:match'); await tap('o:football');
console.log('12) میزبان (ref) →', rowsOf().slice(0,3)); await tap('r:1'); await tap('r:2');
console.log('13) ساعت نامعتبر →', await say('فردا')); console.log('    ساعت معتبر →', await say('2026-12-05 16:30'));
console.log('    match:', handle.prepare('SELECT home_id, away_id, start_ts, status FROM matches').get(), new Date(handle.prepare('SELECT start_ts t FROM matches').get().t*1000).toISOString(), '(باید 11:30Z باشد)');
// غیرادمین
calls.length = 0; await cbH({ id: 'x', from: { id: 123 }, data: 'h', message: { chat: { id: 123 }, message_id: 1 } });
console.log('14) غیرادمین →', calls.map(c => c.method + ' ' + (c.params.text||'')));
console.log('15) آمار →', await tap('st'));
console.log('16) حذف تیم ۲ (cascade) →', await tap('dy:team:2'), handle.prepare('SELECT COUNT(*) c FROM matches').get(), '(بازی وابسته باید پاک شده باشد)');
