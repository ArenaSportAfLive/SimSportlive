export const COMBAT_M3U_URL =
  'https://iptv-org.github.io/iptv/categories/sports.m3u?output=m3u8';

const COMBAT_KEYWORDS = [
  'ufc',
  'mma',
  'boxing',
  'kickboxing',
  'fight',
  'combat',
  'wrestling',
  'muay thai',
  'bellator',
  'pfl',
  'one championship',
  'fite',
  'triller',
  'dazn',
];

const GENERAL_SPORTS_KEYWORDS = [
  'sport',
  'sports',
  'arena',
  'action',
  'setanta',
  'espn',
  'sky sports',
  'bt sport',
  'tnt sports',
  'bein',
  'supersport',
];

const BROADCAST_ALIASES = {
  ufc: ['ufc', 'ufc fight pass', 'espn+', 'tnt sports', 'bt sport'],
  mma: ['ufc', 'mma', 'bellator', 'pfl', 'one', 'fight', 'combat'],
  boxing: ['boxing', 'dazn', 'sky sports', 'espn', 'fight', 'triller'],
  kickboxing: ['kickboxing', 'glory', 'one', 'fight', 'combat', 'muay thai'],
};

function cleanText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(
      /\b(hd|fhd|uhd|4k|1080p|720p|hevc|raw|geo-blocked|us|uk|ca|au|es|fr|de|ar)\b/gi,
      ' '
    )
    .replace(/[^a-z0-9\u0600-\u06ff\s+.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseExtInfAttributes(extInfLine) {
  const attrs = {};
  const attrRegex = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
  let match;
  while ((match = attrRegex.exec(extInfLine)) !== null) {
    attrs[match[1].toLowerCase()] = match[2].trim();
  }
  const commaIdx = extInfLine.lastIndexOf(',');
  const title = commaIdx >= 0 ? extInfLine.slice(commaIdx + 1).trim() : '';
  return { attrs, title };
}

export function parseSportsM3u(m3uContent) {
  const lines = String(m3uContent || '').split(/\r?\n/);
  const channels = [];
  let pendingMeta = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      pendingMeta = parseExtInfAttributes(line);
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    if (/^https?:\/\//i.test(line)) {
      const name = pendingMeta?.title || line;
      const tvgId = pendingMeta?.attrs['tvg-id'] || '';
      const groupTitle = pendingMeta?.attrs['group-title'] || '';
      const logo = pendingMeta?.attrs['tvg-logo'] || '';
      channels.push({
        name,
        tvgId,
        groupTitle,
        logo,
        url: line,
        normalizedName: cleanText(name),
        normalizedId: cleanText(tvgId),
        normalizedGroup: cleanText(groupTitle),
      });
      pendingMeta = null;
    }
  }

  return channels;
}

export function scoreChannelForCombat(channel, broadcasts = [], sport = '') {
  const haystack =
    `${channel.normalizedName} ${channel.normalizedId} ${channel.normalizedGroup}`.trim();
  if (!haystack) return 0;

  let score = 0;

  for (const kw of COMBAT_KEYWORDS) {
    if (haystack.includes(cleanText(kw))) {
      score += 45;
    }
  }

  for (const rawBroadcast of broadcasts || []) {
    const normB = cleanText(rawBroadcast);
    if (!normB) continue;
    if (channel.normalizedName.includes(normB) || channel.normalizedId.includes(normB)) {
      score += 65;
    } else if (haystack.includes(normB)) {
      score += 40;
    }
  }

  const normSport = cleanText(sport);
  if (normSport && BROADCAST_ALIASES[normSport]) {
    for (const alias of BROADCAST_ALIASES[normSport]) {
      if (haystack.includes(cleanText(alias))) {
        score += 20;
      }
    }
  }

  for (const genKw of GENERAL_SPORTS_KEYWORDS) {
    if (haystack.includes(cleanText(genKw))) {
      score += 10;
    }
  }

  return score;
}

export function matchCombatStreams(channels, { broadcasts = [], sport = '', limit = 5 } = {}) {
  const ranked = (channels || [])
    .map((ch) => ({
      name: ch.name,
      tvgId: ch.tvgId,
      groupTitle: ch.groupTitle,
      logo: ch.logo,
      url: ch.url,
      matchScore: scoreChannelForCombat(ch, broadcasts, sport),
    }))
    .filter((item) => item.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name));

  const seenUrls = new Set();
  const unique = [];
  for (const item of ranked) {
    if (seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    unique.push(item);
    if (unique.length >= limit) break;
  }
  return unique;
}

function buildFallbackUpcomingEvents(nowIso) {
  const baseDate = new Date(nowIso || Date.now());
  const addDays = (days) => new Date(baseDate.getTime() + days * 86400000).toISOString();

  return [
    {
      id: 'combat-fallback-mma-1',
      sport: 'mma',
      title: 'رویداد ویژه MMA (برنامه پیش رو)',
      bouts: ['مبارز ۱ vs مبارز ۲'],
      startTime: addDays(2),
      venue: 'اعلام رسمی',
      broadcasts: ['UFC', 'MMA', 'ESPN', 'TNT Sports'],
      source: 'fallback',
    },
    {
      id: 'combat-fallback-boxing-1',
      sport: 'boxing',
      title: 'شب بوکس حرفه‌ای (مسابقات پیش رو)',
      bouts: ['بوکسور الف vs بوکسور ب'],
      startTime: addDays(4),
      venue: 'اعلام رسمی',
      broadcasts: ['Boxing', 'DAZN', 'Sky Sports'],
      source: 'fallback',
    },
    {
      id: 'combat-fallback-kickboxing-1',
      sport: 'kickboxing',
      title: 'مسابقات کیک‌بوکسینگ و هنرهای رزمی ترکیبی',
      bouts: ['قهرمان ۱ vs قهرمان ۲'],
      startTime: addDays(6),
      venue: 'اعلام رسمی',
      broadcasts: ['Fight', 'Combat', 'Kickboxing', 'Sports'],
      source: 'fallback',
    },
  ];
}

async function fetchJsonSafe(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SimSportlive-Combat-Updater/1.0',
        Accept: 'application/json,text/plain,*/*',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextSafe(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SimSportlive-Combat-Updater/1.0',
        Accept: 'text/plain,application/x-mpegurl,application/vnd.apple.mpegurl,*/*',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchFreeCombatEvents(nowIso = new Date().toISOString()) {
  const events = [];

  const freeEndpoints = [
    {
      sport: 'mma',
      url: 'https://www.thesportsdb.com/api/v1/json/3/eventsnextleague.php?id=4443',
      source: 'thesportsdb-ufc',
    },
    {
      sport: 'boxing',
      url: 'https://www.thesportsdb.com/api/v1/json/3/eventsnextleague.php?id=4444',
      source: 'thesportsdb-boxing',
    },
  ];

  for (const item of freeEndpoints) {
    try {
      const data = await fetchJsonSafe(item.url);
      const list = Array.isArray(data?.events) ? data.events : [];
      for (const ev of list.slice(0, 12)) {
        const startTime =
          ev.strTimestamp ||
          (ev.dateEvent ? `${ev.dateEvent}T${ev.strTime || '20:00:00'}Z` : nowIso);
        events.push({
          id: `combat-${item.source}-${ev.idEvent || ev.strEvent}`,
          sport: item.sport,
          title: ev.strEvent || 'رویداد رزمی',
          bouts: ev.strEvent ? [ev.strEvent] : [],
          startTime,
          venue: ev.strVenue || ev.strCountry || 'نامشخص',
          broadcasts: ev.strTVStation
            ? String(ev.strTVStation)
                .split(/[,/|]/)
                .map((s) => s.trim())
                .filter(Boolean)
            : [item.sport === 'boxing' ? 'Boxing' : 'UFC', 'MMA', 'Sports'],
          source: item.source,
        });
      }
    } catch (err) {
      console.warn(`[combat] Failed fetching ${item.source}:`, err?.message || err);
    }
  }

  if (events.length === 0) {
    return buildFallbackUpcomingEvents(nowIso);
  }

  return events.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
}

export async function buildCombatState({
  m3uUrl = COMBAT_M3U_URL,
  nowIso = new Date().toISOString(),
  previousState = null,
} = {}) {
  let channels = [];
  try {
    const m3uText = await fetchTextSafe(m3uUrl);
    channels = parseSportsM3u(m3uText);
  } catch (err) {
    console.warn('[combat] Failed fetching sports.m3u:', err?.message || err);
    if (Array.isArray(previousState?.combatChannels) && previousState.combatChannels.length > 0) {
      channels = previousState.combatChannels;
    }
  }

  const combatChannels = matchCombatStreams(channels, {
    broadcasts: ['UFC', 'MMA', 'Boxing', 'Kickboxing', 'Fight', 'Combat'],
    sport: 'mma',
    limit: 30,
  });

  const rawEvents = await fetchFreeCombatEvents(nowIso);
  const upcomingEvents = rawEvents.map((ev) => ({
    ...ev,
    streams: matchCombatStreams(channels, {
      broadcasts: ev.broadcasts,
      sport: ev.sport,
      limit: 4,
    }),
  }));

  return {
    updatedAt: nowIso,
    m3uSource: m3uUrl,
    stats: {
      totalM3uEntries: channels.length,
      matchedCombatChannels: combatChannels.length,
      upcomingCount: upcomingEvents.length,
    },
    upcomingEvents,
    combatChannels,
  };
}
