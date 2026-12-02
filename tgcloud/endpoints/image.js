// تصویر (base64) برای لوگوها و عکس‌ها. size: 'thumb' (پیش‌فرض) یا 'full'
import { EndpointError } from 'sdk';
import { get, num, touch } from '../lib/app.js';

export default async function ({ id, size = 'thumb' }, ctx) {
  await touch(ctx);
  id = num(id);
  const r = await get`SELECT mime, thumb, full FROM images WHERE id = ${id}`;
  if (!r) throw new EndpointError('تصویر پیدا نشد.', { code: 'NOT_FOUND' });
  return { mime: r.mime || 'image/jpeg', data: size === 'full' ? r.full || r.thumb : r.thumb || r.full };
}
