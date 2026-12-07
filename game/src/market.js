// market.js — the Choir Market: prices that move while you fly. Cache
// yields, echo-lane tolls and the home fuel price drift on a half-minute
// cycle, so a route priced now may be dearer — or cheaper — by arrival.
// Every quote carries its previous value: the WAS is the decision.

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
  return { index: 0, lastIndex: -1 };
}

function quoteAt(table, index) {
  const i = ((index % table.length) + table.length) % table.length;
  const prev = ((index - 1) % table.length + table.length) % table.length;
  return { now: table[i], was: table[prev] };
}

export function marketQuotes(state) {
  const index = Math.floor(state.time / CYCLE_SECONDS);
  return {
    index,
    cache: quoteAt(CACHE_YIELDS, index),
    toll: quoteAt(LANE_TOLLS, index),
    fuel: quoteAt(FUEL_PER_SALVAGE, index),
    ticker: TICKERS[((index % TICKERS.length) + TICKERS.length) % TICKERS.length],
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

// Advance the market clock. Returns a log line when the cycle turns, so
// the pilot sees the prices move in words as well as numbers.
export function updateMarket(state) {
  const quotes = marketQuotes(state);
  if (quotes.index === state.market.lastIndex) return null;
  const first = state.market.lastIndex < 0;
  state.market.lastIndex = quotes.index;
  state.market.index = quotes.index;
  if (first) return null;
  const arrow = (q) => (q.now > q.was ? 'up' : q.now < q.was ? 'down' : 'steady');
  return {
    tag: 'MARKET',
    text: 'Cache +' + quotes.cache.now + ' (was +' + quotes.cache.was + ', ' + arrow(quotes.cache) + '), toll ◆' + quotes.toll.now + '.',
  };
}

export function arrowGlyph(quote) {
  if (quote.now > quote.was) return '▲';
  if (quote.now < quote.was) return '▼';
  return '—';
}
