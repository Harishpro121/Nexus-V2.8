/**
 * Freebuff Sites worker for the Laocoön / NEXUS page.
 *
 * Serves the built page from the ASSETS binding and the four read-only APIs the
 * in-page console calls:
 *   GET  /api/finance/market?class=stocks|crypto|etf|commodities
 *   GET  /api/finance/series?symbol=AAPL&days=7|30|90
 *   GET  /api/finance/portfolio?class=...
 *   GET  /api/whoami
 *   GET  /api/arbor/timetable
 *   POST /api/ai/chat
 *
 * Market data is upstream provider data (Yahoo Finance chart endpoint, CoinGecko
 * for crypto), fetched server-side and cached at the edge. Nothing is generated,
 * estimated or simulated: when a provider fails the response says so.
 *
 * There is no owner session or model key on this host, so /api/whoami reports an
 * anonymous, development-mode viewer and /api/ai/chat reports that no model is
 * configured instead of inventing an answer.
 */

const UA = 'Mozilla/5.0 (compatible; NexusPage/1.0; +https://freebuff.site)';

const CLASSES = {
  stocks: [
    { symbol: 'AAPL', name: 'Apple Inc.' },
    { symbol: 'MSFT', name: 'Microsoft Corp.' },
    { symbol: 'NVDA', name: 'NVIDIA Corp.' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.' },
    { symbol: 'TSLA', name: 'Tesla Inc.' },
  ],
  etf: [
    { symbol: 'SPY', name: 'SPDR S&P 500 ETF' },
    { symbol: 'QQQ', name: 'Invesco QQQ Trust' },
    { symbol: 'VOO', name: 'Vanguard S&P 500 ETF' },
    { symbol: 'IWM', name: 'iShares Russell 2000' },
    { symbol: 'GLD', name: 'SPDR Gold Shares' },
  ],
  commodities: [
    { symbol: 'GC=F', name: 'Gold futures' },
    { symbol: 'SI=F', name: 'Silver futures' },
    { symbol: 'CL=F', name: 'Crude oil (WTI)' },
    { symbol: 'NG=F', name: 'Natural gas' },
    { symbol: 'HG=F', name: 'Copper futures' },
  ],
  crypto: [
    { symbol: 'BTC-USD', name: 'Bitcoin' },
    { symbol: 'ETH-USD', name: 'Ethereum' },
    { symbol: 'SOL-USD', name: 'Solana' },
    { symbol: 'ADA-USD', name: 'Cardano' },
    { symbol: 'DOGE-USD', name: 'Dogecoin' },
  ],
};

const json = (body, status = 200, cacheSeconds = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cacheSeconds
        ? `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`
        : 'no-store',
    },
  });

const unavailable = (reason, status = 200) => json({ available: false, reason }, status);

