// دکمه‌های پنل مدیریت
import { api } from 'sdk';
import { handleCallback, isAdmin } from '../lib/admin.js';

export default async function (cq) {
  if (!isAdmin(cq.from.id)) {
    return api.answerCallbackQuery({ callback_query_id: cq.id, text: 'دسترسی ندارید.', show_alert: true });
  }
  return handleCallback(cq);
}
