// تعریف موجودیت‌هایی که ادمین از طریق ربات مدیریت می‌کند. برای افزودن فیلد، یک خط به fields اضافه کنید
// (و اگر ستون جدید است، در schema.js هم اضافه و migrate کنید).
//   type: text | long | number | date | url | photo | select | ref | datetime
import { AFG_CHANNELS_FA } from './channels-fa.js';
import { KINDS, PLATFORMS, PLATFORM_FA, POSITIONS, SPORTS, STATUSES } from './config.js';

const social = PLATFORMS.map((p) => ({ k: `social.${p}`, label: PLATFORM_FA[p], type: 'url', platform: p }));
export const fa = (list, v) => (list.find((x) => x.v === v) || {}).fa || v || '—';

export const ENTITIES = {
  league: {
    table: 'leagues', fa: 'لیگ', plural: 'لیگ‌ها', icon: '🏆', titleCol: 'name_fa', defaults: {},
    fields: [
      { k: 'name_fa', label: 'نام فارسی', type: 'text', req: true },
      { k: 'sport', label: 'ورزش', type: 'select', options: SPORTS, req: true },
      { k: 'name_en', label: 'نام انگلیسی', type: 'text' },
      { k: 'season', label: 'فصل', type: 'text' },
      { k: 'logo_id', label: 'لوگو', type: 'photo' },
      { k: 'note', label: 'توضیح', type: 'long' },
    ],
  },
  team: {
    table: 'teams', where: "kind = 'club'", fa: 'تیم', plural: 'تیم‌ها', icon: '🛡', titleCol: 'name_fa', defaults: { kind: 'club' },
    fields: [
      { k: 'name_fa', label: 'نام فارسی', type: 'text', req: true },
      { k: 'sport', label: 'ورزش', type: 'select', options: SPORTS, req: true },
      { k: 'league_id', label: 'لیگ', type: 'ref', ref: 'league' },
      { k: 'name_en', label: 'نام انگلیسی', type: 'text' },
      { k: 'city', label: 'شهر', type: 'text' },
      { k: 'founded', label: 'سال تأسیس', type: 'text' },
      { k: 'stadium', label: 'ورزشگاه', type: 'text' },
      { k: 'coach', label: 'سرمربی', type: 'text' },
      { k: 'logo_id', label: 'لوگو', type: 'photo' },
      { k: 'bio', label: 'دربارهٔ تیم', type: 'long' },
      ...social,
    ],
  },
  national: {
    table: 'teams', where: "kind = 'national'", fa: 'تیم ملی', plural: 'تیم‌های ملی', icon: '🇦🇫', titleCol: 'name_fa', defaults: { kind: 'national' },
    fields: [
      { k: 'name_fa', label: 'نام فارسی', type: 'text', req: true },
      { k: 'sport', label: 'ورزش', type: 'select', options: SPORTS, req: true },
      { k: 'name_en', label: 'نام انگلیسی', type: 'text' },
      { k: 'coach', label: 'سرمربی', type: 'text' },
      { k: 'founded', label: 'سال تأسیس', type: 'text' },
      { k: 'stadium', label: 'ورزشگاه اصلی', type: 'text' },
      { k: 'logo_id', label: 'نشان/لوگو', type: 'photo' },
      { k: 'bio', label: 'دربارهٔ تیم', type: 'long' },
      ...social,
    ],
  },
  player: {
    table: 'people', where: "type = 'player'", fa: 'بازیکن', plural: 'بازیکنان', icon: '👟', titleCol: 'name', defaults: { type: 'player' },
    fields: [
      { k: 'name', label: 'نام', type: 'text', req: true },
      { k: 'team_id', label: 'تیم', type: 'ref', ref: 'anyteam', req: true },
      { k: 'role', label: 'پست', type: 'select', options: POSITIONS },
      { k: 'number', label: 'شمارهٔ پیراهن', type: 'number' },
      { k: 'birth', label: 'تاریخ تولد', type: 'date' },
      { k: 'nationality', label: 'ملیت', type: 'text' },
      { k: 'height', label: 'قد', type: 'text' },
      { k: 'photo_id', label: 'عکس', type: 'photo' },
      { k: 'bio', label: 'درباره', type: 'long' },
      ...social,
    ],
  },
  staff: {
    table: 'people', where: "type = 'staff'", fa: 'شخصیت مهم', plural: 'اشخاص مهم تیم‌ها', icon: '👔', titleCol: 'name', defaults: { type: 'staff' },
    fields: [
      { k: 'name', label: 'نام', type: 'text', req: true },
      { k: 'team_id', label: 'تیم', type: 'ref', ref: 'anyteam', req: true },
      { k: 'role', label: 'سمت (مربی، رئیس باشگاه، ...)', type: 'text', req: true },
      { k: 'photo_id', label: 'عکس', type: 'photo' },
      { k: 'bio', label: 'درباره', type: 'long' },
      ...social,
    ],
  },
  match: {
    table: 'matches', fa: 'بازی', plural: 'بازی‌ها', icon: '📅', titleCol: 'id', defaults: {}, order: 'start_ts DESC',
    fields: [
      { k: 'sport', label: 'ورزش', type: 'select', options: SPORTS, req: true },
      { k: 'home_id', label: 'تیم میزبان', type: 'ref', ref: 'anyteam', req: true },
      { k: 'away_id', label: 'تیم مهمان', type: 'ref', ref: 'anyteam', req: true },
      { k: 'start_ts', label: 'ساعت شروع (به وقت کابل، مثل 2026-12-05 16:30)', type: 'datetime', req: true },
      { k: 'league_id', label: 'لیگ', type: 'ref', ref: 'league' },
      { k: 'venue', label: 'ورزشگاه', type: 'text' },
      { k: 'status', label: 'وضعیت', type: 'select', options: STATUSES },
      { k: 'home_score', label: 'گل/امتیاز میزبان', type: 'number' },
      { k: 'away_score', label: 'گل/امتیاز مهمان', type: 'number' },
      { k: 'channel', label: 'شبکهٔ پخش', type: 'select', options: AFG_CHANNELS_FA },
      { k: 'note', label: 'توضیح', type: 'long' },
    ],
  },
};

// منبع گزینه‌ها برای فیلدهای ref
export const REFS = {
  league: { table: 'leagues', col: 'name_fa' },
  anyteam: { table: 'teams', col: 'name_fa' },
};
export { KINDS };
