// باز کردن لینک پخش در برنامهٔ VLC روی گوشی (VLC باید نصب باشد).
import { SETTINGS } from '../../config/settings.js';
import { vlcSource } from '../../shared/stream.js';
import { copyText, toast } from './dom.js';
import { openLink } from './tg.js';

export const VLC_STORE = {
  android: 'https://play.google.com/store/apps/details?id=org.videolan.vlc',
  ios: 'https://apps.apple.com/app/vlc-for-mobile/id650377962',
};

export function vlcLink(url) {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) {
    const m = url.match(/^(https?):\/\/(.*)$/);
    if (m) return `intent://${m[2]}#Intent;scheme=${m[1]};type=video/*;package=org.videolan.vlc;S.browser_fallback_url=${encodeURIComponent(VLC_STORE.android)};end`;
  }
  return `vlc://${url}`; // iOS و بقیه
}

// داخل تلگرام باز کردن مستقیم vlc:// ممکن نیست؛ پس صفحهٔ واسط open.html را در مرورگر باز می‌کنیم
// (آنجا دکمهٔ «باز کردن در VLC» با لینک مخصوص اندروید/آیفون هست). لینک همزمان کپی هم می‌شود.
export async function openInVlc(ch) {
  const url = vlcSource(ch, SETTINGS.proxy.base);
  const copied = await copyText(url);
  const bridge = new URL('open.html', location.href);
  bridge.searchParams.set('u', url);
  bridge.searchParams.set('n', ch.name || '');
  toast(copied ? 'لینک کپی شد؛ صفحهٔ باز کردن در VLC در حال باز شدن است…' : 'صفحهٔ باز کردن در VLC در حال باز شدن است…', 3500);
  openLink(bridge.href);
}

export const openStore = () => openLink(/iPhone|iPad|iPod/i.test(navigator.userAgent) ? VLC_STORE.ios : VLC_STORE.android);
