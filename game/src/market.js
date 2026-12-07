// market.js — the Choir Market.
//
// Three prices drift on a thirty-second cycle: what a fuel cache pays,
// what an echo lane charges in toll, and what home fuel costs per
// salvage diamond. Every quote carries its WAS price alongside the NOW,
// because the movement is the decision — a cache worth detouring for at
// +36 is a different course than the same cache at +24. The cycle is a
// fixed four-step table, so the market's turns are learnable and the
// screenshots price identically every run.

const CYCLE_SECONDS = 30;

const QUOTE_CYCLE = [
  { cache: 24, toll: 3, fuel: 4, ticker: 'Choir note: caches pay fair; tolls are quiet.' },
  { cache: 30, toll: 5, fuel: 3, ticker: 'Choir note: echo tolls climb; the long way is free.' },
  { cache: 36, toll: 7, fuel: 2, ticker: 'Choir note: home fuel cheap. Dock, tank up, sing on.' },
  { cache: 30, toll: 5, fuel: 3, ticker: 'Choir note: demand steady; contracts pay best.' },
];

export function createMarket() {
  return { cycleIndex: 0 };
}

function cycleIndexAt(time) {
  return Math.floor(time / CYCLE_SECONDS) % QUOTE_CYCLE.length;
}

export function marketQuotes(state) {
  const index = cycleIndexAt(state.time);
  const now = QUOTE_CYCLE[index];
  const was = QUOTE_CYCLE[(index + QUOTE_CYCLE.length - 1) % QUOTE_CYCLE.length];
  return {
    cache: { now: now.cache, was: was.cache },
    toll: { now: now.toll, was: was.toll },
    fuel: { now: now.fuel, was: was.fuel },
    ticker: now.ticker,
  };
}

// The three prices the rest of the game actually spends against.

export function cacheYield(state) {
  return marketQuotes(state).cache.now;
}

export function laneToll(state) {
  return marketQuotes(state).toll.now;
}

// Home sells fuel in 10-unit lots; the diamond cost follows the quoted
// fuel-per-diamond rate, rounded up in the house's favour.
export function homeFuelDeal(state) {
  const rate = marketQuotes(state).fuel.now;
  return { fuel: 10, cost: Math.ceil(10 / rate), rate };
}

export function arrowGlyph(quote) {
  if (quote.now > quote.was) return '▲';
  if (quote.now < quote.was) return '▼';
  return '—';
}

// Called every tick; returns a ship-log line only on the tick the
// market turns, so the log records repricings as events, not noise.
export function updateMarket(state) {
  const index = cycleIndexAt(state.time);
  if (index === state.market.cycleIndex) return null;
  state.market.cycleIndex = index;
  const quotes = marketQuotes(state);
  return {
    tag: 'MARKET',
    text: 'Market turned: cache +' + quotes.cache.now + 'F, toll ◆' + quotes.toll.now +
      ', fuel ' + quotes.fuel.now + 'F/◆.',
  };
}
