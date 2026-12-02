// شبکه‌هایی که کنار بازی‌ها دکمه می‌شوند: اول شبکه‌های جدول پخش (extra)، بعد MATCH_CHANNELS از config/channels.js
import { CHANNELS, MATCH_CHANNELS } from '../../config/channels.js';

export const matchChannelsList = (extra = []) =>
  [...new Set([...extra, ...MATCH_CHANNELS])].map((id) => CHANNELS.find((c) => c.id === id)).filter((c) => c && c.enabled !== false);
