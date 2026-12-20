// اعتبارسنجی بازی‌های ورزش افغانستان طبق docs/adr/0001-afghan-data-contract.md
export const SPORTS = ['football', 'futsal', 'volleyball', 'cricket'];
export const PHASES = ['upcoming', 'live', 'finished', 'postponed'];

const isScore = (v) => v === null || v === undefined || (Number.isInteger(v) && v >= 0);

function checkSide(side, name, errs) {
  if (!side || typeof side !== 'object') return errs.push(`${name}: باید شیء باشد`);
  if (typeof side.name !== 'string' || !side.name.trim()) errs.push(`${name}.name: لازم است`);
  if (!isScore(side.score)) errs.push(`${name}.score: عدد صحیح ≥ 0 یا null`);
}

// یک بازی را بررسی می‌کند؛ آرایهٔ خطاها را برمی‌گرداند (خالی = سالم)
export function validateMatch(m) {
  const errs = [];
  if (!m || typeof m !== 'object') return ['بازی باید شیء باشد'];
  if (typeof m.id !== 'string' || !m.id) errs.push('id: لازم است (رشتهٔ پایدار)');
  if (typeof m.source !== 'string' || !m.source) errs.push('source: لازم است');
  if (!SPORTS.includes(m.sport)) errs.push(`sport: یکی از ${SPORTS.join(' | ')}`);
  if (typeof m.league !== 'string' || !m.league) errs.push('league: لازم است');
  if (typeof m.kickoff !== 'string' || Number.isNaN(Date.parse(m.kickoff)) || !/Z$|[+-]\d\d:\d\d$/.test(m.kickoff)) errs.push('kickoff: تاریخ ISO با منطقهٔ زمانی (ترجیحاً UTC با Z)');
  if (!PHASES.includes(m.phase)) errs.push(`phase: یکی از ${PHASES.join(' | ')}`);
  checkSide(m.home, 'home', errs);
  checkSide(m.away, 'away', errs);
  if (m.channels !== undefined && !(Array.isArray(m.channels) && m.channels.every((c) => typeof c === 'string'))) errs.push('channels: آرایه‌ای از id شبکه‌ها');
  return errs;
}

export function validateFile(doc) {
  const errs = [];
  if (!doc || doc.version !== 1) errs.push('version باید 1 باشد');
  if (!Array.isArray(doc.matches)) errs.push('matches باید آرایه باشد');
  else {
    const seen = new Set();
    doc.matches.forEach((m, i) => {
      for (const e of validateMatch(m)) errs.push(`matches[${i}] ${e}`);
      if (m && seen.has(m.id)) errs.push(`matches[${i}] id تکراری: ${m.id}`);
      if (m) seen.add(m.id);
    });
  }
  return errs;
}

// اجرای مستقیم:  node scripts/afghan/validate.mjs data/afghan.json
if (process.argv[1] && process.argv[1].endsWith('validate.mjs') && process.argv[2]) {
  const { readFileSync } = await import('node:fs');
  const errs = validateFile(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(errs.length ? errs.join('\n') : '✅ فایل معتبر است');
  process.exit(errs.length ? 1 : 0);
}
