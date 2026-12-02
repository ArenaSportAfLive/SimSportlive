// شبیه‌ساز «sdk» (db, api, fetch, خطاها) برای آزمایش محلی؛ روی پلتفرم واقعی استفاده نمی‌شود.
import { DatabaseSync } from 'node:sqlite';
import { render } from './db.js';

const sqlite = new DatabaseSync(process.env.SHIM_DB || ':memory:');
export const handle = sqlite;

export const db = {
  async all(q) { const r = render(q); return sqlite.prepare(r.text).all(...r.params).map((x) => ({ ...x })); },
  async get(q) { const r = render(q); const x = sqlite.prepare(r.text).get(...r.params); return x ? { ...x } : null; },
  async run(text, named = {}) {
    const res = sqlite.prepare(text).run(named);
    return { rowsAffected: Number(res.changes), lastInsertRowid: Number(res.lastInsertRowid), rows: [] };
  },
};

export class BotApiError extends Error { constructor(m, code = 400) { super(m); this.code = code; this.description = m; } }
export class EndpointError extends Error { constructor(m, parameters = {}) { super(m); this.parameters = parameters; this.type = 'ENDPOINT_ERROR'; } }
export class InputFile { constructor(bytes, name, opts = {}) { this.bytes = bytes; this.name = name; this.type = opts.type; } }

// api: همهٔ فراخوانی‌ها ثبت می‌شود (api.calls) تا در آزمایش بررسی کنیم
export const calls = [];
export const files = {};
let mid = 100;
export const api = new Proxy({}, {
  get: (_, method) => async (params = {}) => {
    calls.push({ method, params });
    if (method === 'getFileContent') return files[params] || new Uint8Array([1, 2, 3, 4, 5]);
    if (method === 'sendMessage' || method === 'sendPhoto') return { message_id: ++mid, chat: { id: params.chat_id } };
    return true;
  },
});
export const fetch = globalThis.fetch;
