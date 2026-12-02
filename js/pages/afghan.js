// صفحهٔ «ورزش افغانستان»: بازی‌ها، تیم‌ها، بازیکنان، تیم‌های ملی، برترین‌ها — با امتیازدهی، تیم/بازیکن محبوب و رأی بهترین بازیکن.
// داده‌ها از دیتابیس ربات (endpointها) می‌آیند؛ ادمین از طریق /admin در ربات آن‌ها را ثبت می‌کند.
import { AFG_CHANNELS } from '../../config/channels.js';
import { SPORT_FA, inLiveWindow } from '../../shared/format.js';
import { timesFor } from '../../shared/time.js';
import { liveActions, channelsFor } from '../components/actions.js';
import { avatar, avgLabel, closeSheet, failure, infoRows, loading, openSheet, socialLinks, stars } from '../components/ui.js';
import { createPlayer } from '../components/player.js';
import { call, errText } from '../lib/api.js';
import { h, toast } from '../lib/dom.js';
import { tap } from '../lib/tg.js';
import { openInVlc } from '../lib/vlc.js';

const SECTIONS = [['matches', 'بازی‌ها'], ['teams', 'تیم‌ها'], ['players', 'بازیکنان'], ['national', 'ملی'], ['top', 'برترین‌ها']];
const SPORTS = [['all', 'همه'], ['football', 'فوتبال'], ['futsal', 'فوتسال'], ['volleyball', 'والیبال']];

