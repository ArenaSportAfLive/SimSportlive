// تنظیمات بخش ورزش افغانستان و پنل ادمین
export const ADMIN_IDS = [8043897855, 7566522940];   // آی‌دی عددی ادمین‌ها

export const SPORTS = [
  { v: 'football', fa: 'فوتبال' },
  { v: 'futsal', fa: 'فوتسال' },
  { v: 'volleyball', fa: 'والیبال' },
];
export const KINDS = [{ v: 'club', fa: 'باشگاهی' }, { v: 'national', fa: 'ملی' }];
export const STATUSES = [
  { v: 'scheduled', fa: 'برنامه‌ریزی‌شده' }, { v: 'live', fa: 'زنده' },
  { v: 'finished', fa: 'پایان‌یافته' }, { v: 'postponed', fa: 'به تعویق افتاد' },
];
export const POSITIONS = [
  { v: 'GK', fa: 'دروازه‌بان' }, { v: 'DF', fa: 'مدافع' }, { v: 'MF', fa: 'هافبک' }, { v: 'FW', fa: 'مهاجم' },
  { v: 'OH', fa: 'پشت‌خط‌زن/دریافت‌کننده' }, { v: 'MB', fa: 'میانی' }, { v: 'S', fa: 'پاسور' }, { v: 'L', fa: 'لیبرو' },
];
export const PLATFORMS = ['instagram', 'facebook', 'telegram', 'youtube', 'x', 'website'];
export const PLATFORM_FA = { instagram: 'اینستاگرام', facebook: 'فیسبوک', telegram: 'تلگرام', youtube: 'یوتیوب', x: 'ایکس (توییتر)', website: 'وب‌سایت' };
export const TZ_OFFSET_MIN = 270;   // وقت کابل = UTC+4:30 (برای ورودی ساعت بازی‌ها)

// لینک باز کردن مینی‌اپ از طریق ربات (در BotFather: Bot Settings ← Configure Mini App را روشن کنید)
export const BOT_USERNAME = 'Live_stream_AF_Bot';
export const miniAppLink = (param = '') => `https://t.me/${BOT_USERNAME}${param ? '?startapp=' + param : ''}`;
