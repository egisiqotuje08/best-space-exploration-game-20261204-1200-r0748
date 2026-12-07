// render-map.js — drawing the star map of The Quiet Choir.
//
// One canvas, one chart: ten worlds drawn as places with their own
// surfaces, the echo lanes that reprice a route, the priced course line,
// the moth-winged survey ship with its plume, streaks and drift wake,
// the scan that visibly answers, and the pink wall of Dissonance eating
// the system from the east. The right-hand console lives in the HUD
// modules; everything west of x=900 is drawn here.
//
// Pill discipline is the cover's whole argument. On the slim cover the
// chart carries exactly three pills — COURSE, RIDING LANE and CACHE —
// each parked clear of the hull, the plume and the banner so the ship
// and Bellwether read as one focal pair in under a second. On the
// working frames the same pills grow their second lines back (tolls,
// bend warnings, speeds) and the event chips return.

import {
  HOME_BEACON,
  MAP_HEIGHT,
  MAP_WIDTH,
  distanceBetween,
  findSiteById,
} from './world-star-map.js';
import { laneEndpoints, pointOnLane } from './route-planner.js';
import { scanProgressPercent } from './scan-pulse.js';
import { scanRange } from './upgrades.js';
import { cacheYield, laneToll, marketQuotes } from './market.js';
import { formatClock, frontEtaSeconds, siteSwallowEta } from './dissonance-front.js';
import { shipSpeed } from './ship-flight.js';

// ---------------------------------------------------------------- palette

export const MAP_COLORS = {
  ink: '#e9f2f3',
  muted: '#8fb3c0',
  faint: '#5f7d8c',
  cyan: '#57e6e0',
  cyanDeep: '#39c2d7',
  gold: '#e8b36a',
  goldBright: '#ffd98a',
  pink: '#ff8fab',
  pinkDeep: '#e85d84',
  good: '#7fe8b0',
  warn: '#ffb347',
  bad: '#ff6b6b',
  panelLine: '#1d3a4a',
  pillFill: 'rgba(6, 20, 30, 0.88)',
};

const FONT_STACK = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function setFont(ctx, size, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT_STACK;
}

function shadowedText(ctx, text, x, y, color) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// A tiny deterministic generator seeded from a string, so a world's
// surface detail is identical on every launch and in every screenshot.
function seededRandom(seedText) {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return function next() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 100000) / 100000;
  };
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

// Draw a chart pill: one or two centred lines inside a rounded plate.
// Lines are { text, size, color, weight }. Returns the drawn box.
export function drawChartPill(ctx, cx, cy, lines, options) {
  const opts = options || {};
  const padX = opts.padX === undefined ? 12 : opts.padX;
  const padY = opts.padY === undefined ? 6 : opts.padY;
  const lineGap = opts.lineGap === undefined ? 4 : opts.lineGap;
  let widest = 0;
  let totalHeight = 0;
  for (const line of lines) {
    setFont(ctx, line.size, line.weight || 700);
    widest = Math.max(widest, ctx.measureText(line.text).width);
    totalHeight += line.size;
  }
  totalHeight += lineGap * (lines.length - 1);
  const w = widest + padX * 2;
  const h = totalHeight + padY * 2;
  const x = clamp(cx - w / 2, 6, MAP_WIDTH - w - 6);
  const y = clamp(cy - h / 2, 6, MAP_HEIGHT - h - 6);
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, 7);
  ctx.fillStyle = opts.fill || MAP_COLORS.pillFill;
  ctx.fill();
  ctx.strokeStyle = opts.stroke || MAP_COLORS.gold;
  ctx.lineWidth = opts.lineWidth || 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cursorY = y + padY;
  for (const line of lines) {
    setFont(ctx, line.size, line.weight || 700);
    ctx.fillStyle = line.color || MAP_COLORS.ink;
    ctx.fillText(line.text, x + w / 2, cursorY + line.size / 2);
    cursorY += line.size + lineGap;
  }
  ctx.restore();
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

// ------------------------------------------------------------- background