export function AfghanPage() {
  let D = null;                 // پاسخ afgHome
  let section = 'matches', sport = 'all', q = '';
  const teamOf = (id) => (D && D.teams.find((t) => t.id === id)) || { nameFa: '؟', logoId: null };

  const seg = h('div', { class: 'seg' }, SECTIONS.map(([k, t]) => h('button', { class: 'seg-b' + (k === section ? ' on' : ''), 'data-k': k, onclick: () => { section = k; tap(); draw(); } }, t)));
  const favBox = h('div', { class: 'fav-box' });
  const chipsEl = h('div', { class: 'filters' });
  const body = h('div', { class: 'afg-body' });
  const player = createPlayer();
  const watch = (ch) => { closeSheet(); player.play(ch); player.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const el = h('div', { class: 'stack' }, h('div', {}, h('h2', {}, 'ورزش افغانستان'), h('span', { class: 'sub' }, 'فوتبال • فوتسال • والیبال')), player.el, favBox, seg, chipsEl, body);

  // ───────── بارگذاری ─────────
  async function load() {
    try { D = await call('afgHome'); draw(); } catch (e) { body.replaceChildren(failure(e)); }
  }

  function drawFav() {
    if (!D) return favBox.replaceChildren();
    const t = D.favorite.team ? teamOf(D.favorite.team) : null;
    favBox.replaceChildren(
      h('button', { class: 'fav-chip', onclick: () => (t ? openTeam(t.id) : toast('تیم محبوب خود را از صفحهٔ هر تیم انتخاب کنید ❤️')) },
        t ? avatar(t.logoId, { size: 'sm' }) : h('span', { class: 'av av-sm' }, '❤️'), h('span', {}, t ? t.nameFa : 'تیم محبوب من')),
      h('button', { class: 'fav-chip', id: 'favp', onclick: () => (D.favorite.player ? openPlayer(D.favorite.player) : toast('بازیکن محبوب خود را از صفحهٔ بازیکن انتخاب کنید ❤️')) },
        h('span', { class: 'av av-sm' }, '👤'), h('span', {}, D.favorite.player ? 'بازیکن محبوب من' : 'بازیکن محبوب')));
  }

  function draw() {
    seg.querySelectorAll('.seg-b').forEach((b) => b.classList.toggle('on', b.dataset.k === section));
    drawFav();
    chipsEl.replaceChildren();
    if (!D) return body.replaceChildren(loading());
    if (['matches', 'teams', 'national'].includes(section)) {
      chipsEl.replaceChildren(...SPORTS.map(([k, t]) => h('button', { class: 'chip' + (k === sport ? ' on' : ''), onclick: () => { sport = k; tap(); draw(); } }, t)));
    }
    ({ matches: drawMatches, teams: () => drawTeams('club'), national: () => drawTeams('national'), players: drawPlayers, top: drawTop }[section])();
  }

  // ───────── بازی‌ها ─────────
  const phaseOf = (m) => {
    const start = m.startTs * 1000;
    if (m.status === 'finished' || m.status === 'postponed') return m.status;
    return m.status === 'live' || inLiveWindow(start) ? 'live' : 'upcoming';
  };

  function matchCard(m) {
    const ph = phaseOf(m), a = teamOf(m.homeId), b = teamOf(m.awayId), t = timesFor(m.startTs * 1000);
    const mid = ph === 'finished' || (ph === 'live' && m.homeScore !== null)
      ? h('div', { class: 'mid' }, `${m.homeScore ?? 0} - ${m.awayScore ?? 0}`)
      : h('div', { class: 'mid time' }, h('div', { class: 't1' }, ph === 'postponed' ? '—' : t[0].time), t.slice(1).map((x) => h('small', {}, `${x.label} ${x.time}`)));
    const badge = ph === 'live' ? h('span', { class: 'badge live' }, '● در حال پخش') : ph === 'finished' ? h('span', { class: 'badge finished' }, 'پایان') : ph === 'postponed' ? h('span', { class: 'badge postponed' }, 'به تعویق افتاد') : null;
    const lg = D.leagues.find((l) => l.id === m.leagueId);
    const chans = channelsFor([...(m.channel ? [m.channel] : []), ...AFG_CHANNELS]);
    return h('article', { class: `match ${ph}`, onclick: (e) => { if (!e.target.closest('.live-actions')) openMatch(m.id); } },
      h('div', { class: 'match-top' }, h('span', { class: 'chip-lg' }, [SPORT_FA[m.sport], lg && lg.nameFa].filter(Boolean).join(' • ')), badge),
      h('div', { class: 'match-row' },
        h('div', { class: 'team' }, avatar(a.logoId, { size: 'sm' }), h('span', { class: 'tn' }, a.nameFa)), mid,
        h('div', { class: 'team' }, avatar(b.logoId, { size: 'sm' }), h('span', { class: 'tn' }, b.nameFa))),
      ph === 'finished' && h('div', { class: 'match-foot' }, `🏁 بازی پایان یافت • ${m.ratingCount ? `امتیاز ${Math.round(m.avgRating * 10) / 10} ★` : 'امتیاز و رأی بدهید'}`),
      ph === 'live' && liveActions({ chans, onPlay: watch, onVlc: openInVlc }));
  }

  function drawMatches() {
    const ms = D.matches.filter((m) => sport === 'all' || m.sport === sport);
    const live = ms.filter((m) => phaseOf(m) === 'live');
    const next = ms.filter((m) => phaseOf(m) === 'upcoming');
    const done = ms.filter((m) => ['finished', 'postponed'].includes(phaseOf(m))).reverse();
    const sec = (title, list) => (list.length ? [h('div', { class: 'league-head' }, title), ...list.map(matchCard)] : []);
    const nodes = [...sec('در حال پخش', live), ...sec('بازی‌های پیش‌رو', next), ...sec('نتایج اخیر', done)];
    body.replaceChildren(...(nodes.length ? nodes : [h('div', { class: 'notice' }, 'هنوز بازی‌ای ثبت نشده است.')]));
  }

  // ───────── تیم‌ها ─────────
  function teamCard(t) {
    const lg = D.leagues.find((l) => l.id === t.leagueId);
    return h('button', { class: 'tcard', onclick: () => openTeam(t.id) }, avatar(t.logoId, { size: 'lg' }), h('b', {}, t.nameFa), h('small', {}, [SPORT_FA[t.sport], t.city || (lg && lg.nameFa)].filter(Boolean).join(' • ')));
  }
  function drawTeams(kind) {
    const list = D.teams.filter((t) => t.kind === kind && (sport === 'all' || t.sport === sport));
    body.replaceChildren(list.length ? h('div', { class: 'tgrid' }, list.map(teamCard)) : h('div', { class: 'notice' }, kind === 'national' ? 'تیم ملی ثبت نشده است.' : 'تیمی ثبت نشده است.'));
  }

  // ───────── بازیکنان ─────────
  let pList = [], pTotal = 0;
  async function searchPlayers(reset = true) {
    try {
      const r = await call('afgPlayers', { q, offset: reset ? 0 : pList.length, limit: 30 });
      pList = reset ? r.players : [...pList, ...r.players]; pTotal = r.total; drawPlayerList();
    } catch (e) { toast(errText(e)); }
  }
  const pListEl = h('div', { class: 'plist' });
  function drawPlayerList() {
    pListEl.replaceChildren(...(pList.length ? pList.map((p) => h('button', { class: 'prow', onclick: () => openPlayer(p.id) },
      avatar(p.photoId, { size: 'md', kind: 'player', round: true }),
      h('span', { class: 'pn' }, h('b', {}, p.name), h('small', {}, [teamOf(p.teamId).nameFa, p.role, p.number ? `#${p.number}` : ''].filter(Boolean).join(' • '))),
      p.avgRating ? h('span', { class: 'pr' }, `★ ${Math.round(p.avgRating * 10) / 10}`) : null)) : [h('div', { class: 'notice' }, 'بازیکنی پیدا نشد.')]),
    pList.length < pTotal ? h('button', { class: 'btn-ghost more', onclick: () => searchPlayers(false) }, 'بیشتر') : null);
  }
  let timer;
  function drawPlayers() {
    const input = h('input', { class: 'search', type: 'search', placeholder: 'جست‌وجوی بازیکن…', value: q, oninput: (e) => { q = e.target.value; clearTimeout(timer); timer = setTimeout(() => searchPlayers(), 350); } });
    body.replaceChildren(input, pListEl);
    searchPlayers();
  }

  // ───────── برترین‌ها ─────────
  async function drawTop() {
    body.replaceChildren(loading());
    try {
      const T = await call('afgTop');
      const list = (title, items, mk) => (items.length ? [h('div', { class: 'league-head' }, title), h('div', { class: 'rank' }, items.map((x, i) => h('button', { class: 'rrow', onclick: () => mk.open(x.id) }, h('span', { class: 'rk' }, i + 1), avatar(x.logoId || x.photoId, { size: 'sm', kind: mk.kind, round: mk.kind === 'player' }), h('b', {}, x.nameFa || x.name), h('span', { class: 'rv' }, mk.val(x)))))] : []);
      const nodes = [
        ...list('بالاترین امتیاز — تیم‌ها', T.topTeams, { kind: 'team', open: openTeam, val: (x) => `★ ${Math.round(x.avg * 10) / 10} (${x.n})` }),
        ...list('بالاترین امتیاز — بازیکنان', T.topPlayers, { kind: 'player', open: openPlayer, val: (x) => `★ ${Math.round(x.avg * 10) / 10} (${x.n})` }),
        ...list('محبوب‌ترین تیم‌ها ❤️', T.favTeams, { kind: 'team', open: openTeam, val: (x) => `${x.n} نفر` }),
        ...list('محبوب‌ترین بازیکنان ❤️', T.favPlayers, { kind: 'player', open: openPlayer, val: (x) => `${x.n} نفر` }),
        ...list('بهترین بازیکن بازی‌ها 🏅', T.motmTop, { kind: 'player', open: openPlayer, val: (x) => `${x.n} رأی` }),
      ];
      body.replaceChildren(...(nodes.length ? nodes : [h('div', { class: 'notice' }, 'هنوز رأیی ثبت نشده است. اولین نفر باشید!')]));
    } catch (e) { body.replaceChildren(failure(e)); }
  }

  // ───────── پنجره‌های جزئیات ─────────
  function rateBox(kind, id, rating) {
    const label = h('small', { class: 'sub' }, avgLabel(rating));
    const st = stars(rating.mine || rating.avg, { big: true, onRate: async (s) => {
      try { const r = await call('afgRate', { kind, id, score: s }); st.redraw(r.mine); label.textContent = `${avgLabel(r)} — امتیاز شما: ${r.mine}`; toast('امتیاز شما ثبت شد ⭐'); load(); } catch (e) { toast(errText(e)); }
    } });
    return h('div', { class: 'rate' }, h('div', {}, st), label);
  }
  function favButton(kind, id, on, count) {
    const b = h('button', { class: 'btn-fav' + (on ? ' on' : ''), onclick: async () => {
      try { const r = await call('afgFav', { kind, id, on: !b.classList.contains('on') }); const now = r.favorite[kind] === id; b.classList.toggle('on', now); b.textContent = now ? '❤️ محبوب من' : '🤍 محبوب من شود'; D.favorite = r.favorite; drawFav(); toast(now ? 'به محبوب‌ها اضافه شد ❤️' : 'از محبوب‌ها برداشته شد'); } catch (e) { toast(errText(e)); }
    } }, on ? '❤️ محبوب من' : '🤍 محبوب من شود');
    return h('div', { class: 'favrow' }, b, count ? h('small', { class: 'sub' }, `${count} نفر محبوبش کرده‌اند`) : null);
  }

  async function openTeam(id) {
    const holder = h('div', {}, loading());
    openSheet('تیم', holder);
    try {
      const r = await call('afgTeam', { id });
      const t = r.team, lg = D && D.leagues.find((l) => l.id === t.leagueId);
      const players = r.people.filter((p) => p.type === 'player'), staff = r.people.filter((p) => p.type === 'staff');
      holder.replaceChildren(
        h('div', { class: 'hd' }, avatar(t.logoId, { size: 'xl', full: true }), h('div', {}, h('h3', {}, t.nameFa), h('small', { class: 'sub' }, t.nameEn || ''))),
        rateBox('team', id, r.rating), favButton('team', id, r.isFavorite, r.favoriteCount),
        infoRows([['نوع', t.kind === 'national' ? 'تیم ملی' : 'باشگاهی'], ['ورزش', SPORT_FA[t.sport]], ['لیگ', lg && lg.nameFa], ['شهر', t.city], ['سال تأسیس', t.founded], ['ورزشگاه', t.stadium], ['سرمربی', t.coach]]),
        t.bio ? h('p', { class: 'bio' }, t.bio) : null, socialLinks(t.social),
        staff.length ? h('div', {}, h('div', { class: 'league-head' }, 'اشخاص مهم'), ...staff.map((p) => personRow(p))) : null,
        players.length ? h('div', {}, h('div', { class: 'league-head' }, `بازیکنان (${players.length})`), ...players.map((p) => personRow(p))) : null,
        r.matches.length ? h('div', {}, h('div', { class: 'league-head' }, 'بازی‌های اخیر'), ...r.matches.slice(0, 5).map((m) => matchCard(m))) : null);
    } catch (e) { holder.replaceChildren(failure(e)); }
  }
  const personRow = (p) => h('button', { class: 'prow', onclick: () => openPlayer(p.id) }, avatar(p.photoId, { size: 'md', kind: 'player', round: true }),
    h('span', { class: 'pn' }, h('b', {}, p.name), h('small', {}, [p.role, p.number ? `#${p.number}` : ''].filter(Boolean).join(' • '))), p.avgRating ? h('span', { class: 'pr' }, `★ ${Math.round(p.avgRating * 10) / 10}`) : null);

  async function openPlayer(id) {
    const holder = h('div', {}, loading());
    openSheet('بازیکن', holder);
    try {
      const r = await call('afgPlayer', { id });
      const p = r.person;
      holder.replaceChildren(
        h('div', { class: 'hd' }, avatar(p.photoId, { size: 'xl', kind: 'player', full: true, round: true }), h('div', {}, h('h3', {}, p.name), h('small', { class: 'sub' }, [p.role, p.number ? `#${p.number}` : ''].filter(Boolean).join(' • ')))),
        p.type === 'player' ? rateBox('player', id, r.rating) : null,
        p.type === 'player' ? favButton('player', id, r.isFavorite, r.favoriteCount) : null,
        infoRows([['تیم', r.team && h('a', { class: 'lnk', href: '#', onclick: (e) => { e.preventDefault(); openTeam(r.team.id); } }, r.team.nameFa)], ['تاریخ تولد', p.birth], ['ملیت', p.nationality], ['قد', p.height], ['بهترین بازیکن بازی', r.motmCount ? `${r.motmCount} بار` : null]]),
        p.bio ? h('p', { class: 'bio' }, p.bio) : null, socialLinks(p.social));
    } catch (e) { holder.replaceChildren(failure(e)); }
  }

  async function openMatch(id) {
    const holder = h('div', {}, loading());
    openSheet('بازی', holder);
    try {
      const r = await call('afgMatch', { id });
      const m = r.match, ph = phaseOf(m);
      const card = matchCard(m); card.onclick = null;
      let myVote = r.myVote;
      const list = h('div', { class: 'vote-list' });
      const drawVotes = () => list.replaceChildren(...r.players.map((p) => h('button', { class: 'prow vote' + (myVote === p.id ? ' on' : ''), onclick: async () => {
        try { const v = await call('afgMotm', { matchId: id, playerId: p.id }); myVote = v.myVote; r.players.forEach((x) => { const t = v.tally.find((z) => z.playerId === x.id); x.votes = t ? t.votes : 0; }); drawVotes(); toast('رأی شما ثبت شد 🏅'); } catch (e) { toast(errText(e)); }
      } }, avatar(p.photoId, { size: 'sm', kind: 'player', round: true }), h('span', { class: 'pn' }, h('b', {}, p.name), h('small', {}, `${teamOf(p.teamId).nameFa}${p.number ? ` • #${p.number}` : ''}`)), h('span', { class: 'pr' }, `${p.votes || 0} رأی`))));
      drawVotes();
      holder.replaceChildren(card,
        ph === 'finished' || ph === 'live' ? h('div', {}, h('div', { class: 'league-head' }, 'به این بازی امتیاز بدهید'), rateBox('match', id, r.rating)) : null,
        m.venue ? infoRows([['ورزشگاه', m.venue]]) : null,
        r.players.length && ph !== 'upcoming' ? h('div', {}, h('div', { class: 'league-head' }, 'بهترین بازیکن بازی کیست؟'), list) : h('div', { class: 'notice' }, ph === 'upcoming' ? 'رأی‌گیری بعد از شروع بازی باز می‌شود.' : 'بازیکنی برای این بازی ثبت نشده است.'));
    } catch (e) { holder.replaceChildren(failure(e)); }
  }

  setInterval(() => { if (el.offsetParent !== null && D && section === 'matches') draw(); }, 30000);
  return { el, onData() {}, onShow() { closeSheet(); load(); }, onHide() { closeSheet(); player.stop(); } };
}
