// پیام‌های ربات: /start برای همه، و پنل مدیریت (/admin) فقط برای ادمین‌ها.
import { api } from 'sdk';
import { handleMessage, homeMenu, isAdmin } from '../lib/admin.js';
import { miniAppLink } from '../lib/config.js';

const open = (param) => [[{ text: '📺 باز کردن مینی‌اپ', url: miniAppLink(param) }]];

export default async function (message) {
  if (!message.chat || message.chat.type !== 'private') return;
  const chat = message.chat.id;
  const text = (message.text || '').trim();
  const admin = isAdmin(message.from.id);

  if (text === '/id') return api.sendMessage({ chat_id: chat, text: `آی‌دی عددی شما: ${message.from.id}` });

  if (admin) {
    const handled = await handleMessage(message);
    if (handled) return;
  }

  if (text.startsWith('/start')) {
    return api.sendMessage({
      chat_id: chat, parse_mode: 'HTML',
      text: '👋 به <b>SimSport Live</b> خوش آمدید.\nبرنامهٔ بازی‌ها، پخش زنده، اخبار و ورزش افغانستان در مینی‌اپ است.' + (admin ? '\n\n🛠 مدیریت اطلاعات: /admin' : ''),
      reply_markup: { inline_keyboard: open('home') },
    });
  }
  if (admin && (text === '/admin' || text === '/menu')) return homeMenu(chat);

  return api.sendMessage({ chat_id: chat, text: 'برای دیدن برنامه و پخش زنده، مینی‌اپ را باز کنید.', reply_markup: { inline_keyboard: open('home') } });
}
