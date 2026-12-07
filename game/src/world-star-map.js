// world-star-map.js — the star system of The Quiet Choir: every site worth
// reaching, the gravity wells that bend a course, and the mine belt that
// punishes a lazy straight line. Pure data plus small lookups; no drawing.

export const MAP_WIDTH = 900;
export const MAP_HEIGHT = 720;
export const PANEL_X = 900;
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const HOME_BEACON = { x: 70, y: 360, radius: 16, dockRadius: 36 };

// Each site: a place, a tone to record, and a discovery that changes the
// next decision the pilot makes. Positions are map pixels, origin top-left.
export function createSiteCatalogue() {
  return [
    { id: 'nacre', name: 'NACRE', kind: 'ocean', x: 220, y: 160, radius: 20,
      tone: 'TIDEGLASS', toneColor: '#39c2d7',
      discovery: 'Echo lane NACRE to BELLWETHER opened: half burn north.' },
    { id: 'bellwether', name: 'BELLWETHER', kind: 'ringed', x: 465, y: 180, radius: 24,
      tone: 'COPPER HUM', toneColor: '#e8b36a',
      discovery: 'Mine belt charted: the direct THORN line is mined.' },
    { id: 'quietus', name: 'QUIETUS', kind: 'barren', x: 370, y: 300, radius: 16,
      tone: 'THE HELD NOTE', toneColor: '#b9c8cf',
      discovery: 'Quiet gap in the noise band, 26s. Hull patched +20.' },
    { id: 'lumen', name: 'LUMEN', kind: 'gasgiant', x: 470, y: 390, radius: 30,
      tone: 'BLUE LANTERN', toneColor: '#8bc7e8',
      discovery: 'Fuel cache marked south-east of LUMEN (+30).' },
    { id: 'cinderwake', name: 'CINDERWAKE', kind: 'volcanic', x: 340, y: 525, radius: 19,
      tone: 'ASH CHOIR', toneColor: '#ff8a5c',
      discovery: 'Fuel cache marked north of CINDERWAKE (+30).' },
    { id: 'morrow', name: 'MORROW', kind: 'ice', x: 105, y: 610, radius: 17,
      tone: 'LAST FROST', toneColor: '#cdeefb',
      discovery: 'Cold gravity eddy charted at (200, 520): ride its bend.' },
    { id: 'vesper', name: 'VESPER', kind: 'dark', x: 645, y: 105, radius: 19,
      tone: 'LOW VELVET', toneColor: '#a58fd0',
      discovery: 'Front timetable known: sites show their swallow time.' },
    { id: 'asterveil', name: 'ASTER VEIL', kind: 'nebula', x: 790, y: 250, radius: 26,
      tone: 'SOFT STATIC', toneColor: '#e08fd6',
      discovery: 'Every remaining tone is named. Choose the fifth wisely.' },
    { id: 'thorn', name: 'THORN', kind: 'shard', x: 690, y: 330, radius: 18,
      tone: 'GLASS PRICK', toneColor: '#c3b2f5',
      discovery: 'Echo lane THORN to LUMEN opened: the central crossing.' },
    { id: 'kestrel', name: 'KESTREL', kind: 'crystal', x: 790, y: 560, radius: 18,
      tone: 'SHIVER CHIME', toneColor: '#8ef0c4',
      discovery: 'Echo lane KESTREL to HOME opened: ride it back.' },
  ];
}

// Gravity wells bend a trajectory; two are charted from launch, the cold
// eddy near MORROW only appears once LAST FROST is recorded.
export function createGravityWells() {
  return [
    { id: 'lumen-well', x: 470, y: 390, radius: 155, strength: 30, charted: true },
    { id: 'bellwether-well', x: 465, y: 180, radius: 120, strength: 20, charted: true },
    { id: 'morrow-eddy', x: 200, y: 520, radius: 125, strength: 17, charted: false },
  ];
}

// Echo lanes: resonance currents between two sites. Inside one the ship
// flies faster and burns half the fuel, so a lane rewrites the route maths.
export function createEchoLaneDefinitions() {
  return [
    { id: 'lane-nacre-bellwether', fromId: 'nacre', toId: 'bellwether', openedBy: 'nacre', bend: -46 },
    { id: 'lane-thorn-lumen', fromId: 'thorn', toId: 'lumen', openedBy: 'thorn', bend: 40 },
    { id: 'lane-kestrel-home', fromId: 'kestrel', toId: 'home', openedBy: 'kestrel', bend: 64 },
  ];
}

// The mine belt wakes when COPPER HUM is recorded: nine mines strung across
// the direct BELLWETHER-to-THORN line, so the fast route stops being free.
export function createMineBelt() {
  const mines = [];
  const startX = 520, startY = 205, endX = 645, endY = 305;
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    mines.push({
      id: 'mine-' + i,
      x: startX + (endX - startX) * t + (i % 2 === 0 ? 9 : -9),
      y: startY + (endY - startY) * t + (i % 3 === 0 ? 7 : -5),
      radius: 11,
      alive: true,
    });
  }
  return mines;
}

export function findSiteById(sites, id) {
  for (const site of sites) {
    if (site.id === id) return site;
  }
  return null;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

// Deterministic starfield: the same sky every launch, so screenshots and
// playthroughs share one recognisable system.
export function createStarfield(count) {
  let seed = 20261207;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: next() * MAP_WIDTH,
      y: next() * MAP_HEIGHT,
      size: 0.7 + next() * 1.9,
      twinkle: next() * Math.PI * 2,
      warmth: next(),
    });
  }
  return stars;
}
