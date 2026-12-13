import { el, clear, setText, formatDateTime, matchesSport, renderEmpty } from '../components/ui.js';
import { matchCard } from '../components/matchCard.js';
import { filterBar } from '../components/filters.js';
import { watchActions } from '../components/actions.js';

const SPORT_LABELS = {
  all: 'همه رشته‌ها',
  mma: 'MMA / UFC',
  boxing: 'بوکس',
  kickboxing: 'کیک‌بوکسینگ و رزمی',
};

async function loadCombatState() {
  try {
    const res = await fetch('./state/combat.json', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function formatEventTime(isoStr, state) {
  if (!isoStr) return 'زمان نامشخص';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return String(isoStr);
  if (typeof formatDateTime === 'function') {
    return formatDateTime(parsed, state);
  }
  return parsed.toLocaleString('fa-IR');
}

function buildStreamWatchItems(streams = []) {
  return (streams || []).map((st) => ({
    label: `📺 ${st.name || 'پخش شبکه'}`,
    url: st.url,
    name: st.name,
  }));
}

function upcomingEventCard(ev, state, onSelectStream) {
  const sportText = SPORT_LABELS[ev.sport] || ev.sport || 'رزمی';
  const streamItems = buildStreamWatchItems(ev.streams);

  return el('article', { className: 'card combat-upcoming-card' }, [
    el('div', { className: 'card-head' }, [
      el('span', { className: 'badge' }, [sportText]),
      el('span', { className: 'muted' }, [formatEventTime(ev.startTime, state)]),
    ]),
    el('h3', { className: 'card-title' }, [ev.title || 'رویداد رزمی']),
    ev.venue ? el('p', { className: 'muted small' }, [`محل برگزاری: ${ev.venue}`]) : null,
    Array.isArray(ev.broadcasts) && ev.broadcasts.length > 0
      ? el('p', { className: 'muted small' }, [`شبکه‌های اعلام‌شده: ${ev.broadcasts.join('، ')}`])
      : null,
    streamItems.length > 0
      ? el(
          'div',
          { className: 'combat-streams' },
          streamItems.map((item) =>
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-primary small',
                onClick: () => onSelectStream?.(item, ev),
              },
              [item.label]
            )
          )
        )
      : el('p', { className: 'muted small' }, [
          'لینک مستقیم مچ‌شده در فهرست sports.m3u هنوز ثبت نشده است.',
        ]),
  ]);
}

export async function renderCombat(container, state, ctx) {
  clear(container);

  const combatData = await loadCombatState();
  const upcomingEvents = Array.isArray(combatData?.upcomingEvents) ? combatData.upcomingEvents : [];
  const combatChannels = Array.isArray(combatData?.combatChannels) ? combatData.combatChannels : [];

  const liveMatches = (state.matches || []).filter(
    (m) => m.isLive && matchesSport(m, 'combat')
  );
  const scheduledMatches = (state.matches || []).filter(
    (m) => !m.isLive && matchesSport(m, 'combat')
  );

  let selectedSport = 'all';

  const headerSection = el('section', { className: 'section' }, [
    el('h2', {}, ['ورزش‌های رزمی']),
    el('p', { className: 'muted' }, [
      combatData?.updatedAt
        ? `مسابقات پیش رو و اتصال شبکه‌ها به فهرست sports.m3u (آخرین بروزرسانی: ${formatEventTime(
            combatData.updatedAt,
            state
          )})`
        : 'مسابقات رزمی زنده، برنامه‌های پیش رو و کانال‌های ورزشی متصل به sports.m3u',
    ]),
    combatData?.stats
      ? el('p', { className: 'muted small' }, [
          `کانال‌های بررسی‌شده در M3U: ${combatData.stats.totalM3uEntries ?? 0} | کانال‌های رزمی همگام‌شده: ${
            combatData.stats.matchedCombatChannels ?? combatChannels.length
          }`,
        ])
      : null,
  ]);

  const upcomingSection = el('section', { className: 'section' });
  const upcomingListEl = el('div', { className: 'cards-grid' });

  const renderUpcomingList = () => {
    clear(upcomingListEl);
    const filtered =
      selectedSport === 'all'
        ? upcomingEvents
        : upcomingEvents.filter((ev) => String(ev.sport || '').toLowerCase() === selectedSport);

    if (filtered.length === 0) {
      upcomingListEl.appendChild(
        renderEmpty('رویداد رزمی پیش رویی در این دسته‌بندی یافت نشد.')
      );
      return;
    }

    for (const ev of filtered) {
      upcomingListEl.appendChild(
        upcomingEventCard(ev, state, (streamItem, eventObj) => {
          ctx?.openStream?.(streamItem.url, {
            title: `${eventObj.title} — ${streamItem.name || 'پخش زنده'}`,
            channelName: streamItem.name,
            sport: eventObj.sport,
          });
        })
      );
    }
  };

  const sportFilterEl = el(
    'div',
    { className: 'filter-row' },
    Object.entries(SPORT_LABELS).map(([key, label]) =>
      el(
        'button',
        {
          type: 'button',
          className: `chip ${selectedSport === key ? 'active' : ''}`,
          onClick: () => {
            selectedSport = key;
            for (const btn of sportFilterEl.querySelectorAll('button.chip')) {
              btn.classList.toggle('active', btn.dataset.sportKey === key);
            }
            renderUpcomingList();
          },
          dataset: { sportKey: key },
        },
        [label]
      )
    )
  );

  renderUpcomingList();
  upcomingSection.appendChild(el('h3', {}, ['مسابقات پیش رو']));
  upcomingSection.appendChild(sportFilterEl);
  upcomingSection.appendChild(upcomingListEl);

  const channelsSection = el('section', { className: 'section' }, [
    el('h3', {}, ['شبکه‌های رزمی و ورزشی (sports.m3u)']),
    combatChannels.length > 0
      ? el(
          'div',
          { className: 'channel-chips' },
          combatChannels.slice(0, 16).map((ch) =>
            el(
              'button',
              {
                type: 'button',
                className: 'chip',
                onClick: () =>
                  ctx?.openStream?.(ch.url, {
                    title: ch.name,
                    channelName: ch.name,
                    sport: 'combat',
                  }),
              },
              [`▶ ${ch.name}`]
            )
          )
        )
      : renderEmpty('هنوز کانال رزمی مستقیمی از sports.m3u مچ نشده است.'),
  ]);

  const matchesSection = el('section', { className: 'section' }, [
    el('h3', {}, ['مسابقات رزمی در برنامه سیستم']),
    liveMatches.length > 0
      ? el(
          'div',
          { className: 'cards-grid' },
          liveMatches.map((m) => matchCard(m, state, { mode: 'live', onPlay: ctx?.openStream }))
        )
      : null,
    scheduledMatches.length > 0
      ? el(
          'div',
          { className: 'cards-grid' },
          scheduledMatches.map((m) =>
            matchCard(m, state, { mode: 'scheduled', onPlay: ctx?.openStream })
          )
        )
      : liveMatches.length === 0
        ? renderEmpty('مسابقه رزمی ثبت‌شده دیگری در فید اصلی وجود ندارد.')
        : null,
  ]);

  if (typeof filterBar === 'function') {
    headerSection.appendChild(filterBar(state, () => renderUpcomingList()));
  }
  if (typeof watchActions === 'function') {
    headerSection.appendChild(watchActions(state, ctx));
  }

  container.appendChild(headerSection);
  container.appendChild(upcomingSection);
  container.appendChild(channelsSection);
  container.appendChild(matchesSection);
  setText(document.title ? document.title : 'SimSport Live', document.title);
}
