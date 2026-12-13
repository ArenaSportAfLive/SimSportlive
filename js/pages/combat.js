// صفحهٔ رزمی: نمایش مسابقات رزمی برنامه‌ریزی‌شده، رویدادهای پیش رو و شبکه‌های متصل به sports.m3u

const SPORT_LABELS = {
  all: 'همه رشته‌ها',
  mma: 'MMA / UFC',
  boxing: 'بوکس',
  kickboxing: 'کیک‌بوکسینگ و رزمی',
};

function createEl(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'className') node.className = v;
    else if (k === 'dataset' && v && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== null && v !== undefined) {
      node.setAttribute(k, String(v));
    }
  }
  for (const ch of Array.isArray(children) ? children : [children]) {
    if (ch === null || ch === undefined) continue;
    node.append(ch instanceof Node ? ch : String(ch));
  }
  return node;
}

function formatDateTimeFa(isoStr) {
  if (!isoStr) return 'زمان نامشخص';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

async function fetchCombatState() {
  try {
    const res = await fetch('./state/combat.json', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function CombatPage() {
  const el = createEl('div', { className: 'combat-page' });
  let selectedSport = 'all';
  let combatData = null;
  let mainState = null;

  const headerBox = createEl('section', { className: 'section' });
  const filterBox = createEl('div', { className: 'filter-row' });
  const upcomingBox = createEl('section', { className: 'section' });
  const channelsBox = createEl('section', { className: 'section' });
  const systemMatchesBox = createEl('section', { className: 'section' });

  el.append(headerBox, upcomingBox, channelsBox, systemMatchesBox);

  function triggerStreamPlay(url, title) {
    if (!url) return;
    window.dispatchEvent(
      new CustomEvent('simsport:play-stream', {
        detail: { url, title },
      })
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function renderHeader() {
    headerBox.replaceChildren(
      createEl('h2', {}, ['ورزش‌های رزمی']),
      createEl('p', { className: 'muted' }, [
        combatData?.updatedAt
          ? `مسابقات پیش رو و شبکه‌های متصل به sports.m3u (آخرین بروزرسانی: ${formatDateTimeFa(combatData.updatedAt)})`
          : 'مسابقات رزمی پیش رو و کانال‌های ورزشی متصل به sports.m3u',
      ]),
      combatData?.stats
        ? createEl('p', { className: 'muted small' }, [
            `کل ورودی‌های M3U: ${combatData.stats.totalM3uEntries ?? 0} | کانال‌های رزمی مچ‌شده: ${
              combatData.stats.matchedCombatChannels ?? 0
            } | رویدادهای پیش رو: ${combatData.stats.upcomingCount ?? 0}`,
          ])
        : null
    );
  }

  function renderUpcoming() {
    const events = Array.isArray(combatData?.upcomingEvents) ? combatData.upcomingEvents : [];
    const filtered =
      selectedSport === 'all'
        ? events
        : events.filter((ev) => String(ev.sport || '').toLowerCase() === selectedSport);

    filterBox.replaceChildren(
      ...Object.entries(SPORT_LABELS).map(([key, label]) =>
        createEl(
          'button',
          {
            type: 'button',
            className: `chip${selectedSport === key ? ' on active' : ''}`,
            dataset: { sport: key },
            onClick: () => {
              selectedSport = key;
              renderUpcoming();
            },
          },
          [label]
        )
      )
    );

    const cards =
      filtered.length > 0
        ? filtered.map((ev) => {
            const streams = Array.isArray(ev.streams) ? ev.streams : [];
            return createEl('article', { className: 'card combat-card' }, [
              createEl('div', { className: 'card-head' }, [
                createEl('span', { className: 'badge' }, [SPORT_LABELS[ev.sport] || ev.sport || 'رزمی']),
                createEl('span', { className: 'muted small' }, [formatDateTimeFa(ev.startTime)]),
              ]),
              createEl('h3', { className: 'card-title' }, [ev.title || 'رویداد رزمی']),
              ev.venue ? createEl('p', { className: 'muted small' }, [`محل برگزاری: ${ev.venue}`]) : null,
              Array.isArray(ev.broadcasts) && ev.broadcasts.length > 0
                ? createEl('p', { className: 'muted small' }, [`شبکه‌ها: ${ev.broadcasts.join('، ')}`])
                : null,
              streams.length > 0
                ? createEl(
                    'div',
                    { className: 'combat-streams' },
                    streams.map((st) =>
                      createEl(
                        'button',
                        {
                          type: 'button',
                          className: 'btn small',
                          onClick: () => triggerStreamPlay(st.url, `${ev.title} — ${st.name}`),
                        },
                        [`📺 ${st.name || 'پخش شبکه'}`]
                      )
                    )
                  )
                : createEl('p', { className: 'muted small' }, [
                    'لینک پخش مستقیم از sports.m3u برای این رویداد ثبت نشده است.',
                  ]),
            ]);
          })
        : [createEl('p', { className: 'muted' }, ['رویداد رزمی پیش رویی در این بخش ثبت نشده است.'])];

    upcomingBox.replaceChildren(
      createEl('h3', {}, ['مسابقات پیش رو']),
      filterBox,
      createEl('div', { className: 'cards-grid' }, cards)
    );
  }

  function renderChannels() {
    const channels = Array.isArray(combatData?.combatChannels) ? combatData.combatChannels : [];
    const items =
      channels.length > 0
        ? channels.slice(0, 16).map((ch) =>
            createEl(
              'button',
              {
                type: 'button',
                className: 'chip',
                onClick: () => triggerStreamPlay(ch.url, ch.name),
              },
              [`▶ ${ch.name}`]
            )
          )
        : [createEl('p', { className: 'muted' }, ['کانال رزمی مستقیمی در sports.m3u مچ نشده است.'])];

    channelsBox.replaceChildren(
      createEl('h3', {}, ['شبکه‌های رزمی و ورزشی (sports.m3u)']),
      createEl('div', { className: 'channel-chips' }, items)
    );
  }

  function renderSystemCombatMatches() {
    const matches = Array.isArray(mainState?.matches) ? mainState.matches : [];
    const combatMatches = matches.filter((m) => {
      const text = `${m?.sport || ''} ${m?.league || ''} ${m?.category || ''}`.toLowerCase();
      return ['combat', 'mma', 'ufc', 'boxing', 'fight', 'wrestling', 'رزمی', 'بوکس'].some((k) =>
        text.includes(k)
      );
    });

    const content =
      combatMatches.length > 0
        ? combatMatches.map((m) =>
            createEl('article', { className: 'card' }, [
              createEl('strong', {}, [m.title || `${m.home || ''} vs ${m.away || ''}`]),
              createEl('div', { className: 'muted small' }, [
                m.league || m.sport || 'مسابقه رزمی',
              ]),
            ])
          )
        : [createEl('p', { className: 'muted' }, ['مسابقه رزمی اضافه‌ای در داده اصلی نیست.'])];

    systemMatchesBox.replaceChildren(
      createEl('h3', {}, ['مسابقات رزمی در فید اصلی']),
      createEl('div', { className: 'cards-grid' }, content)
    );
  }

  async function refreshCombatData() {
    combatData = await fetchCombatState();
    renderHeader();
    renderUpcoming();
    renderChannels();
  }

  renderHeader();
  renderUpcoming();
  renderChannels();
  renderSystemCombatMatches();

  return {
    el,
    onShow() {
      refreshCombatData();
    },
    onHide() {},
    onData(s) {
      mainState = s;
      renderSystemCombatMatches();
      refreshCombatData();
    },
  };
}