function drawDeepSpace(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, MAP_HEIGHT);
  sky.addColorStop(0, '#071426');
  sky.addColorStop(0.55, '#050d18');
  sky.addColorStop(1, '#03080f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

  // Slow nebula veils: three soft colour fields so the dark has depth
  // without ever competing with a world disc.
  const veils = [
    { x: 240, y: 150, r: 300, color: 'rgba(57, 194, 215, 0.055)' },
    { x: 700, y: 470, r: 330, color: 'rgba(165, 143, 208, 0.05)' },
    { x: 520, y: 640, r: 260, color: 'rgba(232, 179, 106, 0.035)' },
  ];
  for (const veil of veils) {
    const glow = ctx.createRadialGradient(veil.x, veil.y, 0, veil.x, veil.y, veil.r);
    glow.addColorStop(0, veil.color);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(veil.x - veil.r, veil.y - veil.r, veil.r * 2, veil.r * 2);
  }

  // The deterministic starfield, twinkling gently against state time.
  for (const star of state.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.55 * twinkle;
    ctx.fillStyle = star.warmth > 0.72 ? '#ffe9c4' : '#dceef5';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Charted gravity wells: hairline dashed circles, felt more than seen.
  ctx.save();
  ctx.setLineDash([3, 9]);
  ctx.lineWidth = 1;
  for (const well of state.wells) {
    if (!well.charted) continue;
    ctx.strokeStyle = 'rgba(139, 199, 232, 0.13)';
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ lanes

function traceLaneCurve(ctx, state, lane) {
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const point = pointOnLane(state, lane, i / 40);
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
}

function drawEchoLanes(ctx, state) {
  const toll = laneToll(state);
  for (const lane of state.lanes) {
    ctx.save();
    if (lane.open) {
      // A wide soft current under a bright core, with dashes drifting
      // along it so the lane reads as moving water in a still frame.
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(87, 230, 224, 0.13)';
      ctx.lineWidth = 15;
      traceLaneCurve(ctx, state, lane);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(87, 230, 224, 0.5)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -state.time * 26;
      traceLaneCurve(ctx, state, lane);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(210, 250, 248, 0.35)';
      ctx.lineWidth = 1;
      traceLaneCurve(ctx, state, lane);
      ctx.stroke();
      // The toll rides the lane's midpoint: the price is part of the road.
      const mid = pointOnLane(state, lane, 0.5);
      setFont(ctx, 12, 700);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      shadowedText(ctx, '◆' + toll, mid.x, mid.y - 13, MAP_COLORS.goldBright);
    } else {
      ctx.strokeStyle = 'rgba(95, 125, 140, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 7]);
      traceLaneCurve(ctx, state, lane);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ----------------------------------------------------------------- course

function drawPlottedCourse(ctx, state) {
  const course = state.course;
  if (!course || !course.points || course.points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([9, 6]);
  ctx.lineDashOffset = -state.time * 18;
  ctx.beginPath();
  course.points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // A bent course wears its waypoint as a small gold diamond.
  for (const point of course.points) {
    if (!point.waypoint) continue;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = MAP_COLORS.goldBright;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  // The destination breathes: an expanding ring on the target.
  const target = course.points[course.points.length - 1];
  const pulse = (state.time * 0.9) % 1;
  ctx.strokeStyle = 'rgba(255, 217, 138, ' + (0.55 * (1 - pulse)).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 12 + pulse * 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// -------------------------------------------------------- caches and mines

function drawFuelCaches(ctx, state) {
  for (const cache of state.caches) {
    if (cache.taken) continue;
    ctx.save();
    ctx.translate(cache.x, cache.y);
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.4 + cache.x * 0.05);
    ctx.strokeStyle = 'rgba(127, 232, 176, ' + (0.35 + 0.3 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, cache.radius + 5 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    // A battery cell: the universal sign for "fuel lives here".
    ctx.strokeStyle = MAP_COLORS.good;
    ctx.lineWidth = 2;
    roundedRectPath(ctx, -8, -11, 16, 22, 3);
    ctx.stroke();
    ctx.fillStyle = MAP_COLORS.good;
    ctx.fillRect(-3.5, -15, 7, 4);
    ctx.beginPath();
    ctx.moveTo(1.5, -7);
    ctx.lineTo(-3, 1);
    ctx.lineTo(0.5, 1);
    ctx.lineTo(-1.5, 7);
    ctx.lineTo(3, -1);
    ctx.lineTo(-0.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawMineBelt(ctx, state) {
  if (!state.minesRevealed) return;
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    ctx.save();
    ctx.translate(mine.x, mine.y);
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.1 + mine.x * 0.11);
    ctx.rotate(state.time * 0.4 + mine.x * 0.02);
    ctx.fillStyle = 'rgba(255, 107, 107, ' + (0.75 + 0.25 * pulse).toFixed(3) + ')';
    ctx.beginPath();
    for (let spike = 0; spike < 8; spike++) {
      const angle = (spike / 8) * Math.PI * 2;
      const outer = spike % 2 === 0 ? mine.radius : mine.radius * 0.45;
      const px = Math.cos(angle) * outer;
      const py = Math.sin(angle) * outer;
      if (spike === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd7d7';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------- derelict and comet

function drawDerelict(ctx, state) {
  const wreck = state.derelict;
  if (!wreck) return;
  ctx.save();
  ctx.translate(wreck.x, wreck.y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = 'rgba(159, 184, 194, 0.75)';
  ctx.fillStyle = 'rgba(38, 54, 66, 0.9)';
  ctx.lineWidth = 1.6;
  // A broken hull in two pieces, drifting west of Quietus.
  ctx.beginPath();
  ctx.moveTo(-22, 4);
  ctx.lineTo(-6, -4);
  ctx.lineTo(4, 2);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-18, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(9, 6);
  ctx.lineTo(20, 1);
  ctx.lineTo(24, 7);
  ctx.lineTo(13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The bent mast, snapped at a tired angle.
  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.lineTo(-14, -17);
  ctx.lineTo(-9, -24);
  ctx.stroke();
  ctx.restore();
  // An amber beacon that still blinks for nobody.
  const blink = Math.sin(state.time * 2.2) > 0.55;
  if (blink) {
    ctx.save();
    ctx.fillStyle = '#ffb347';
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(wreck.x - 12, wreck.y - 20, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  setFont(ctx, 10, 700);
  ctx.textAlign = 'center';
  shadowedText(ctx, 'DERELICT', wreck.x, wreck.y + 24, 'rgba(143, 179, 192, 0.8)');
}

function drawComet(ctx, state) {
  const comet = state.comet;
  if (!comet) return;
  const speed = Math.sqrt(comet.vx * comet.vx + comet.vy * comet.vy) || 1;
  const tailX = comet.x - (comet.vx / speed) * 86;
  const tailY = comet.y - (comet.vy / speed) * 86;
  const tail = ctx.createLinearGradient(comet.x, comet.y, tailX, tailY);
  tail.addColorStop(0, 'rgba(220, 240, 250, 0.75)');
  tail.addColorStop(1, 'rgba(220, 240, 250, 0)');
  ctx.save();
  ctx.strokeStyle = tail;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(comet.x, comet.y);
  ctx.lineTo(tailX, tailY);
  ctx.stroke();
  ctx.fillStyle = '#f4fbff';
  ctx.shadowColor = '#bfe9ff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------ home beacon

function drawHomeBeacon(ctx, state) {
  const home = HOME_BEACON;
  const eta = frontEtaSeconds(state);
  const urgent = eta < 90;
  ctx.save();
  ctx.translate(home.x, home.y);
  // The ticked docking ring: twelve ticks the pilot lines up on final.
  ctx.strokeStyle = urgent ? MAP_COLORS.bad : 'rgba(232, 179, 106, 0.85)';
  ctx.lineWidth = 2;
  for (let tick = 0; tick < 12; tick++) {
    const angle = (tick / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 47, Math.sin(angle) * 47);
    ctx.lineTo(Math.cos(angle) * 55, Math.sin(angle) * 55);
    ctx.stroke();
  }
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = state.time * 8;
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, home.dockRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Approach chevrons once the choir is aboard: the way home, marked.
  if (state.harmonics.length >= 5) {
    ctx.strokeStyle = 'rgba(127, 232, 176, 0.8)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const cx = 66 + i * 17;
      ctx.beginPath();
      ctx.moveTo(cx + 6, -7);
      ctx.lineTo(cx - 4, 0);
      ctx.lineTo(cx + 6, 7);
      ctx.stroke();
    }
  }
  // The beacon disc itself: a small gold sun with a docking heart.
  const disc = ctx.createRadialGradient(-6, -7, 2, 0, 0, home.radius);
  disc.addColorStop(0, '#ffe9b8');
  disc.addColorStop(0.55, '#e8b36a');
  disc.addColorStop(1, '#9a6a2e');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(0, 0, home.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  const pulse = (state.time * 0.7) % 1;
  ctx.strokeStyle = 'rgba(255, 217, 138, ' + (0.4 * (1 - pulse)).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(0, 0, home.radius + 4 + pulse * 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  setFont(ctx, 14, 800);
  ctx.textAlign = 'center';
  shadowedText(ctx, 'HOME BEACON', home.x + 6, home.y - 62, MAP_COLORS.goldBright);
  if (state.harmonics.length >= 5) {
    setFont(ctx, 11, 700);
    shadowedText(ctx, 'DOCK HERE', home.x + 6, home.y + 72, MAP_COLORS.good);
  }
}

// --------------------------------------------------------- world surfaces
//
// Every site is a place, not a dot. Each kind gets its own surface
// recipe, drawn inside the disc clip with a seeded generator so the
// geography never reshuffles between frames.

function discBase(ctx, site, stops) {
  const r = site.radius;
  const base = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  for (const stop of stops) base.addColorStop(stop[0], stop[1]);
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
}

function limbShade(ctx, site, strength) {
  const r = site.radius;
  const shade = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(2, 6, 12, ' + strength + ')');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // A soft terminator on the eastern limb: the sun is west.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  const term = ctx.createLinearGradient(r * 0.25, 0, r, 0);
  term.addColorStop(0, 'rgba(2, 6, 12, 0)');
  term.addColorStop(1, 'rgba(2, 6, 12, 0.38)');
  ctx.fillStyle = term;
  ctx.fillRect(0, -r, r, r * 2);
  ctx.restore();
}

function specularGlint(ctx, site, dx, dy, scale) {
  const r = site.radius;
  ctx.save();
  ctx.translate(dx * r, dy * r);
  ctx.rotate(-0.5);
  const glint = ctx.createRadialGradient(0, 0, 0, 0, 0, r * scale);
  glint.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * scale, r * scale * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function crackLines(ctx, site, rand, count, color, width) {
  const r = site.radius;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (let i = 0; i < count; i++) {
    let px = (rand() * 2 - 1) * r * 0.8;
    let py = (rand() * 2 - 1) * r * 0.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const steps = 3 + Math.floor(rand() * 3);
    for (let step = 0; step < steps; step++) {
      px += (rand() * 2 - 1) * r * 0.34;
      py += (rand() * 2 - 1) * r * 0.3;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function paintOceanMoon(ctx, site) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  discBase(ctx, site, [[0, '#8fe3ef'], [0.5, '#39c2d7'], [1, '#16697d']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Cracked ice floes drifting on the shallows.
  ctx.fillStyle = 'rgba(235, 250, 255, 0.5)';
  for (let i = 0; i < 6; i++) {
    const fx = (rand() * 2 - 1) * r * 0.75;
    const fy = (rand() * 2 - 1) * r * 0.75;
    const fw = r * (0.22 + rand() * 0.3);
    ctx.beginPath();
    ctx.moveTo(fx - fw, fy);
    ctx.lineTo(fx - fw * 0.3, fy - fw * 0.5);
    ctx.lineTo(fx + fw * 0.7, fy - fw * 0.25);
    ctx.lineTo(fx + fw, fy + fw * 0.3);
    ctx.lineTo(fx, fy + fw * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  crackLines(ctx, site, rand, 5, 'rgba(230, 250, 255, 0.65)', 1.1);
  ctx.restore();
  specularGlint(ctx, site, -0.34, -0.38, 0.5);
  limbShade(ctx, site, 0.32);
}

function paintRingedWorld(ctx, site) {
  const r = site.radius;
  discBase(ctx, site, [[0, '#ffe9ba'], [0.55, '#f0bc6e'], [1, '#b9833a']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Cloud bands with soft shadows sleeping between them.
  const bands = [
    { y: -0.72, h: 0.2, color: 'rgba(255, 240, 205, 0.5)' },
    { y: -0.42, h: 0.26, color: 'rgba(190, 130, 55, 0.45)' },
    { y: -0.08, h: 0.3, color: 'rgba(255, 232, 180, 0.55)' },
    { y: 0.28, h: 0.24, color: 'rgba(176, 116, 44, 0.5)' },
    { y: 0.6, h: 0.22, color: 'rgba(246, 217, 160, 0.45)' },
  ];
  for (const band of bands) {
    ctx.fillStyle = band.color;
    ctx.beginPath();
    ctx.ellipse(0, band.y * r, r * 1.05, band.h * r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(90, 55, 15, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, (band.y + band.h * 0.62) * r, r * 1.05, band.h * r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The ring's own shadow, cast as a dark sash across the disc.
  ctx.save();
  ctx.rotate(-0.31);
  ctx.fillStyle = 'rgba(60, 38, 8, 0.28)';
  ctx.fillRect(-r * 1.2, -r * 0.1, r * 2.4, r * 0.17);
  ctx.restore();
  ctx.restore();
  limbShade(ctx, site, 0.4);
}

function paintBarrenWorld(ctx, site) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  discBase(ctx, site, [[0, '#d7e2e6'], [0.55, '#9fb4bc'], [1, '#5d707a']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 9; i++) {
    const cx = (rand() * 2 - 1) * r * 0.72;
    const cy = (rand() * 2 - 1) * r * 0.72;
    const cr = r * (0.1 + rand() * 0.17);
    ctx.fillStyle = 'rgba(70, 88, 98, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 248, 250, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
  limbShade(ctx, site, 0.36);
}

function paintGasGiant(ctx, site) {
  const r = site.radius;
  discBase(ctx, site, [[0, '#cfe9f7'], [0.55, '#8bc7e8'], [1, '#3d6f96']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  const bands = [
    { y: -0.66, h: 0.22, color: 'rgba(240, 230, 205, 0.55)' },
    { y: -0.36, h: 0.24, color: 'rgba(90, 140, 190, 0.5)' },
    { y: -0.04, h: 0.28, color: 'rgba(250, 240, 215, 0.6)' },
    { y: 0.3, h: 0.22, color: 'rgba(110, 165, 205, 0.5)' },
    { y: 0.62, h: 0.2, color: 'rgba(225, 235, 240, 0.45)' },
  ];
  for (const band of bands) {
    ctx.fillStyle = band.color;
    ctx.beginPath();
    ctx.ellipse(0, band.y * r, r * 1.05, band.h * r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // One patient storm, the colour of weak tea.
  ctx.fillStyle = 'rgba(232, 160, 110, 0.75)';
  ctx.beginPath();
  ctx.ellipse(r * 0.22, r * 0.24, r * 0.3, r * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  specularGlint(ctx, site, -0.3, -0.42, 0.42);
  limbShade(ctx, site, 0.38);
}

function paintVolcanicWorld(ctx, site) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  discBase(ctx, site, [[0, '#6b4632'], [0.55, '#40261a'], [1, '#1d110b']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Lava lakes glowing through the dark crust.
  for (let i = 0; i < 5; i++) {
    const lx = (rand() * 2 - 1) * r * 0.62;
    const ly = (rand() * 2 - 1) * r * 0.62;
    const lr = r * (0.16 + rand() * 0.2);
    const lake = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    lake.addColorStop(0, '#ffd98a');
    lake.addColorStop(0.45, '#ff8a5c');
    lake.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = lake;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  crackLines(ctx, site, rand, 7, 'rgba(255, 138, 92, 0.85)', 1.4);
  crackLines(ctx, site, rand, 4, 'rgba(255, 200, 120, 0.5)', 0.8);
  ctx.restore();
  limbShade(ctx, site, 0.3);
}

function paintIceMoon(ctx, site) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  discBase(ctx, site, [[0, '#f2fbff'], [0.55, '#cdeefb'], [1, '#7fb3cc']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  crackLines(ctx, site, rand, 8, 'rgba(120, 180, 210, 0.7)', 1.1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  for (let i = 0; i < 4; i++) {
    const fx = (rand() * 2 - 1) * r * 0.7;
    const fy = (rand() * 2 - 1) * r * 0.7;
    ctx.beginPath();
    ctx.ellipse(fx, fy, r * 0.3, r * 0.14, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  specularGlint(ctx, site, -0.3, -0.36, 0.45);
  limbShade(ctx, site, 0.3);
}

function paintDarkWorld(ctx, site) {
  const r = site.radius;
  discBase(ctx, site, [[0, '#7d6aa8'], [0.55, '#4c3d6e'], [1, '#211a33']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(190, 170, 230, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -r * 0.3, r * 0.85, r * 0.3, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 14, 36, 0.4)';
  ctx.beginPath();
  ctx.ellipse(r * 0.35, r * 0.35, r * 0.7, r * 0.35, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A violet rim keeps the dark world from vanishing into the dark.
  ctx.strokeStyle = 'rgba(165, 143, 208, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.7, Math.PI * 0.65, Math.PI * 1.55);
  ctx.stroke();
  limbShade(ctx, site, 0.34);
}

function paintNebulaRemnant(ctx, site, state) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.7);
  halo.addColorStop(0, 'rgba(224, 143, 214, 0.3)');
  halo.addColorStop(1, 'rgba(224, 143, 214, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  discBase(ctx, site, [[0, '#f3c6ec'], [0.55, '#c97bbd'], [1, '#6e3d72']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Slow swirl arms, turning against state time.
  ctx.strokeStyle = 'rgba(255, 235, 250, 0.5)';
  ctx.lineWidth = 2;
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    const baseAngle = arm * 2.1 + state.time * 0.05;
    for (let step = 0; step <= 20; step++) {
      const t = step / 20;
      const angle = baseAngle + t * 2.4;
      const radius = t * r * 0.92;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius * 0.82;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  for (let i = 0; i < 12; i++) {
    const sx = (rand() * 2 - 1) * r * 0.85;
    const sy = (rand() * 2 - 1) * r * 0.85;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.9 + rand() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  limbShade(ctx, site, 0.26);
}

function paintShardWorld(ctx, site) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  discBase(ctx, site, [[0, '#e2d7fb'], [0.55, '#a78fd8'], [1, '#5b478c']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Facet lines across the crystal skin.
  ctx.strokeStyle = 'rgba(240, 232, 255, 0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const fx = (rand() * 2 - 1) * r * 0.8;
    const fy = (rand() * 2 - 1) * r * 0.8;
    ctx.beginPath();
    ctx.moveTo(fx - r * 0.3, fy + r * 0.2);
    ctx.lineTo(fx, fy - r * 0.32);
    ctx.lineTo(fx + r * 0.3, fy + r * 0.18);
    ctx.stroke();
  }
  ctx.restore();
  // Spires rising from the rim: the world bristles.
  ctx.fillStyle = 'rgba(205, 188, 250, 0.9)';
  ctx.strokeStyle = 'rgba(240, 232, 255, 0.7)';
  ctx.lineWidth = 0.8;
  const spires = 9;
  for (let i = 0; i < spires; i++) {
    const angle = (i / spires) * Math.PI * 2 + 0.35;
    const height = r * (0.32 + rand() * 0.3);
    const bx = Math.cos(angle) * r * 0.92;
    const by = Math.sin(angle) * r * 0.92;
    const tipX = Math.cos(angle) * (r + height);
    const tipY = Math.sin(angle) * (r + height);
    const sideX = Math.cos(angle + Math.PI / 2) * r * 0.13;
    const sideY = Math.sin(angle + Math.PI / 2) * r * 0.13;
    ctx.beginPath();
    ctx.moveTo(bx - sideX, by - sideY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(bx + sideX, by + sideY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  limbShade(ctx, site, 0.3);
}

function paintCrystalWorld(ctx, site) {
  const rand = seededRandom(site.id);
  const r = site.radius;
  discBase(ctx, site, [[0, '#c9f7dd'], [0.55, '#6fd3a0'], [1, '#2c7a54']]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Cloud swirls over green shallows.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const cy = (rand() * 2 - 1) * r * 0.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, cy);
    ctx.bezierCurveTo(-r * 0.3, cy - r * 0.22, r * 0.25, cy + r * 0.2, r * 0.85, cy - r * 0.08);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  for (let i = 0; i < 3; i++) {
    const fx = (rand() * 2 - 1) * r * 0.6;
    const fy = (rand() * 2 - 1) * r * 0.6;
    ctx.beginPath();
    ctx.ellipse(fx, fy, r * 0.32, r * 0.13, rand() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  specularGlint(ctx, site, -0.32, -0.4, 0.44);
  limbShade(ctx, site, 0.3);
}

function paintSiteSurface(ctx, site, state) {
  switch (site.kind) {
    case 'ocean': paintOceanMoon(ctx, site); break;
    case 'ringed': paintRingedWorld(ctx, site); break;
    case 'barren': paintBarrenWorld(ctx, site); break;
    case 'gasgiant': paintGasGiant(ctx, site); break;
    case 'volcanic': paintVolcanicWorld(ctx, site); break;
    case 'ice': paintIceMoon(ctx, site); break;
    case 'dark': paintDarkWorld(ctx, site); break;
    case 'nebula': paintNebulaRemnant(ctx, site, state); break;
    case 'shard': paintShardWorld(ctx, site); break;
    case 'crystal': paintCrystalWorld(ctx, site); break;
    default: discBase(ctx, site, [[0, '#dfe9ec'], [1, '#6b8089']]); break;
  }
}

// Bellwether's ring: a tilted ellipse in two passes, back half behind
// the disc, front half crossing it, banded like the real thing.
function paintRing(ctx, site, frontHalf) {
  const r = site.radius;
  ctx.save();
  ctx.rotate(-0.31);
  ctx.scale(1, 0.42);
  const bands = [
    { radius: r * 1.62, width: r * 0.3, color: 'rgba(232, 179, 106, 0.55)' },
    { radius: r * 1.86, width: r * 0.16, color: 'rgba(255, 224, 160, 0.7)' },
    { radius: r * 2.04, width: r * 0.1, color: 'rgba(190, 140, 70, 0.6)' },
  ];
  for (const band of bands) {
    ctx.strokeStyle = band.color;
    ctx.lineWidth = band.width;
    ctx.beginPath();
    if (frontHalf) ctx.arc(0, 0, band.radius, 0, Math.PI);
    else ctx.arc(0, 0, band.radius, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------- site marks

function drawSiteToneRing(ctx, site, state) {
  const r = site.radius;
  ctx.save();
  if (site.swallowed) {
    ctx.strokeStyle = 'rgba(143, 163, 173, 0.5)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (site.recorded) {
    ctx.strokeStyle = site.toneColor;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = site.toneColor;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = site.toneColor + '88';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 6]);
    ctx.lineDashOffset = state.time * 6;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // The selected world wears corner brackets: "this one, next".
  if (state.selectedId === site.id && !site.swallowed) {
    ctx.save();
    ctx.strokeStyle = MAP_COLORS.goldBright;
    ctx.lineWidth = 2;
    const ext = r + 13;
    const arm = 9;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const corner of corners) {
      const cx = corner[0] * ext;
      const cy = corner[1] * ext;
      ctx.beginPath();
      ctx.moveTo(cx - corner[0] * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy - corner[1] * arm);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSiteLabels(ctx, site, state) {
  const r = site.radius;
  const ringLift = site.kind === 'ringed' ? r * 0.5 : 0;
  const nameBelow = site.id === 'cinderwake';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, site.kind === 'ringed' ? 19 : 15, 800);
  const nameY = nameBelow ? site.y + r + 16 : site.y - r - ringLift - 14;
  shadowedText(ctx, site.name, site.x, nameY, site.swallowed ? '#9fb4bc' : '#ffffff');
  let lineY = nameBelow ? site.y + r + 33 : site.y + r + (site.kind === 'shard' ? 22 : 13);
  if (site.swallowed) {
    setFont(ctx, 12, 800);
    shadowedText(ctx, 'SWALLOWED', site.x, lineY, MAP_COLORS.pink);
    lineY += 15;
  } else if (site.recorded) {
    setFont(ctx, 12, 700);
    shadowedText(ctx, 'TONE: ' + site.tone, site.x, lineY, site.toneColor);
    lineY += 15;
  } else if (state.selectedId === site.id || state.allTonesNamed) {
    setFont(ctx, 12, 700);
    shadowedText(ctx, 'TONE: ' + site.tone, site.x, lineY, site.toneColor);
    lineY += 15;
  }
  if (state.frontTimetableKnown && !site.swallowed) {
    setFont(ctx, 11, 700);
    shadowedText(ctx, 'NOISE ' + formatClock(siteSwallowEta(state, site)), site.x, lineY, 'rgba(255, 143, 171, 0.9)');
  }
  ctx.restore();
}

function drawSites(ctx, state) {
  for (const site of state.sites) {
    ctx.save();
    ctx.translate(site.x, site.y);
    if (site.kind === 'ringed') paintRing(ctx, site, false);
    paintSiteSurface(ctx, site, state);
    if (site.kind === 'ringed') paintRing(ctx, site, true);
    ctx.restore();
    ctx.save();
    ctx.translate(site.x, site.y);
    drawSiteToneRing(ctx, site, state);
    ctx.restore();
    if (site.swallowed) {
      // A ghost under the noise: dimmed, never quite gone.
      ctx.save();
      ctx.fillStyle = 'rgba(8, 14, 22, 0.45)';
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawSiteLabels(ctx, site, state);
  }
}

// ------------------------------------------------------------- noise front

function frontEdgeX(state, y) {
  const points = state.front.jagged;
  let best = points[0];
  for (const point of points) {
    if (Math.abs(point.y - y) < Math.abs(best.y - y)) best = point;
  }
  return state.front.x + best.offset;
}

// Two passes: the wash goes under the worlds so their labels stay
// crisp, the jagged edge and its name go over everything.
function drawDissonanceFront(ctx, state, pass) {
  const points = state.front.jagged;
  ctx.save();
  if (pass === 'wash') {
    // The swallowed east: a pink wash that deepens away from the edge.
    const wash = ctx.createLinearGradient(state.front.x - 20, 0, MAP_WIDTH, 0);
    wash.addColorStop(0, 'rgba(232, 93, 132, 0.05)');
    wash.addColorStop(0.25, 'rgba(232, 93, 132, 0.12)');
    wash.addColorStop(1, 'rgba(160, 40, 80, 0.2)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = state.front.x + point.offset;
      if (index === 0) ctx.moveTo(x, point.y);
      else ctx.lineTo(x, point.y);
    });
    ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
    ctx.lineTo(MAP_WIDTH, 0);
    ctx.closePath();
    ctx.fill();
    // Static flecks inside the noise, deterministic per row.
    const rand = seededRandom('front-static');
    ctx.fillStyle = 'rgba(255, 200, 215, 0.3)';
    for (let i = 0; i < 70; i++) {
      const fy = rand() * MAP_HEIGHT;
      const fx = frontEdgeX(state, fy) + rand() * 90;
      if (fx > MAP_WIDTH) continue;
      ctx.fillRect(fx, fy, 2 + rand() * 5, 1.4);
    }
    ctx.restore();
    return;
  }
  // The jagged edge itself, drawn twice: a glow pass and a core pass.
  for (const pass of [{ width: 6, color: 'rgba(255, 143, 171, 0.3)' }, { width: 2.4, color: '#ff8fab' }]) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = state.front.x + point.offset;
      if (index === 0) ctx.moveTo(x, point.y);
      else ctx.lineTo(x, point.y);
    });
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 143, 171, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = state.front.x + point.offset + 15;
    if (index === 0) ctx.moveTo(x, point.y);
    else ctx.lineTo(x, point.y);
  });
  ctx.stroke();
  // The quiet gap, when Quietus has bought one: a teal doorway.
  if (state.time <= state.quietGap.until) {
    const gapY = state.quietGap.y;
    ctx.fillStyle = 'rgba(87, 230, 224, 0.16)';
    ctx.fillRect(state.front.x - 8, gapY - 38, 46, 76);
    ctx.strokeStyle = MAP_COLORS.cyan;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(state.front.x - 8, gapY - 38, 46, 76);
    setFont(ctx, 10, 800);
    ctx.textAlign = 'center';
    shadowedText(ctx, 'QUIET GAP', state.front.x + 15, gapY - 48, MAP_COLORS.cyan);
  }
  // The wall names itself, written up its own length.
  ctx.save();
  ctx.translate(clamp(state.front.x - 16, 24, MAP_WIDTH - 10), MAP_HEIGHT / 2);
  ctx.rotate(-Math.PI / 2);
  setFont(ctx, 13, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  shadowedText(ctx, 'NOISE FRONT — THE DISSONANCE', 0, 0, MAP_COLORS.pink);
  ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------ scan answer

function drawScanAnswer(ctx, state) {
  const ship = state.ship;
  // The scan-range ring around the ship while a target is chosen: the
  // pilot can see the ear's reach before spending the fuel.
  const selected = state.selectedId ? findSiteById(state.sites, state.selectedId) : null;
  if (selected && !selected.recorded && !selected.swallowed && !state.scan.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(87, 230, 224, 0.14)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scanRange(state), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (!state.scan.active) return;
  const site = findSiteById(state.sites, state.scan.siteId);
  if (!site) return;
  const percent = scanProgressPercent(state);
  ctx.save();
  // Four pulse rings expanding from the ship to a 112 px reach.
  for (let i = 0; i < 4; i++) {
    const reach = (state.scan.pulsePhase * 46 + i * 28) % 112;
    const alpha = 0.5 * (1 - reach / 112);
    ctx.strokeStyle = 'rgba(87, 230, 224, ' + alpha.toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 14 + reach, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The dashed answer beam, ship to world, with five waveform ticks
  // riding it — the world is talking back.
  ctx.strokeStyle = 'rgba(150, 245, 240, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -state.time * 30;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.strokeStyle = 'rgba(150, 245, 240, 0.9)';
  ctx.lineWidth = 2;
  for (let tick = 0; tick < 5; tick++) {
    const t = 0.22 + tick * 0.14;
    const wave = Math.sin(state.time * 9 + tick * 1.7) * 7;
    const cx = ship.x + dx * t;
    const cy = ship.y + dy * t;
    ctx.beginPath();
    ctx.moveTo(cx - nx * (4 + Math.abs(wave)), cy - ny * (4 + Math.abs(wave)));
    ctx.lineTo(cx + nx * (4 + Math.abs(wave)), cy + ny * (4 + Math.abs(wave)));
    ctx.stroke();
  }
  // Three response rings standing off the disc.
  for (const offset of [18, 34, 52]) {
    ctx.strokeStyle = site.toneColor + '99';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + offset, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The progress arc: an 8 px stroke at radius + 15.
  ctx.strokeStyle = 'rgba(87, 230, 224, 0.25)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = MAP_COLORS.cyan;
  ctx.shadowColor = MAP_COLORS.cyan;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 15, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // The percentage, big enough to read at thumbnail scale.
  const labelX = clamp(site.x + site.radius + 62, 70, MAP_WIDTH - 60);
  const labelY = clamp(site.y - 8, 40, MAP_HEIGHT - 40);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, 32, 800);
  shadowedText(ctx, percent + '%', labelX, labelY, MAP_COLORS.cyan);
  setFont(ctx, 11, 800);
  shadowedText(ctx, 'SCANNING', labelX, labelY + 24, MAP_COLORS.cyan);
  ctx.restore();
}

// --------------------------------------------------------- discovery burst

function drawDiscoveryBurst(ctx, state) {
  const burst = state.burst;
  if (!burst) return;
  const age = burst.frozenAge === undefined ? state.time - burst.startedAt : burst.frozenAge;
  if (age < 0 || age > 1.4) return;
  const rand = seededRandom('burst-' + burst.seed);
  const fade = clamp(1 - age / 1.4, 0, 1);
  ctx.save();
  ctx.translate(burst.x, burst.y);
  // Six rings rolling outward to radius + 126.
  for (let i = 0; i < 6; i++) {
    const radius = 18 + i * 20 + age * 46;
    ctx.strokeStyle = 'rgba(255, 224, 160, ' + (0.5 * fade * (1 - i / 7)).toFixed(3) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Eighteen spokes, the harmonic striking outward.
  ctx.strokeStyle = 'rgba(255, 240, 200, ' + (0.55 * fade).toFixed(3) + ')';
  ctx.lineWidth = 1.6;
  for (let spoke = 0; spoke < 18; spoke++) {
    const angle = (spoke / 18) * Math.PI * 2 + 0.12;
    const inner = 26 + age * 30;
    const outer = inner + 34 + (spoke % 3) * 12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }
  // Five harmonic glyph petals in the tone's own colour.
  ctx.fillStyle = burst.color || MAP_COLORS.gold;
  for (let petal = 0; petal < 5; petal++) {
    const angle = (petal / 5) * Math.PI * 2 + age * 0.7;
    const px = Math.cos(angle) * (30 + age * 26);
    const py = Math.sin(angle) * (30 + age * 26);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle + Math.PI / 2);
    ctx.globalAlpha = 0.75 * fade;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // Sixty-four sparks in four shells, out to 168 px.
  for (let spark = 0; spark < 64; spark++) {
    const angle = rand() * Math.PI * 2;
    const shell = spark % 4;
    const reach = (34 + shell * 34 + rand() * 22) * (0.35 + age * 0.75);
    const sx = Math.cos(angle) * reach;
    const sy = Math.sin(angle) * reach;
    ctx.fillStyle = spark % 3 === 0 ? '#fff6dd' : (burst.color || MAP_COLORS.goldBright);
    ctx.globalAlpha = fade * (0.5 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --------------------------------------------------------------- the ship
//
// MOTH is drawn large on purpose: a 114 px hull with a 96 px moth
// wingspan, a three-layer boost plume reaching 134 px from the centre,
// ten speed streaks along the velocity vector and a 16 px curved drift
// wake. In a still frame the nose, the trail curve and the lane current
// must read as one motion — that is the feel evidence.

function drawDriftTrail(ctx, state) {
  const trail = state.trail;
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < trail.length; i++) {
      const t = i / (trail.length - 1);
      const width = pass === 0 ? 2 + t * 14 : 1 + t * 5;
      const alpha = pass === 0 ? 0.1 + t * 0.26 : 0.16 + t * 0.44;
      ctx.strokeStyle = 'rgba(170, 240, 245, ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpeedStreaks(ctx, state) {
  const ship = state.ship;
  const speed = shipSpeed(ship);
  if (speed < 55) return;
  const ux = ship.vx / speed;
  const uy = ship.vy / speed;
  const nx = -uy;
  const ny = ux;
  const rand = seededRandom('streaks');
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const side = (rand() * 2 - 1) * 44;
    const back = 26 + rand() * 70;
    const length = (38 + rand() * 93) * clamp(speed / 178, 0.4, 1.05);
    const sx = ship.x - ux * back + nx * side;
    const sy = ship.y - uy * back + ny * side;
    ctx.strokeStyle = 'rgba(210, 248, 250, ' + (0.32 + rand() * 0.42).toFixed(3) + ')';
    ctx.lineWidth = 1.9 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - ux * length, sy - uy * length);
    ctx.stroke();
  }
  // The velocity tick: a short bright barb trailing the motion.
  ctx.strokeStyle = 'rgba(255, 246, 221, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(ship.x - ux * 62, ship.y - uy * 62);
  ctx.lineTo(ship.x - ux * 135, ship.y - uy * 135);
  ctx.stroke();
  ctx.restore();
}

function drawBoostPlume(ctx, state) {
  const ship = state.ship;
  const speed = shipSpeed(ship);
  const burning = ship.thrusting || speed > 150;
  if (!burning) return;
  const flicker = 0.92 + 0.08 * Math.sin(state.time * 31);
  const layers = [
    { length: 134, width: 35, color: 'rgba(255, 122, 61, 0.62)' },
    { length: 108, width: 22, color: 'rgba(255, 179, 71, 0.82)' },
    { length: 76, width: 12, color: 'rgba(255, 243, 196, 0.97)' },
  ];
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.thrusting ? ship.thrustAngle : ship.angle);
  for (const layer of layers) {
    const reach = layer.length * flicker;
    const flame = ctx.createLinearGradient(-42, 0, -reach, 0);
    flame.addColorStop(0, layer.color);
    flame.addColorStop(1, 'rgba(255, 122, 61, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-46, -layer.width / 2);
    ctx.quadraticCurveTo(-reach * 0.62, -layer.width * 0.32, -reach, 0);
    ctx.quadraticCurveTo(-reach * 0.62, layer.width * 0.32, -46, layer.width / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 250, 230, 0.95)';
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(-40, 0, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMothShip(ctx, state) {
  const ship = state.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Moth wings first: two broad sails with vein lines and gold spots.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, -30, side * 48);
    wing.addColorStop(0, 'rgba(220, 248, 250, 0.92)');
    wing.addColorStop(1, 'rgba(110, 190, 210, 0.55)');
    ctx.fillStyle = wing;
    ctx.strokeStyle = 'rgba(30, 70, 85, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(18, side * 5);
    ctx.quadraticCurveTo(-2, side * 40, -42, side * 52);
    ctx.quadraticCurveTo(-56, side * 40, -48, side * 22);
    ctx.quadraticCurveTo(-28, side * 8, -8, side * 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40, 90, 105, 0.5)';
    ctx.lineWidth = 1;
    for (let vein = 0; vein < 3; vein++) {
      ctx.beginPath();
      ctx.moveTo(8, side * 6);
      ctx.quadraticCurveTo(-14 - vein * 8, side * (20 + vein * 7), -36 - vein * 3, side * (42 - vein * 5));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(232, 179, 106, 0.85)';
    ctx.beginPath();
    ctx.arc(-26, side * 30, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-14, side * 18, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // The hull: 114 px nose to stern, silver-cyan with a dark keel line.
  const hull = ctx.createLinearGradient(0, -12, 0, 12);
  hull.addColorStop(0, '#e8f8fa');
  hull.addColorStop(0.45, '#a8d4de');
  hull.addColorStop(1, '#4d7d8f');
  ctx.fillStyle = hull;
  ctx.strokeStyle = '#17323e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(57, 0);
  ctx.quadraticCurveTo(34, -10, 6, -11);
  ctx.quadraticCurveTo(-30, -10, -50, -5);
  ctx.lineTo(-57, -2);
  ctx.lineTo(-57, 2);
  ctx.lineTo(-50, 5);
  ctx.quadraticCurveTo(-30, 10, 6, 11);
  ctx.quadraticCurveTo(34, 10, 57, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(23, 50, 62, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.quadraticCurveTo(10, -3, -46, 0);
  ctx.stroke();
  // Tail fins and the engine throat.
  ctx.fillStyle = '#7fb6c4';
  ctx.beginPath();
  ctx.moveTo(-44, -4);
  ctx.lineTo(-58, -13);
  ctx.lineTo(-54, -2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-44, 4);
  ctx.lineTo(-58, 13);
  ctx.lineTo(-54, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c4c5a';
  ctx.fillRect(-58, -3.4, 5, 6.8);
  // The cockpit: a cyan eye, always lit.
  ctx.fillStyle = MAP_COLORS.cyan;
  ctx.shadowColor = MAP_COLORS.cyan;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.ellipse(30, 0, 13, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(35, -1.4, 5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Survey antennae, swept back like a moth's.
  ctx.strokeStyle = 'rgba(220, 248, 250, 0.8)';
  ctx.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(44, side * 3);
    ctx.quadraticCurveTo(30, side * 12, 14, side * 15);
    ctx.stroke();
  }
  ctx.restore();
  drawShipNameTag(ctx, state);
}

function drawShipNameTag(ctx, state) {
  const ship = state.ship;
  ctx.save();
  setFont(ctx, 14, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.slimCover) {
    // On the cover the tag parks in the clean west, clear of the focal
    // pair, the derelict and every pill.
    shadowedText(ctx, 'MOTH', 142, 302, MAP_COLORS.cyan);
    ctx.fillStyle = MAP_COLORS.cyan;
    ctx.beginPath();
    ctx.arc(176, 302, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (ship.x < 240) {
    // On final approach the tag steps north-east, clear of the beacon's
    // own DOCK HERE marker.
    shadowedText(ctx, 'MOTH', clamp(ship.x + 80, 46, MAP_WIDTH - 46), clamp(ship.y - 58, 30, MAP_HEIGHT - 30), MAP_COLORS.cyan);
  } else {
    const tagX = clamp(ship.x - 70, 46, MAP_WIDTH - 46);
    const tagY = clamp(ship.y + 58, 30, MAP_HEIGHT - 30);
    shadowedText(ctx, 'MOTH', tagX, tagY, MAP_COLORS.cyan);
  }
  ctx.restore();
}

// --------------------------------------------------------- contract marks

function drawContractMarkers(ctx, state) {
  const board = state.contracts;
  if (!board) return;
  for (const contract of board.slots) {
    if (contract.status !== 'active') continue;
    let target = null;
    if (contract.kind === 'deliver') target = findSiteById(state.sites, contract.targetId);
    if (contract.kind === 'race') target = findSiteById(state.sites, contract.siteId);
    if (!target || target.swallowed) continue;
    const mx = target.x + target.radius + 17;
    const my = target.y - target.radius - 6;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = MAP_COLORS.gold;
    ctx.strokeStyle = '#7a5216';
    ctx.lineWidth = 1.2;
    const pulse = 9 + Math.sin(state.time * 3) * 1;
    ctx.fillRect(-pulse / 2, -pulse / 2, pulse, pulse);
    ctx.strokeRect(-pulse / 2, -pulse / 2, pulse, pulse);
    ctx.restore();
    if (!state.slimCover) {
      const reward = '◆' + contract.reward.salvage +
        (contract.reward.fuel ? ' +' + contract.reward.fuel + 'F' : '') +
        (contract.reward.hull ? ' +' + contract.reward.hull + 'H' : '');
      setFont(ctx, 11, 800);
      ctx.textAlign = 'left';
      shadowedText(ctx, reward, mx + 9, my + 1, MAP_COLORS.goldBright);
    }
  }
}

// ------------------------------------------------------------ chart pills

function courseWasText(course) {
  if (!course || course.wasFuel === undefined || course.wasFuel === null) return '';
  if (course.wasFuel === course.fuelEstimate) return '';
  return ' (WAS ' + course.wasFuel + ')';
}

function drawCoursePill(ctx, state) {
  const course = state.course;
  if (!course || !course.points || course.points.length < 2) return;
  const ship = state.ship;
  const target = course.points[course.points.length - 1];
  const toll = course.toll || 0;
  if (state.slimCover) {
    // One line, below the focal pair, clear of hull and banner.
    const text = 'COURSE ≈' + course.fuelEstimate + ' FUEL' + courseWasText(course) +
      (toll ? ' · TOLL ◆' + toll : '');
    const cx = (ship.x + target.x) / 2 - 40;
    const cy = Math.max(ship.y, target.y) + 72;
    drawChartPill(ctx, cx, cy, [{ text, size: 15.5, color: MAP_COLORS.goldBright }], { stroke: MAP_COLORS.gold });
    return;
  }
  const bent = course.points.some((point) => point.waypoint);
  const lines = [
    { text: 'COURSE ≈' + course.fuelEstimate + ' FUEL' + courseWasText(course), size: 17.5, color: MAP_COLORS.goldBright },
  ];
  const second = [];
  if (toll) second.push('TOLL ◆' + toll);
  if (bent) second.push('BENDS AROUND MINES');
  if (course.targetId === 'home') second.push('DOCK AT HOME');
  if (second.length) lines.push({ text: second.join(' · '), size: 13, color: MAP_COLORS.ink });
  const mid = course.points[Math.floor(course.points.length / 2)];
  let cx = clamp((ship.x + target.x) / 2 + 18, 130, MAP_WIDTH - 130);
  let cy = clamp(Math.max(ship.y, target.y, mid.y) + 100, 120, MAP_HEIGHT - 40);
  if (course.targetId === 'home') {
    // The home price parks south-west of the ship, clear of the lane
    // pill riding astern and of the southern worlds.
    cx = clamp(ship.x - 264, 175, MAP_WIDTH - 175);
    cy = clamp(ship.y + 104, 120, MAP_HEIGHT - 40);
  }
  drawChartPill(ctx, cx, cy, lines, { stroke: MAP_COLORS.gold });
}

function drawLanePill(ctx, state) {
  const ship = state.ship;
  const riding = state.laneProximity < 22;
  if (!riding) return;
  const toll = laneToll(state);
  if (state.slimCover) {
    const text = 'RIDING LANE · ½ BURN · ◆' + toll;
    drawChartPill(ctx, ship.x - 8, ship.y + 62, [{ text, size: 12.5, color: MAP_COLORS.cyan }], { stroke: MAP_COLORS.cyanDeep });
    return;
  }
  const speed = Math.round(shipSpeed(ship));
  drawChartPill(ctx, ship.x + 70, ship.y + 58, [
    { text: 'RIDING LANE · ½ BURN · ◆' + toll, size: 14, color: MAP_COLORS.cyan },
    { text: speed + ' PX/S', size: 11.5, color: MAP_COLORS.ink },
  ], { stroke: MAP_COLORS.cyanDeep });
}

function drawCachePills(ctx, state) {
  const quotes = marketQuotes(state);
  const open = state.caches.filter((cache) => !cache.taken);
  open.forEach((cache, index) => {
    if (state.slimCover && index > 0) return;
    const text = state.slimCover
      ? 'CACHE +' + quotes.cache.now + ' (WAS +' + quotes.cache.was + ')'
      : 'CACHE +' + cacheYield(state) + 'F';
    drawChartPill(
      ctx,
      cache.x,
      cache.y - 38,
      [{ text, size: state.slimCover ? 13 : 12.5, color: MAP_COLORS.good }],
      { stroke: 'rgba(127, 232, 176, 0.7)' }
    );
  });
}

function drawEventChips(ctx, state) {
  if (state.slimCover) return;
  for (const chip of state.chips || []) {
    const toneColor = chip.tone === 'bad' ? MAP_COLORS.bad
      : chip.tone === 'pink' ? MAP_COLORS.pink
      : chip.tone === 'good' ? MAP_COLORS.good
      : chip.tone === 'cyan' ? MAP_COLORS.cyan
      : MAP_COLORS.goldBright;
    drawChartPill(ctx, chip.x, chip.y, [{ text: chip.text, size: chip.size || 17, color: toneColor }], {
      stroke: toneColor,
      fill: 'rgba(6, 20, 30, 0.92)',
      padX: 16,
      padY: 8,
    });
  }
  // A live low-fuel chip follows the tanks, not the staging.
  if (state.fuel <= 10 && state.mode === 'playing') {
    drawChartPill(ctx, state.ship.x + 66, state.ship.y - 80, [
      { text: 'FUEL ' + Math.ceil(state.fuel) + ' — DOCK NOW', size: 15, color: MAP_COLORS.bad },
    ], { stroke: MAP_COLORS.bad, fill: 'rgba(40, 8, 12, 0.92)' });
  }
}

// ----------------------------------------------------------------- banner

function drawBanner(ctx, state) {
  const banner = state.banner;
  if (!banner) return;
  if (!state.frozen && state.time > banner.until) return;
  const toneColor = banner.tone === 'bad' ? MAP_COLORS.bad
    : banner.tone === 'gold' ? MAP_COLORS.goldBright
    : MAP_COLORS.cyan;
  ctx.save();
  setFont(ctx, 31, 800);
  const titleWidth = ctx.measureText(banner.title).width;
  setFont(ctx, 15, 600);
  const subWidth = banner.sub ? ctx.measureText(banner.sub).width : 0;
  const w = clamp(Math.max(titleWidth, subWidth) + 56, 380, 780);
  const h = banner.sub ? 74 : 56;
  const x = clamp(360 - w / 2, 8, MAP_WIDTH - w - 8);
  const y = 12;
  roundedRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(4, 16, 24, 0.88)';
  ctx.fill();
  ctx.strokeStyle = toneColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, 31, 800);
  ctx.fillStyle = toneColor;
  ctx.fillText(banner.title, x + w / 2, y + (banner.sub ? 24 : h / 2));
  if (banner.sub) {
    setFont(ctx, 15, 600);
    ctx.fillStyle = MAP_COLORS.ink;
    ctx.fillText(banner.sub, x + w / 2, y + 54);
  }
  ctx.restore();
}

// --------------------------------------------------------------- vignettes

function drawPressureVignettes(ctx, state) {
  ctx.save();
  if (state.fuel <= 10 && state.mode === 'playing') {
    const edge = ctx.createRadialGradient(450, 360, 300, 450, 360, 640);
    edge.addColorStop(0, 'rgba(255, 60, 60, 0)');
    edge.addColorStop(1, 'rgba(255, 60, 60, 0.17)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  }
  const eta = frontEtaSeconds(state);
  if (eta < 90 && state.mode === 'playing') {
    const edge = ctx.createLinearGradient(MAP_WIDTH - 190, 0, MAP_WIDTH, 0);
    edge.addColorStop(0, 'rgba(232, 93, 132, 0)');
    edge.addColorStop(1, 'rgba(232, 93, 132, 0.2)');
    ctx.fillStyle = edge;
    ctx.fillRect(MAP_WIDTH - 190, 0, 190, MAP_HEIGHT);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays

export function drawTitleOverlay(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 15, 0.62)';
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  const cx = MAP_WIDTH / 2;
  ctx.textAlign = 'center';
  setFont(ctx, 54, 800);
  shadowedText(ctx, 'THE QUIET CHOIR', cx, 196, MAP_COLORS.cyan);
  setFont(ctx, 17, 600);
  shadowedText(ctx, 'Ten silent worlds. Five harmonics. One wall of noise.', cx, 232, MAP_COLORS.ink);
  setFont(ctx, 15, 600);
  shadowedText(ctx, 'Record 5 harmonics and dock at the Home Beacon before the Dissonance swallows it.', cx, 268, MAP_COLORS.muted);
  const lines = [
    'WASD / ARROWS — thrust (drift is free)',
    'CLICK a world or TAB — plot a priced course',
    'SPACE — scan inside the cyan ring',
    'Contracts pay salvage · the market reprices · the Choirworks fits upgrades',
    'R — restart · M — mute',
  ];
  setFont(ctx, 14.5, 600);
  lines.forEach((line, index) => {
    shadowedText(ctx, line, cx, 322 + index * 27, index === 3 ? MAP_COLORS.goldBright : MAP_COLORS.ink);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = pulse;
  setFont(ctx, 19, 800);
  shadowedText(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', cx, 512, MAP_COLORS.good);
  ctx.restore();
}

export function drawEndOverlay(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 15, 0.66)';
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  const cx = MAP_WIDTH / 2;
  ctx.textAlign = 'center';
  if (state.mode === 'won') {
    setFont(ctx, 46, 800);
    shadowedText(ctx, 'THE CHOIR IS WHOLE', cx, 240, MAP_COLORS.good);
    setFont(ctx, 17, 600);
    shadowedText(ctx, 'Five harmonics aboard and home before the noise.', cx, 282, MAP_COLORS.ink);
  } else {
    setFont(ctx, 46, 800);
    shadowedText(ctx, 'THE SURVEY IS LOST', cx, 240, MAP_COLORS.bad);
    setFont(ctx, 17, 600);
    shadowedText(ctx, state.loseReason || 'The Dissonance took the beacon.', cx, 282, MAP_COLORS.ink);
  }
  setFont(ctx, 15, 600);
  const stats = 'Harmonics ' + state.harmonics.length + '/5 · Salvage ◆' + state.salvage +
    ' · Time ' + formatClock(state.time) + ' · Contracts done ' + state.contracts.done;
  shadowedText(ctx, stats, cx, 326, MAP_COLORS.goldBright);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = pulse;
  setFont(ctx, 18, 800);
  shadowedText(ctx, 'PRESS R OR CLICK TO FLY AGAIN', cx, 386, MAP_COLORS.cyan);
  ctx.restore();
}

// -------------------------------------------------------------- entry point

export function drawStarMap(ctx, state) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  ctx.clip();
  drawDeepSpace(ctx, state);
  drawEchoLanes(ctx, state);
  drawPlottedCourse(ctx, state);
  drawFuelCaches(ctx, state);
  drawMineBelt(ctx, state);
  drawDerelict(ctx, state);
  drawComet(ctx, state);
  drawHomeBeacon(ctx, state);
  drawDissonanceFront(ctx, state, 'wash');
  drawSites(ctx, state);
  drawDissonanceFront(ctx, state, 'edge');
  drawScanAnswer(ctx, state);
  drawDiscoveryBurst(ctx, state);
  drawDriftTrail(ctx, state);
  drawSpeedStreaks(ctx, state);
  drawBoostPlume(ctx, state);
  drawMothShip(ctx, state);
  drawContractMarkers(ctx, state);
  drawCachePills(ctx, state);
  drawLanePill(ctx, state);
  drawCoursePill(ctx, state);
  drawEventChips(ctx, state);
  drawBanner(ctx, state);
  drawPressureVignettes(ctx, state);
  ctx.restore();
  // The chart's eastern seam against the console.
  ctx.save();
  ctx.strokeStyle = MAP_COLORS.panelLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MAP_WIDTH, 0);
  ctx.lineTo(MAP_WIDTH, MAP_HEIGHT);
  ctx.stroke();
  ctx.restore();
}
