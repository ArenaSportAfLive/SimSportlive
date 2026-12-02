// کمک‌های عمومی (بدون وابستگی؛ در محیط Serverless فقط جاوااسکریپت خالص داریم)
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// بایت‌ها → base64 (Buffer و btoa در دسترس نیست)
export function toBase64(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    out.push(B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '='));
  }
  return out.join('');
}

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const camel = (row) => {
  if (!row) return row;
  const o = {};
  for (const [k, v] of Object.entries(row)) o[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = v;
  return o;
};
export const camelAll = (rows) => rows.map(camel);
export const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

// ورودی ساعت «2026-12-05 16:30» به وقت کابل → ثانیهٔ UNIX
export function kabulToTs(text, offsetMin = 270) {
  const m = String(text).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 1000) - offsetMin * 60;
}
export function tsToKabul(ts, offsetMin = 270) {
  const d = new Date((ts + offsetMin * 60) * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

// آدرس شبکه‌های اجتماعی را از «@نام» یا «نام» کامل می‌کند
const BASES = { instagram: 'https://instagram.com/', facebook: 'https://facebook.com/', telegram: 'https://t.me/', x: 'https://x.com/', youtube: 'https://youtube.com/' };
export function normUrl(platform, v) {
  v = String(v).trim();
  if (/^https?:\/\//i.test(v)) return v;
  if (platform === 'website') return 'https://' + v.replace(/^\/+/, '');
  return (BASES[platform] || 'https://') + v.replace(/^@/, '').replace(/^\/+/, '');
}
