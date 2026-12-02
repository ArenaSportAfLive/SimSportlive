// شبیه‌ساز «sdk/db» برای آزمایش محلی (با node:sqlite). فقط بخشی را دارد که پروژه استفاده می‌کند.
export const sql = Object.assign((strings, ...values) => ({ strings, values }), { raw: (t) => ({ raw: String(t) }) });

export function render(q) {
  if (q && q.raw !== undefined) return { text: q.raw, params: [] };
  let text = '';
  const params = [];
  q.strings.forEach((s, i) => {
    text += s;
    if (i < q.values.length) {
      const v = q.values[i];
      if (v && typeof v === 'object' && (v.raw !== undefined || v.strings)) { const r = render(v); text += r.text; params.push(...r.params); }
      else { text += '?'; params.push(v === undefined ? null : v); }
    }
  });
  return { text, params };
}

const col = (type) => (name, opts) => {
  const c = { name, type, pk: false, auto: false, notNull: false, def: undefined, unique: false };
  c.primaryKey = (o = {}) => { c.pk = true; c.auto = !!o.autoIncrement; return c; };
  c.notNull = () => { c.notNull = true; return c; };
  c.default = (v) => { c.def = v; return c; };
  c.unique = () => { c.unique = true; return c; };
  return c;
};
export const integer = col('INTEGER'), text = col('TEXT'), real = col('REAL'), blob = col('BLOB');
const idx = (unique) => (name) => ({ name, unique, cols: [], on(...c) { this.cols = c; return this; } });
export const index = idx(false), uniqueIndex = idx(true);

export const REGISTRY = [];
export function table(name, cols, extras) {
  REGISTRY.push({ name, cols, extras });
  return { name, ...cols };
}

export function ddl() {
  const out = [];
  for (const t of REGISTRY) {
    const defs = Object.values(t.cols).map((c) => {
      let s = `${c.name} ${c.type}`;
      if (c.pk) s += ' PRIMARY KEY' + (c.auto ? ' AUTOINCREMENT' : '');
      if (c.notNull === true) s += ' NOT NULL';
      if (c.def !== undefined) s += ` DEFAULT ${c.def && c.def.strings ? render(c.def).text : typeof c.def === 'string' ? `'${c.def}'` : c.def}`;
      return s;
    });
    out.push(`CREATE TABLE IF NOT EXISTS ${t.name} (${defs.join(', ')})`);
    if (t.extras) for (const ix of Object.values(t.extras(t.cols))) {
      out.push(`CREATE ${ix.unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS ${ix.name} ON ${t.name} (${ix.cols.map((c) => c.name).join(', ')})`);
    }
  }
  return out;
}
