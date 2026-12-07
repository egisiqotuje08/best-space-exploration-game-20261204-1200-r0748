// market.js — the Choir Market: prices that move while you fly. Cache
// yields, echo-lane tolls and the home fuel price drift on a half-minute
// cycle, and discoveries or opened routes can reprice them on the spot.

const CYCLE_SECONDS = 30;
const CACHE_YIELDS = [24, 30, 36, 30];
const LANE_TOLLS = [3, 5, 7, 5];
const FUEL_PER_SALVAGE = [4, 3, 2, 3];

const TICKERS = [
  'Choir note: cache yields rising — detours pay.',
  'Choir note: echo tolls climb; the long way is free.',
  'Choir note: home fuel cheap. Dock, tank up, sing on.',
  'Choir note: salvage demand steady; contracts pay best.',
];

export function createMarket() {
  return {
    index: 0,
    lastIndex: -1,
    shift: 0,
    cause: '',
    lastCause: '',
    bumpVersion: 0,
    lastBumpVersion: 0,
  };
}

export function bumpMarket(state, cause) {
  state.market.shift += 1;
  state.market.cause = cause;
  state.market.bumpVersion += 1;
}

function quoteAt(table, index) {
  const i = ((index % table.length) + table.length) % table.length;
  const prev = ((index - 1) % table.length + table.length) % table.length;
  return { now: table[i], was: table[prev] };
}

export function marketQuotes(state) {
  const index = Math.floor(state.time / CYCLE_SECONDS) + state.market.shift;
  return {
    index,
    cache: quoteAt(CACHE_YIELDS, index),
    toll: quoteAt(LANE_TOLLS, index),
    fuel: quoteAt(FUEL_PER_SALVAGE, index),
    ticker: TICKERS[((index % TICKERS.length) + TICKERS.length) % TICKERS.length],
    cause: state.market.cause || '',
  };
}

export function cacheYield(state) {
  return marketQuotes(state).cache.now;
}

export function laneToll(state) {
  return marketQuotes(state).toll.now;
}

export function fuelPerSalvage(state) {
  return marketQuotes(state).fuel.now;
}

// Fuel bought at the Home Beacon: 10 fuel for ceil(10 / rate) salvage.
export function homeFuelDeal(state) {
  const rate = fuelPerSalvage(state);
  return { fuel: 10, cost: Math.max(1, Math.ceil(10 / rate)), rate };
}

// Advance the market clock. A discovery bump names the cause of the move.
export function updateMarket(state) {
  const market = state.market;
  const quotes = marketQuotes(state);
  if (quotes.index === market.lastIndex) return null;

  const first = market.lastIndex < 0;
  const bumped = market.bumpVersion !== market.lastBumpVersion;
  market.lastIndex = quotes.index;
  market.index = quotes.index;
  market.lastBumpVersion = market.bumpVersion;

  if (first) {
    market.lastCause = market.cause || '';
    return null;
  }

  if (bumped) {
    market.lastCause = market.cause || '';
    const cause = market.lastCause.replace(/ the Choir$/, '');
    return {
      tag: 'MARKET',
      text: cause + ': cache +' + quotes.cache.now + ' (was +' + quotes.cache.was
        + '), toll ◆' + quotes.toll.now + ' (was ◆' + quotes.toll.was + ').',
    };
  }

  const arrow = (q) => (q.now > q.was ? 'up' : q.now < q.was ? 'down' : 'steady');
  return {
    tag: 'MARKET',
    text: 'Cache +' + quotes.cache.now + ' (was +' + quotes.cache.was + ', '
      + arrow(quotes.cache) + '), toll ◆' + quotes.toll.now + '.',
  };
}

export function arrowGlyph(quote) {
  if (quote.now > quote.was) return '▲';
  if (quote.now < quote.was) return '▼';
  return '—';
}
