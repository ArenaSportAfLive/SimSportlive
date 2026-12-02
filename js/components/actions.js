// دکمه‌های پخش زنده کنار یک رویداد (فقط وقتی در حال پخش است نشان داده می‌شود)
import { CHANNELS, MATCH_CHANNELS } from '../../config/channels.js';
import { h } from '../lib/dom.js';

// فهرست id → شبکه‌های فعال (بدون تکرار)
export const channelsFor = (ids) =>
  [...new Set(ids)].map((id) => CHANNELS.find((c) => c.id === id)).filter((c) => c && c.enabled !== false);
export const matchChannels = (extra = []) => channelsFor([...extra, ...MATCH_CHANNELS]);

export function liveActions({ chans = matchChannels(), onPlay, onVlc }) {
  return h('div', { class: 'live-actions' },
    h('div', { class: 'row' }, chans.map((c) => h('button', { class: 'btn-ch', onclick: () => onPlay(c) }, `📺 ${c.name}`))),
    h('div', { class: 'vlc-row' },
      h('span', { class: 'vlc-lbl' }, 'اگر در مرورگر پخش نشد، با VLC باز کنید:'),
      chans.map((c) => h('button', { class: 'btn-vlc', onclick: () => onVlc(c) }, c.name))),
    h('div', { class: 'vlc-note' }, 'برای VLC باید برنامهٔ VLC روی گوشی نصب باشد.'));
}
