// ساخت issueهای یک دور از docs/rounds/round-N.json (با GitHub Actions: «Start a round»)
// کار اول فعال (status:active) است و بقیه منتظر (status:waiting)؛ ربات تحویل، نوبت را یکی‌یکی جلو می‌برد.
import { readFileSync } from 'node:fs';

const round = process.argv[2];
const REPO = process.env.GITHUB_REPOSITORY;
if (!/^\d+$/.test(round || '')) { console.error('usage: create-round.mjs <round-number>'); process.exit(1); }
const { tasks } = JSON.parse(readFileSync(`docs/rounds/round-${round}.json`, 'utf8'));

async function gh(path, opts = {}) {
  const r = await fetch(`https://api.github.com${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!r.ok && !(opts.okStatus || []).includes(r.status)) throw new Error(`${opts.method || 'GET'} ${path}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : r.json();
}

const COLORS = { owner: '1D76DB', status: '0E8A16', round: 'FBCA04' };
const ensureLabel = (name) => gh(`/repos/${REPO}/labels`, { method: 'POST', okStatus: [422], body: { name, color: COLORS[name.split(':')[0]] || 'ededed' } });

// جلوگیری از ساخت دوباره
const existing = await gh(`/repos/${REPO}/issues?state=all&labels=round:${round}&per_page=100`).catch(() => []);
if (existing.some((i) => !i.pull_request && new RegExp(`Task-ID:\\s*R${round}-T0`).test(i.body || ''))) {
  console.log(`دور ${round} قبلاً ساخته شده است.`);
  process.exit(0);
}

let prev = null;
for (const [i, t] of tasks.entries()) {
  const labels = [...t.labels, `round:${round}`, i === 0 ? 'status:active' : 'status:waiting'];
  for (const l of labels) await ensureLabel(l);
  const body = `Task-ID: ${t.id}\nOwner-login: ${t.login}\nDepends-on: ${prev ? '#' + prev : 'none'}\n\n${t.body}\n\n### یادداشت تحویل\n<!-- چه چیزی انجام شد، کجاست (لینک PR)، چطور تست شود، نفر بعد چه بداند — حداقل یک جمله -->\n\n- [ ] ✅ انجام شد\n`;
  const issue = await gh(`/repos/${REPO}/issues`, { method: 'POST', body: { title: `${t.id}: ${t.title}`, body, labels, ...(i === 0 && t.assign ? { assignees: [t.login] } : {}) } });
  prev = issue.number;
  console.log(`#${issue.number} ${t.id} → ${t.name} (${i === 0 ? 'active' : 'waiting'})`);
}
