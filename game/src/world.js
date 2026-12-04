// Starfall Survey — the sector: everything placed from one seed.
// A sector holds six survey planets, one refuel station, three anomalies,
// an asteroid belt, background stars and nebulae. Positions are chosen so
// no two bodies overlap and the station sits near the middle of the map.
import { ANOMALIES, CONFIG, PLANETS, STATION } from './config.js';
import { makeRandom } from './random.js';

const MARGIN = 130; // keep bodies this far from the sector edge
const MIN_GAP = 260; // minimum centre distance between two bodies

function farEnough(x, y, placed, radius) {
  for (const b of placed) {
    const dx = x - b.x;
    const dy = y - b.y;
    const need = Math.max(MIN_GAP, radius + b.radius + 90);
    if (dx * dx + dy * dy < need * need) return false;
  }
  return true;
}

function scatter(rng, placed, radius) {
  for (let tries = 0; tries < 400; tries++) {
    const x = rng.range(MARGIN, CONFIG.worldW - MARGIN);
    const y = rng.range(MARGIN, CONFIG.worldH - MARGIN);
    if (farEnough(x, y, placed, radius)) return { x, y };
  }
  // Extremely unlikely fallback: take the last try anyway.
  return {
    x: rng.range(MARGIN, CONFIG.worldW - MARGIN),
    y: rng.range(MARGIN, CONFIG.worldH - MARGIN),
  };
}

/** Build one sector from a seed. Deterministic: same seed, same sector. */
export function buildSector(seed) {
  const rng = makeRandom(seed);
  const placed = [];

  // The station goes near the centre so refuelling is never far away.
  const station = {
    ...STATION,
    x: CONFIG.worldW / 2 + rng.range(-160, 160),
    y: CONFIG.worldH / 2 + rng.range(-120, 120),
    surveyed: false,
  };
  placed.push(station);

  const planets = PLANETS.map((def) => {
    const spot = scatter(rng, placed, def.radius);
    const body = { ...def, x: spot.x, y: spot.y, surveyed: false };
    placed.push(body);
    return body;
  });

  const anomalies = ANOMALIES.map((def) => {
    const spot = scatter(rng, placed, 26);
    const body = { ...def, x: spot.x, y: spot.y, radius: 22, surveyed: false };
    placed.push(body);
    return body;
  });

  // One asteroid belt: a loose ring of rocks around a random empty point.
  const belt = {
    x: rng.range(500, CONFIG.worldW - 500),
    y: rng.range(400, CONFIG.worldH - 400),
    radius: rng.range(260, 380),
  };
  const asteroids = [];
  for (let i = 0; i < 46; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = belt.radius + rng.range(-70, 70);
    asteroids.push({
      x: belt.x + Math.cos(a) * r,
      y: belt.y + Math.sin(a) * r * 0.82,
      radius: rng.range(7, 18),
      spin: rng.range(-0.6, 0.6),
      angle: rng.range(0, Math.PI * 2),
      shade: rng.int(90, 150),
    });
  }

  // Background stars (three depths) and soft nebula clouds.
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: rng.range(0, CONFIG.worldW),
      y: rng.range(0, CONFIG.worldH),
      r: rng.range(0.6, 2.1),
      depth: rng.pick([0.35, 0.6, 1]),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }
  const nebulae = [];
  const nebulaColors = ['#2b3a6e', '#4a2b5e', '#1e4a4a', '#5e2b3a'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng.range(0, CONFIG.worldW),
      y: rng.range(0, CONFIG.worldH),
      r: rng.range(220, 460),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // The ship starts beside the station, nose pointing at the nearest planet.
  const nearest = planets
    .map((p) => ({ p, d: (p.x - station.x) ** 2 + (p.y - station.y) ** 2 }))
    .sort((a, b) => a.d - b.d)[0].p;
  const start = {
    x: station.x + 120,
    y: station.y + 60,
    angle: Math.atan2(nearest.y - (station.y + 60), nearest.x - (station.x + 120)),
  };

  return { seed, station, planets, anomalies, asteroids, stars, nebulae, start };
}

/** All bodies worth scanning: planets first, then anomalies. */
export function scanTargets(sector) {
  return [...sector.planets, ...sector.anomalies];
}

/** How many of the six planets are surveyed. */
export function planetsSurveyed(sector) {
  return sector.planets.filter((p) => p.surveyed).length;
}
