// world-star-map.js — the system catalogue for The Quiet Choir.
//
// Everything geographic lives here: the ten named worlds with their
// tones, surfaces and hazards, the Home Beacon the survey must regain,
// the echo lanes that reprice a route once opened, the gravity wells
// that bend a drift, the mine belt sleeping on the Thorn line, and the
// deterministic starfield behind it all. The rest of the game asks this
// module where things are; it never invents a position of its own.
//
// The chart is 900 px wide; the console owns the remaining 380 px of
// the 1280 px canvas. East is where the noise comes from, so the far
// worlds (Aster Veil, Thorn, Kestrel) sit in the danger half and pay
// for the risk.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const MAP_WIDTH = 900;
export const MAP_HEIGHT = 720;
export const PANEL_X = 900;

export const HOME_BEACON = { x: 70, y: 360, radius: 24, dockRadius: 43 };

export function distanceBetween(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function findSiteById(sites, id) {
  for (const site of sites) {
    if (site.id === id) return site;
  }
  return null;
}

// ------------------------------------------------------------------ worlds
//
// kind picks the surface recipe in render-map.js; kindLabel is what the
// console calls the place. toneColor is the world's own resonance
// colour, worn by its tone ring, its label and its harmonic slot.

export function createSiteCatalogue() {
  return [
    {
      id: 'nacre', name: 'NACRE', x: 220, y: 160, radius: 28,
      kind: 'ocean', kindLabel: 'OCEAN MOON',
      tone: 'TIDEGLASS', toneColor: '#57e6e0', gravity: '0.6g',
      hazard: 'Thin ice over deep water',
      discovery: 'Echo lane NACRE to BELLWETHER opened: half burn north.',
    },
    {
      id: 'bellwether', name: 'BELLWETHER', x: 465, y: 180, radius: 50,
      kind: 'ringed', kindLabel: 'RINGED WORLD',
      tone: 'COPPER HUM', toneColor: '#e8b36a', gravity: '1.1g',
      hazard: 'Ring debris in the scan lane',
      discovery: 'Mine belt charted on the THORN line.',
    },
    {
      id: 'quietus', name: 'QUIETUS', x: 345, y: 300, radius: 26,
      kind: 'barren', kindLabel: 'BARREN WORLD',
      tone: 'THE HELD NOTE', toneColor: '#b9c8cf', gravity: '0.5g',
      hazard: 'Dead calm — echoes die here',
      discovery: 'A quiet gap opened in the noise front.',
    },
    {
      id: 'lumen', name: 'LUMEN', x: 470, y: 395, radius: 48,
      kind: 'gasgiant', kindLabel: 'GAS GIANT',
      tone: 'BLUE LANTERN', toneColor: '#8bc7e8', gravity: '1.4g',
      hazard: 'Gravity well pulls hard',
      discovery: 'Fuel cache marked south-east of LUMEN.',
    },
    {
      id: 'cinderwake', name: 'CINDERWAKE', x: 320, y: 545, radius: 30,
      kind: 'volcanic', kindLabel: 'VOLCANIC WORLD',
      tone: 'EMBER PSALM', toneColor: '#ff9a5c', gravity: '0.9g',
      hazard: 'Lava plumes off the crust',
      discovery: 'Fuel cache marked north of CINDERWAKE.',
    },
    {
      id: 'morrow', name: 'MORROW', x: 120, y: 600, radius: 26,
      kind: 'ice', kindLabel: 'ICE MOON',
      tone: 'PALE REQUIEM', toneColor: '#dfe9ec', gravity: '0.4g',
      hazard: 'Cracked ice, thin footing',
      discovery: 'Front timetable charted for every world.',
    },
    {
      id: 'vesper', name: 'VESPER', x: 642, y: 106, radius: 25,
      kind: 'dark', kindLabel: 'DARK WORLD',
      tone: 'VESPER BELL', toneColor: '#9a7fe8', gravity: '0.7g',
      hazard: 'The dark side never lights',
      discovery: 'Every tone named on the chart.',
    },
    {
      id: 'asterveil', name: 'ASTER VEIL', x: 800, y: 225, radius: 30,
      kind: 'nebula', kindLabel: 'NEBULA REMNANT',
      tone: 'VEIL CHORUS', toneColor: '#ff8fab', gravity: '0.3g',
      hazard: 'Nebula static eats the signal',
      discovery: 'Echo lane ASTER VEIL to THORN opened.',
    },
    {
      id: 'thorn', name: 'THORN', x: 688, y: 332, radius: 28,
      kind: 'shard', kindLabel: 'SHARD WORLD',
      tone: 'GLASS PRICK', toneColor: '#b18cff', gravity: '0.8g',
      hazard: 'Shard field around the disc',
      discovery: 'Echo lane THORN to KESTREL opened.',
    },
    {
      id: 'kestrel', name: 'KESTREL', x: 790, y: 560, radius: 26,
      kind: 'crystal', kindLabel: 'CRYSTAL WORLD',
      tone: 'SHIVER CHIME', toneColor: '#7fe8b0', gravity: '0.7g',
      hazard: 'Crystal glare blinds the ear',
      discovery: 'Echo lane KESTREL to HOME opened: ride it back.',
    },
  ];
}

// ------------------------------------------------------------- gravity wells
//
// Two wells tug at a drifting ship: Bellwether's ring mass and Lumen's
// gas-giant bulk. A well is charted (drawn on the chart) once its world
// has been recorded; the pull itself never waits for the chart.

export function createGravityWells() {
  return [
    { id: 'well-bellwether', siteId: 'bellwether', x: 465, y: 180, radius: 140, strength: 9200, charted: false },
    { id: 'well-lumen', siteId: 'lumen', x: 470, y: 395, radius: 150, strength: 9200, charted: false },
  ];
}

// --------------------------------------------------------------- echo lanes
//
// A lane is a quadratic curve between two anchor points. bow pushes the
// control point sideways off the chord (signed, against the
// counter-clockwise perpendicular), so each current has its own bend.
// Lanes start closed; discoveries open them (see discoveries.js).

export function createEchoLaneDefinitions() {
  return [
    { id: 'lane-nacre-bellwether', fromId: 'nacre', toId: 'bellwether', bow: -24 },
    { id: 'lane-bellwether-vesper', fromId: 'bellwether', toId: 'vesper', bow: -30 },
    { id: 'lane-asterveil-thorn', fromId: 'asterveil', toId: 'thorn', bow: 26 },
    { id: 'lane-thorn-kestrel', fromId: 'thorn', toId: 'kestrel', bow: -38 },
    { id: 'lane-kestrel-home', fromId: 'kestrel', toId: 'home', bow: 61 },
  ];
}

// ---------------------------------------------------------------- mine belt
//
// Nine mines sleep across the direct Bellwether→Thorn line. They are
// invisible until Bellwether's harmonic charts them; after that the
// route planner bends courses around the belt and the hull pays for
// touching one.

export function createMineBelt() {
  const positions = [
    [585, 282], [612, 266], [640, 280], [663, 298], [598, 312],
    [626, 320], [658, 318], [600, 300], [670, 318],
  ];
  return positions.map((position, index) => ({
    id: 'mine-' + (index + 1),
    x: position[0],
    y: position[1],
    radius: 9,
    alive: true,
  }));
}

// ---------------------------------------------------------------- starfield
//
// A seeded generator, so the sky is identical on every launch and in
// every screenshot. warmth picks the star's tint; twinkle is its phase.

export function createStarfield(count) {
  let seed = 987654321;
  const next = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: next() * MAP_WIDTH,
      y: next() * MAP_HEIGHT,
      size: 0.6 + next() * 1.3,
      twinkle: next() * Math.PI * 2,
      warmth: next(),
    });
  }
  return stars;
}