const round = (value, places = 2) => {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

async function getJson(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Upstream responded ${res.status}`);
  return res.json();
}

/* ------------------------------------------------------------ edge caching */

function edgeCache() {
  try {
    return typeof caches !== 'undefined' && caches && caches.default ? caches.default : null;
  } catch {
    return null;
  }
}

async function cached(request, ctx, seconds, producer) {
  const cache = edgeCache();
  if (!cache) return producer();

  try {
    const hit = await cache.match(request);
    if (hit) return hit;
  } catch {
    /* a cache miss we cannot read is just a miss */
  }

  const fresh = await producer();

  if (fresh.ok && seconds > 0) {
    try {
      const copy = new Response(fresh.clone().body, {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': `public, max-age=${seconds}`,
        },
      });
      const task = cache.put(request, copy);
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(task);
    } catch {
      /* caching is best effort; the response is already built */
    }
  }

  return fresh;
}

/* ----------------------------------------------------------------- markets */

const yahooUrl = (symbol, range, interval = '1d') =>
  `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
  `?range=${range}&interval=${interval}&includePrePost=false`;

function candlesFromYahoo(result) {
  const stamps = result.timestamp || [];
  const quote = (result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
  const candles = [];
  for (let i = 0; i < stamps.length; i++) {
    const close = quote.close ? quote.close[i] : null;
    if (close === null || close === undefined) continue;
    const open = quote.open ? quote.open[i] : close;
    const high = quote.high ? quote.high[i] : close;
    const low = quote.low ? quote.low[i] : close;
    candles.push({
      t: stamps[i],
      open: round(open ?? close),
      high: round(high ?? close),
      low: round(low ?? close),
      close: round(close),
      volume: quote.volume ? quote.volume[i] : null,
    });
  }
  return candles;
}

async function quoteFromYahoo(entry) {
  const data = await getJson(yahooUrl(entry.symbol, '5d'));
  const result = data.chart && data.chart.result && data.chart.result[0];
  if (!result) throw new Error(`${entry.symbol}: no result`);
  const meta = result.meta || {};
  const candles = candlesFromYahoo(result);
  const last = candles.length ? candles[candles.length - 1].close : null;
  const price = Number.isFinite(meta.regularMarketPrice) ? meta.regularMarketPrice : last;
  const previous = Number.isFinite(meta.chartPreviousClose)
    ? meta.chartPreviousClose
    : Number.isFinite(meta.previousClose)
      ? meta.previousClose
      : candles.length > 1
        ? candles[candles.length - 2].close
        : null;
  const changePct = price && previous ? ((price - previous) / previous) * 100 : null;
  return {
    symbol: entry.symbol,
    name: entry.name,
    price: round(price),
    changePct: round(changePct),
    currency: meta.currency || 'USD',
    source: 'Yahoo Finance (delayed)',
  };
}

async function market(request) {
  const assetClass = new URL(request.url).searchParams.get('class') || 'stocks';
  const entries = CLASSES[assetClass];
  if (!entries) return unavailable(`Unknown asset class "${assetClass}".`, 400);

  try {
    const settled = await Promise.allSettled(entries.map(quoteFromYahoo));
    const quotes = settled
      .filter((item) => item.status === 'fulfilled' && item.value.price !== null)
      .map((item) => item.value);
    if (!quotes.length) {
      return unavailable('The market provider returned no quotes for this class. Try again shortly.');
    }
    return json(
      {
        available: true,
        assetClass,
        fetchedAt: new Date().toISOString(),
        quotes,
        note: 'Delayed provider data. Not an exchange feed.',
      },
      200,
      60
    );
  } catch (error) {
    return unavailable(`The market provider is unreachable right now (${error.message}).`);
  }
}

/* ------------------------------------------------------------------ series */

function rangeForDays(days) {
  if (days <= 7) return '5d';
  if (days <= 30) return '1mo';
  if (days <= 90) return '3mo';
  return '6mo';
}

async function series(request) {
  const params = new URL(request.url).searchParams;
  const symbol = (params.get('symbol') || '').trim();
  const days = Math.min(Math.max(Number(params.get('days')) || 30, 1), 365);
  if (!symbol) return unavailable('A symbol is required.', 400);

  try {
    const data = await getJson(yahooUrl(symbol, rangeForDays(days)));
    const result = data.chart && data.chart.result && data.chart.result[0];
    if (!result) return unavailable(`No series for "${symbol}".`);
    const candles = candlesFromYahoo(result);
    if (!candles.length) return unavailable('The provider returned no candles for that symbol.');
    return json(
      {
        available: true,
        symbol,
        currency: (result.meta && result.meta.currency) || 'USD',
        series: { candles },
        note: 'Yahoo Finance daily candles (delayed).',
      },
      200,
      180
    );
  } catch (error) {
    return unavailable(`The series provider is unreachable right now (${error.message}).`);
  }
}

/* ---------------------------------------------------- owner-only surfaces */

const portfolio = () =>
  json({
    available: false,
    reason:
      'Paper trading runs in the NEXUS app (Supabase). This host serves the page and read-only market data.',
  });

const whoami = () =>
  json(
    {
      name: null,
      email: null,
      ai: false,
      host: 'page',
      note: 'No owner session on this host. Sign in on the NEXUS app for your own briefing.',
    },
    200
  );

const chat = () => {
  const encoder = new TextEncoder();
  const frames = [
    {
      type: 'error',
      message:
        'The assistant needs the NEXUS app: its model key and your connected data are not on this host. The page and its live market data work here; chat runs on the NEXUS deployment.',
    },
  ];
  const body = new ReadableStream({
    start(controller) {
      for (const frame of frames) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(frame)}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(body, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
    },
  });
};

/* --------------------------------------------------------------- arbor (MIS) */

/**
 * Arbor timetable connector.
 *
 * Arbor's REST API is authenticated with the credentials a school's
 * administrator issues in the Arbor Developer Portal: an application username
 * plus a dpt_token, against the school's own site host.
 *
 * Configure in Sites → Secrets (never in code):
 *   ARBOR_SCHOOL_URL            e.g. "myschool.uk.arbor.sc"
 *   ARBOR_APPLICATION_USERNAME  issued by Arbor
 *   ARBOR_DPT_TOKEN             issued by Arbor
 *   ARBOR_TIMETABLE_PATH        REQUIRED. The exact REST resource that returns
 *                               timetable sessions for this site, e.g.
 *                               "/rest/timetable/sessions". There is deliberately
 *                               no default: Arbor's session resources differ by
 *                               site and version, so guessing produces a
 *                               plausible-looking 404 instead of a timetable.
 *
 * Nothing is invented: without those values the route reports exactly which
 * ones are missing, and it says so on the page.
 */

const ARBOR_CREDENTIALS = ['ARBOR_SCHOOL_URL', 'ARBOR_APPLICATION_USERNAME', 'ARBOR_DPT_TOKEN'];
const ARBOR_PATH = 'ARBOR_TIMETABLE_PATH';

/**
 * PROVISIONAL LESSON FIELD MAPPING — not confirmed against a real response.
 *
 * Arbor REST payloads vary by resource and by site, so each lesson key below is
 * read with an ordered list of fallbacks rather than one guessed name. The
 * mapping is only a best effort until someone compares it with an actual Arbor
 * response; every payload this route returns therefore carries
 * `mapping.confirmed: false` plus the raw `sampleKeys` of the first record, so
 * the real field names can be pinned from evidence instead of assumption.
 */
const ARBOR_FIELD_MAP = {
  // startAt is an ISO timestamp on some resources; asClock() reduces it to HH:MM.
  time: ['startTime', 'start_time', 'time', 'startAt'],
  subject: ['subject', 'subjectName', 'title', 'name'],
  room: ['room', 'roomName', 'location'],
  teacher: ['teacher', 'staffName', 'staff'],
};

/** "2026-11-30T09:15:00Z" → "09:15"; "09:15" passes through unchanged. */
const valueType = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

const asClock = (value) => {
  const text = String(value === undefined || value === null ? '' : value);
  const match = text.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : text;
};

const ARBOR_MAPPING_NOTE =
  'Field mapping is provisional and needs confirming against a real Arbor response. These are fallback key lists, not verified names; compare them with mapping.sampleKeys from your site before relying on the values.';

const arborMapping = (sampleKeys = []) => ({
  confirmed: false,
  note: ARBOR_MAPPING_NOTE,
  fields: ARBOR_FIELD_MAP,
  sampleKeys,
});

/**
 * A payload is either an array of sessions or an object with exactly one array
 * value (the wrapper). No key names are hard-coded, so the connector never
 * pretends to know a property it has not seen; the wrapper it used is reported
 * back as `wrapperKey` for confirmation.
 */
function arborList(payload) {
  if (Array.isArray(payload)) return { list: payload, wrapperKey: null };
  if (payload && typeof payload === 'object') {
    const arrayKeys = Object.entries(payload)
      .filter(([, value]) => Array.isArray(value))
      .map(([key]) => key);
    if (arrayKeys.length === 1) return { list: payload[arrayKeys[0]], wrapperKey: arrayKeys[0] };
    // Two arrays means the connector cannot tell which one is the timetable.
    // Picking the first would let `{meta: [], sessions: [...]}` read as empty.
    if (arrayKeys.length > 1) return { ambiguous: true, arrayKeys };
  }
  return null;
}

/**
 * Every response carries a `state` so the page renders the route's verdict
 * instead of inferring one:
 *   unconfigured   — secrets missing (see `missing`)
 *   invalid_config — ARBOR_TIMETABLE_PATH is a full URL, not a path
 *   upstream_error — Arbor answered a non-2xx status
 *   invalid_body   — 2xx with a body that is not JSON
 *   unrecognised   — 2xx JSON with no array of sessions anywhere
 *   empty          — recognised resource, zero sessions in the window
 *   ok             — sessions mapped
 * `available` is true only for `ok` and `empty`.
 */
async function arbor(request, env) {
  const missingCredentials = ARBOR_CREDENTIALS.filter((name) => !env[name]);
  const rawPath = String(env[ARBOR_PATH] || '').trim();
  const missingPath = !rawPath;
  const missing = [...missingCredentials, ...(missingPath ? [ARBOR_PATH] : [])];

  if (missing.length) {
    const reasons = [];
    if (missingPath) {
      reasons.push(
        `${ARBOR_PATH} is not set. This connector does not guess a timetable resource: set ${ARBOR_PATH} to the exact REST path your Arbor site exposes (for example the sessions resource listed in the Arbor Developer Portal), and it will call that instead.`
      );
    }
    if (missingCredentials.length) {
      reasons.push(
        `Arbor credentials are missing: ${missingCredentials.join(', ')}. A school administrator issues an application username and dpt_token in the Arbor Developer Portal.`
      );
    }
    return json({
      state: 'unconfigured',
      available: false,
      reason: reasons.join(' '),
      missing,
      requires: { path: ARBOR_PATH, credentials: ARBOR_CREDENTIALS },
      mapping: arborMapping(),
      setup: 'https://developers-portal.arbor.sc/login',
      docs: 'https://support.arbor-education.com/hc/en-us/articles/10899675598365',
    });
  }

  if (/^https?:\/\//i.test(rawPath)) {
    return json({
      state: 'invalid_config',
      available: false,
      reason: `${ARBOR_PATH} must be a REST path on ARBOR_SCHOOL_URL (for example "/rest/timetable/sessions"), not a full URL. Nothing was requested.`,
      requires: { path: ARBOR_PATH, credentials: ARBOR_CREDENTIALS },
      mapping: arborMapping(),
    });
  }

  const host = String(env.ARBOR_SCHOOL_URL).replace(/^https?:\/\//, '').replace(/\/$/, '');
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  // The resource is owned by ARBOR_TIMETABLE_PATH: caller query params are not
  // forwarded, so a cache-buster or a stray filter cannot change the request.
  const target = new URL(`https://${host}${path}`);

  const credentials = btoa(`${env.ARBOR_APPLICATION_USERNAME}:${env.ARBOR_DPT_TOKEN}`);

  try {
    const res = await fetch(target.toString(), {
      headers: {
        authorization: `Basic ${credentials}`,
        accept: 'application/json',
        'user-agent': 'NEXUS/1.0 (Arbor timetable connector)',
      },
    });
    const text = await res.text();
    let payload;
    let parsed = false;
    try { payload = JSON.parse(text); parsed = true; } catch { parsed = false; }

    if (!res.ok) {
      return json({
        state: 'upstream_error',
        available: false,
        reason: `Arbor answered ${res.status} for ${path}. Check ${ARBOR_PATH} against the resource list in the Arbor Developer Portal.`,
        upstreamStatus: res.status,
        resource: path,
        mapping: arborMapping(),
      });
    }

    const contentType = res.headers.get('content-type') || 'unknown';

    if (!parsed) {
      return json({
        state: 'invalid_body',
        available: false,
        reason: `Arbor answered ${res.status} for ${path}, but the body was not JSON, so nothing could be mapped. Check that ${ARBOR_PATH} points at a JSON resource.`,
        upstreamStatus: res.status,
        contentType,
        resource: path,
        mapping: arborMapping(),
      });
    }

    if (payload === null || typeof payload !== 'object') {
      return json({
        state: 'invalid_body',
        available: false,
        reason: `Arbor answered ${res.status} for ${path}, but the JSON body was ${valueType(payload)}, not an object or array, so nothing could be mapped.`,
        upstreamStatus: res.status,
        contentType,
        resource: path,
        mapping: arborMapping(),
      });
    }

    const payloadKeys = Object.keys(payload).slice(0, 24);
    const found = arborList(payload);
    if (!found || found.ambiguous) {
      const arrayKeys = found && found.arrayKeys ? found.arrayKeys : [];
      return json({
        state: 'unrecognised',
        available: false,
        reason: found && found.ambiguous
          ? `Arbor answered 200 for ${path}, but the payload has more than one array (${arrayKeys.join(', ')}), so the connector cannot tell which one is the timetable. Nothing was mapped, because choosing one would invent a conclusion.`
          : `Arbor answered 200 for ${path}, but the payload contains no array of sessions. Nothing was mapped, because guessing the shape would invent data. Check ${ARBOR_PATH} and compare payloadKeys with the Developer Portal resource.`,
        resource: path,
        payloadKeys,
        arrayKeys,
        mapping: arborMapping(),
      });
    }

    // Only objects can be sessions. A string array such as ["unauthorised"] or
    // {"errors":["token expired"]} is an error list, not a timetable, and must
    // never become a row of "— Session".
    const items = found.list.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
    if (found.list.length && !items.length) {
      return json({
        state: 'unrecognised',
        available: false,
        reason: `Arbor answered 200 for ${path}, but the array holds no session objects (first item was ${valueType(found.list[0])}), so nothing was mapped.${found.wrapperKey ? ` The array sits under "${found.wrapperKey}", which may be an error list rather than a timetable.` : ''}`,
        resource: path,
        wrapperKey: found.wrapperKey,
        itemsAreObjects: false,
        payloadKeys,
        mapping: arborMapping(),
      });
    }

    // Provisional mapping — see ARBOR_FIELD_MAP. Read with fallbacks, never trusted as final.
    const pick = (item, keys) => {
      for (const key of keys) {
        if (item[key] !== undefined && item[key] !== null && item[key] !== '') return item[key];
      }
      return '';
    };

    const lessons = items.slice(0, 60).map((item) => {
      const safeItem = item;
      const clock = asClock(pick(safeItem, ARBOR_FIELD_MAP.time));
      return {
        time: String(clock || '—'),
        subject: String(pick(safeItem, ARBOR_FIELD_MAP.subject) || 'Session'),
        room: String(pick(safeItem, ARBOR_FIELD_MAP.room) || ''),
        teacher: String(pick(safeItem, ARBOR_FIELD_MAP.teacher) || ''),
      };
    });

    const first = items.length ? items[0] : null;
    const sampleKeys = first && typeof first === 'object' ? Object.keys(first).slice(0, 24) : [];
    const base = {
      available: true,
      school: host,
      resource: path,
      wrapperKey: found.wrapperKey,
      lessons,
      count: lessons.length,
      mapping: arborMapping(sampleKeys),
    };

    if (!lessons.length) {
      return json({
        ...base,
        state: 'empty',
        note: `Arbor is connected and answered 200 for ${path}, but returned no sessions for this window. That is an empty timetable, not a missing connection.`,
      });
    }

    return json({
      ...base,
      state: 'ok',
      note: 'Arbor REST data, read-only. Lesson fields come from a provisional mapping; check mapping.sampleKeys.',
    });
  } catch (error) {
    return json({
      state: 'upstream_error',
      available: false,
      reason: `Arbor is unreachable (${error.message}).`,
      resource: path,
      mapping: arborMapping(),
    });
  }
}

/* ------------------------------------------------------------------ router */

export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (error) {
      return json({ available: false, error: `Worker error: ${error && error.message}` }, 500);
    }
  },
};

async function route(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/api/')) {
      if (path === '/api/finance/market' && request.method === 'GET') {
        return cached(request, ctx, 60, () => market(request));
      }
      if (path === '/api/finance/series' && request.method === 'GET') {
        return cached(request, ctx, 180, () => series(request));
      }
      if (path === '/api/finance/portfolio' && request.method === 'GET') return portfolio();
      if (path === '/api/whoami' && request.method === 'GET') return whoami();
      if (path === '/api/arbor/timetable' && request.method === 'GET') {
        // Cache on the path alone: caller query strings must not mint a new entry
        // (and must not reach the MIS, which arbor() never forwards them to).
        const cacheKey = new Request(new URL('/api/arbor/timetable', request.url).toString(), { method: 'GET' });
        return cached(cacheKey, ctx, 300, () => arbor(request, env));
      }
      if (path === '/api/ai/chat' && request.method === 'POST') return chat();
      return json({ error: `No route for ${request.method} ${path}.` }, 404);
    }

    return env.ASSETS.fetch(request);
}
