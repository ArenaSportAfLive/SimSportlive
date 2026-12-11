// ساخت data/afghan.json از همهٔ «منبع‌ها» (scripts/afghan/sources/*.mjs). هر منبع یک ماژول است — قرارداد: docs/adr/0001-afghan-data-contract.md
// اگر یک منبع خطا بدهد، بقیه ادامه می‌دهند؛ بازی‌های نامعتبر کنار گذاشته می‌شوند (و در sources[].dropped می‌آیند).
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { validateMatch } from './validate.mjs';

const dir = fileURLToPath(new URL('./sources/', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort();

const sources = [];
const leagues = new Map();
const matches = new Map();

for (const f of files) {
  const info = { id: f.replace(/\.mjs$/, ''), name: '', fetchedAt: new Date().toISOString(), ok: false, count: 0, dropped: 0, error: null };
  try {
    const mod = await import(pathToFileURL(dir + f).href);
    info.id = mod.id || info.id;
    info.name = mod.name || '';
    for (const l of mod.leagues || []) leagues.set(l.id, l);
    const got = await mod.fetchMatches({ now: Date.now() });
    for (const m of got) {
      const errs = validateMatch({ source: info.id, ...m });
      if (errs.length) { info.dropped++; console.warn(`[${info.id}] بازی رد شد (${m && m.id}): ${errs.join('; ')}`); continue; }
      matches.set(m.id, { source: info.id, channels: [], ...m });
    }
    info.ok = true;
    info.count = got.length - info.dropped;
  } catch (e) {
    info.error = String(e.message || e);
    console.error(`[${info.id}] خطا: ${info.error}`);
  }
  sources.push(info);
}

const list = [...matches.values()].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
mkdirSync('data', { recursive: true });
writeFileSync('data/afghan.json', JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), sources, leagues: [...leagues.values()], matches: list }));
console.log(`afghan: ${list.length} match(es) from ${sources.filter((s) => s.ok).length}/${sources.length} source(s)`);
