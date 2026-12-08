// قانون زنجیرهٔ تحویل (Handoff): دو حالت
//   gate — روی هر Pull Request: فقط صاحب کار اجازه دارد و کار قبلی باید «تیک انجام شد» خورده باشد
//   tick — وقتی کسی در issue تیک «✅ انجام شد» را زد: بسته می‌شود و نوبت به نفر بعد می‌رسد
import { readFileSync } from 'node:fs';

const MODE = process.argv[2];
const REPO = process.env.GITHUB_REPOSITORY;
const EVENT = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const OWNER_ACCOUNT = (process.env.OWNER_ACCOUNT || 'projectsme719').toLowerCase(); // Atlas؛ دستیار هوش مصنوعی هم از این حساب کار می‌کند

const TICK = /- \[x\] ✅/i;
const field = (body, name) => ((body || '').match(new RegExp(`${name}:\\s*@?([\\w#-]+)`, 'i')) || [])[1];
const depOf = (body) => { const d = field(body, 'Depends-on'); return d && d.startsWith('#') ? Number(d.slice(1)) : null; };
const handoffNote = (body) => {
  const m = (body || '').match(/###\s*یادداشت تحویل[^\n]*\n([\s\S]*?)(?=\n###|\n- \[|$)/);
  const t = m ? m[1].replace(/<!--[\s\S]*?-->/g, '').trim() : '';
  return t.length >= 15 && !/^_no response_$/i.test(t) ? t : '';
};

async function gh(path, opts = {}) {
  const r = await fetch(`https://api.github.com${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!r.ok) throw new Error(`${opts.method || 'GET'} ${path}: HTTP ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const comment = (n, body) => gh(`/repos/${REPO}/issues/${n}/comments`, { method: 'POST', body: { body } });
const fail = (msg) => { console.error('❌ ' + msg); process.exitCode = 1; };

// ───────── gate ─────────
async function gate() {
  const pr = EVENT.pull_request;
  // PRهای زیرساختی (قوانین، CI، مستندات) بدون کار: فقط از حساب Atlas/Claude با «Task: none»
  if (/Task:\s*none/i.test(pr.body || '') && pr.user.login.toLowerCase() === OWNER_ACCOUNT) return console.log('✅ PR بدون کار (زیرساخت) از طرف Atlas/Claude');
  const branch = (pr.head && pr.head.ref) || '';
  // شمارهٔ کار: از توضیح PR («Task: #12») یا از نام شاخه (مثلاً claude/t12-... یا nima/t12-...) — لازم نیست توضیح PR دستی ویرایش شود
  const task = ((pr.body || '').match(/Task:\s*#(\d+)/i) || [])[1] || (branch.match(/^[\w.-]+\/t(\d+)-/i) || [])[1];
  // PRهای زیرساختی با شاخهٔ chore/... از حساب Atlas/Claude نیازی به کار ندارند
  if (!task && /^chore\//.test(branch) && pr.user.login.toLowerCase() === OWNER_ACCOUNT) return console.log('✅ PR زیرساختی (chore/…) از طرف Atlas/Claude');
  if (!task) return fail('شمارهٔ کار پیدا نشد. یا در توضیح PR بنویسید «Task: #12» یا شاخه را به شکل  اسم/t12-توضیح  نام‌گذاری کنید (مثلاً nima/t12-flag-header).');
  const issue = await gh(`/repos/${REPO}/issues/${task}`);
  const labels = issue.labels.map((l) => l.name);
  const author = pr.user.login.toLowerCase();
  const assignees = issue.assignees.map((a) => a.login.toLowerCase());
  const owner = (field(issue.body, 'Owner-login') || '').toLowerCase();

  const isOwner = assignees.includes(author) || owner === author;
  const aiTask = labels.includes('owner:claude') && author === OWNER_ACCOUNT;      // کار دستیار هوش مصنوعی از حساب Atlas
  if (!isOwner && !aiTask && !labels.includes('override')) {
    return fail(`کار #${task} مال «${owner || assignees.join(', ') || '؟'}» است و PR از طرف «${author}» آمده. هر نفر فقط کار خودش را انجام می‌دهد.`);
  }
  const dep = depOf(issue.body);
  if (dep && !labels.includes('override')) {
    const d = await gh(`/repos/${REPO}/issues/${dep}`);
    if (!TICK.test(d.body || '')) return fail(`کار قبلی (#${dep}: ${d.title}) هنوز تیک «✅ انجام شد» نخورده. تا آن تمام نشود، کار #${task} شروع نمی‌شود.`);
  }
  console.log(`✅ مجاز: ${author} روی کار #${task}` + (dep ? ` — کار قبلی #${dep} تیک خورده` : ' — بدون وابستگی'));
}

// ───────── tick ─────────
async function tick() {
  const issue = EVENT.issue;
  if (issue.state !== 'open' || !/Task-ID:/i.test(issue.body || '') || !TICK.test(issue.body || '')) return;
  const n = issue.number;
  // کار قبلی باید تیک خورده باشد؛ وگرنه تیک این کار پذیرفته نمی‌شود (جلوگیری از جلو افتادن از نوبت)
  const dep = depOf(issue.body);
  if (dep) {
    const d = await gh(`/repos/${REPO}/issues/${dep}`);
    if (!TICK.test(d.body || '')) {
      await gh(`/repos/${REPO}/issues/${n}`, { method: 'PATCH', body: { body: issue.body.replace(/- \[x\] ✅/i, '- [ ] ✅') } });
      await comment(n, `⛔ تیک برداشته شد: کار قبلی (#${dep}: ${d.title}) هنوز تیک «✅ انجام شد» نخورده. تا آن تمام نشود، این کار تحویل داده نمی‌شود.`);
      return console.log('dependency not done — unticked');
    }
  }
  let note = handoffNote(issue.body);
  if (!note) {   // یادداشت تحویل را می‌شود به‌صورت کامنت هم نوشت (برای گوشی راحت‌تر است): کامنتی که با «یادداشت تحویل» شروع شود
    const comments = await gh(`/repos/${REPO}/issues/${n}/comments?per_page=100`);
    const c = comments.reverse().find((x) => /^\s*(###\s*)?یادداشت تحویل/.test(x.body || ''));
    if (c) { const t = c.body.replace(/^\s*(###\s*)?یادداشت تحویل[^\n]*\n?/, '').trim(); if (t.length >= 15) note = t; }
  }
  if (!note) {
    await gh(`/repos/${REPO}/issues/${n}`, { method: 'PATCH', body: { body: issue.body.replace(/- \[x\] ✅/i, '- [ ] ✅') } });
    await comment(n, '⚠️ تیک برداشته شد: اول بخش «### یادداشت تحویل» را پر کنید (چه چیزی انجام شد، کجاست، چطور تست شود، نفر بعد چه بداند)، بعد دوباره تیک بزنید.');
    return console.log('handoff note missing — unticked');
  }
  await gh(`/repos/${REPO}/issues/${n}/labels`, { method: 'POST', body: { labels: ['status:done'] } });
  await gh(`/repos/${REPO}/issues/${n}/labels/status:active`, { method: 'DELETE' }).catch(() => {});
  await gh(`/repos/${REPO}/issues/${n}`, { method: 'PATCH', body: { state: 'closed', state_reason: 'completed' } });
  await comment(n, '✅ کار تحویل داده شد و بسته شد.');

  const waiting = await gh(`/repos/${REPO}/issues?state=open&labels=status:waiting&per_page=100`);
  for (const w of waiting.filter((x) => !x.pull_request && depOf(x.body) === n)) {
    const login = field(w.body, 'Owner-login');
    if (!login) continue;
    await gh(`/repos/${REPO}/issues/${w.number}/assignees`, { method: 'POST', body: { assignees: [login] } }).catch((e) => console.warn(e.message));
    await gh(`/repos/${REPO}/issues/${w.number}/labels`, { method: 'POST', body: { labels: ['status:active'] } });
    await gh(`/repos/${REPO}/issues/${w.number}/labels/status:waiting`, { method: 'DELETE' }).catch(() => {});
    await comment(w.number, `🏃 @${login} نوبت شماست. کار قبلی (#${n}) تیک خورده و تحویل شد. یادداشت تحویلش را در #${n} بخوانید و بعد شروع کنید.`);
    console.log(`baton → ${login} (#${w.number})`);
  }
}

if (MODE === 'gate') await gate();
else if (MODE === 'tick') await tick();
else fail('mode must be gate | tick');
