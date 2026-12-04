// Starfall Survey — the game itself: loop, physics, scanning, screens.
// One state machine (title / playing / paused / win / over) drives the
// render pass. The same file also serves the screenshot shots: ?shot=start,
// ?shot=play, ?shot=survey or ?shot=end renders one frozen, deterministic
// state of the game, so the screenshots are real renders of this code.
import { CONFIG } from './config.js';
import { buildSector, planetsSurveyed, scanTargets } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './render.js';
import { seedFromString } from './random.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.viewW;
canvas.height = CONFIG.viewH;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedText = params.get('seed') || '1';
const seed = /^\d+$/.test(seedText) ? Number(seedText) >>> 0 : seedFromString(seedText);

const input = createInput(canvas);
const audio = createAudio();
const sector = buildSector(seed);

// --- run state -------------------------------------------------------------
const game = {
  state: 'title',
  sector,
  ship: { x: sector.start.x, y: sector.start.y, vx: 0, vy: 0, angle: sector.start.angle, thrusting: false, invuln: 0 },
  cam: { x: 0, y: 0 },
  fuel: CONFIG.fuelMax,
  hull: CONFIG.hullMax,
  data: 0,
  timeLeft: CONFIG.timeLimit,
  score: 0,
  log: [],
  hint: '',
  scanTarget: null,
  scanProgress: 0,
  waypoint: null,
  overReason: null,
  time: 0,
  muted: false,
};

function resetRun() {
  const fresh = buildSector(seed);
  game.sector = fresh;
  game.ship = { x: fresh.start.x, y: fresh.start.y, vx: 0, vy: 0, angle: fresh.start.angle, thrusting: false, invuln: 0 };
  game.fuel = CONFIG.fuelMax;
  game.hull = CONFIG.hullMax;
  game.data = 0;
  game.timeLeft = CONFIG.timeLimit;
  game.score = 0;
  game.log = [];
  game.scanTarget = null;
  game.scanProgress = 0;
  game.waypoint = null;
  game.overReason = null;
  game.state = 'playing';
  audio.unlock();
}

function finalScore() {
  return game.data + Math.max(0, Math.ceil(game.timeLeft)) * 2 + Math.round(game.hull);
}

function endRun(reason) {
  game.state = 'over';
  game.overReason = reason;
  game.score = finalScore();
  audio.stopThrust();
  audio.lose();
}

function winRun() {
  game.state = 'win';
  game.score = finalScore();
  audio.stopThrust();
  audio.win();
}

function setStatus(text) {
  if (statusEl.textContent !== text) statusEl.textContent = text;
}

// --- screenshot shots -------------------------------------------------------
// Each shot builds one frozen state and renders it. The clock is stopped, so
// every frame of a shot looks identical.
function applyShot(name) {
  game.time = 0;
  if (name === 'start') {
    game.state = 'title';
    // Frame the ringed giant behind the title panel: it is the most
    // photogenic body in the sector.
    const halo = game.sector.planets.find((p) => p.key === 'halo');
    game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, halo.x - 640));
    game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, halo.y - 560));
    return;
  }
  game.state = 'playing';
  const planets = game.sector.planets;
  const byKey = (key) => planets.find((p) => p.key === key);
  const logEntry = (body) => ({ name: body.name, data: body.data, blurb: body.blurb, color: body.color });
  if (name === 'play') {
    // Mid-run: three planets surveyed, ship closing on the ringed giant.
    for (const key of ['ember', 'tide', 'verdant']) {
      const p = byKey(key);
      p.surveyed = true;
      game.log.push(logEntry(p));
    }
    game.data = 370;
    game.fuel = 72;
    game.hull = 88;
    game.timeLeft = 214;
    const halo = byKey('halo');
    game.ship.x = halo.x - 140;
    game.ship.y = halo.y + 110;
    game.ship.angle = Math.atan2(halo.y - game.ship.y, halo.x - game.ship.x);
    game.ship.thrusting = true; // engine flame visible in the cover shot
    game.hint = 'Press SPACE to scan Halo';
  } else if (name === 'survey') {
    // A scan in progress on the Signal, five discoveries already logged.
    for (const key of ['ember', 'tide', 'halo', 'verdant']) {
      const p = byKey(key);
      p.surveyed = true;
      game.log.push(logEntry(p));
    }
    const derelict = game.sector.anomalies[0];
    derelict.surveyed = true;
    game.log.push(logEntry(derelict));
    game.data = 600;
    game.fuel = 54;
    game.hull = 76;
    game.timeLeft = 148;
    const signal = game.sector.anomalies[2];
    game.ship.x = signal.x - 120;
    game.ship.y = signal.y + 70;
    game.ship.angle = Math.atan2(signal.y - game.ship.y, signal.x - game.ship.x);
    game.scanTarget = signal;
    game.scanProgress = 0.55;
    game.hint = 'Scanning The Signal…';
  } else if (name === 'end') {
    // The win screen: every planet surveyed.
    for (const p of planets) {
      p.surveyed = true;
      game.log.push(logEntry(p));
    }
    for (const a of game.sector.anomalies) {
      a.surveyed = true;
      game.log.push(logEntry(a));
    }
    game.data = 980;
    game.fuel = 61;
    game.hull = 82;
    game.timeLeft = 96;
    game.score = finalScore();
    game.state = 'win';
  }
  centreCamera();
  if (name === 'play') {
    // Comet Vessa lands dead-centre on the DATA bar at the default framing
    // (screen ~886, 21, glow radius 40); drop the camera 80px so its glow
    // clears the bar. Staging only — live play re-centres every frame.
    game.cam.y = Math.max(0, game.cam.y - 80);
  }
}

function centreCamera() {
  game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, game.ship.x - CONFIG.viewW / 2));
  game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, game.ship.y - CONFIG.viewH / 2));
}

// --- per-frame update -------------------------------------------------------
function nearestScannable() {
  let best = null;
  let bestD = CONFIG.scanRange;
  for (const t of scanTargets(game.sector)) {
    if (t.surveyed) continue;
    const dx = t.x - game.ship.x;
    const dy = t.y - game.ship.y;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function update(dt) {
  const ship = game.ship;

  if (game.state === 'playing') {
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      endRun('time');
      return;
    }
  }
  if (game.state !== 'playing') return;

  // Steering.
  const left = input.held('KeyA', 'ArrowLeft');
  const right = input.held('KeyD', 'ArrowRight');
  if (left) ship.angle -= CONFIG.turnRate * dt;
  if (right) ship.angle += CONFIG.turnRate * dt;

  // Waypoint autopilot: a click sets a point; the ship turns to it and
  // burns gently. Any manual thrust key cancels it.
  const click = input.takeClick();
  if (click) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CONFIG.viewW / rect.width;
    const scaleY = CONFIG.viewH / rect.height;
    game.waypoint = {
      x: click.x * scaleX + game.cam.x,
      y: click.y * scaleY + game.cam.y,
    };
    audio.unlock();
  }
  const manual = input.held('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown');
  if (manual) game.waypoint = null;

  let thrusting = false;
  if (input.held('KeyW', 'ArrowUp') && game.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrust * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrust * dt;
    game.fuel = Math.max(0, game.fuel - CONFIG.fuelBurn * dt);
    thrusting = true;
  } else if (game.waypoint) {
    const dx = game.waypoint.x - ship.x;
    const dy = game.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) {
      game.waypoint = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-CONFIG.turnRate * dt, Math.min(CONFIG.turnRate * dt, diff));
      if (Math.abs(diff) < 0.6 && game.fuel > 0) {
        ship.vx += Math.cos(ship.angle) * CONFIG.thrust * 0.55 * dt;
        ship.vy += Math.sin(ship.angle) * CONFIG.thrust * 0.55 * dt;
        game.fuel = Math.max(0, game.fuel - CONFIG.fuelBurn * 0.55 * dt);
        thrusting = true;
      }
    }
  }
  if (input.held('KeyS', 'ArrowDown')) {
    const damp = Math.exp(-2.2 * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }

  // Drag and speed cap.
  const drag = Math.pow(CONFIG.damping, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(CONFIG.worldW - 20, ship.x));
  ship.y = Math.max(20, Math.min(CONFIG.worldH - 20, ship.y));
  ship.thrusting = thrusting;
  if (thrusting) audio.startThrust();
  else audio.stopThrust();
  if (ship.invuln > 0) ship.invuln -= dt;

  // Fuel out: the run is over once the tanks are dry.
  if (game.fuel <= 0) {
    endRun('fuel');
    return;
  }

  // Docking: slow and close to the station refuels and patches the hull.
  const st = game.sector.station;
  const dockD = Math.hypot(st.x - ship.x, st.y - ship.y);
  const slow = Math.hypot(ship.vx, ship.vy) < 90;
  if (dockD < CONFIG.dockRange && slow) {
    const before = game.fuel;
    game.fuel = Math.min(CONFIG.fuelMax, game.fuel + CONFIG.fuelRefill * dt);
    game.hull = Math.min(CONFIG.hullMax, game.hull + 6 * dt);
    if (before < CONFIG.fuelMax && game.fuel >= CONFIG.fuelMax) audio.dock();
    game.hint = 'Docked at Waystation Kestrel — refuelling…';
  }

  // Asteroids: a hit costs hull and knocks the ship away.
  if (ship.invuln <= 0) {
    for (const rock of game.sector.asteroids) {
      const dx = rock.x - ship.x;
      const dy = rock.y - ship.y;
      const rr = rock.radius + CONFIG.shipRadius - 2;
      if (dx * dx + dy * dy < rr * rr) {
        game.hull -= CONFIG.asteroidDamage;
        ship.invuln = 1.5;
        const d = Math.hypot(dx, dy) || 1;
        ship.vx -= (dx / d) * 160;
        ship.vy -= (dy / d) * 160;
        audio.thud();
        if (game.hull <= 0) {
          game.hull = 0;
          endRun('hull');
          return;
        }
        break;
      }
    }
  }

  // Scanning: hold SPACE near an unsurveyed body.
  const target = nearestScannable();
  if (target) {
    game.scanTarget = target;
    if (input.held('Space')) {
      game.scanProgress += dt / CONFIG.scanTime;
      if (Math.floor(game.scanProgress * 10) !== Math.floor((game.scanProgress - dt / CONFIG.scanTime) * 10)) audio.scanTick();
      if (game.scanProgress >= 1) {
        target.surveyed = true;
        game.data += target.data;
        game.log.push({ name: target.name, data: target.data, blurb: target.blurb, color: target.color });
        audio.discovery();
        game.scanProgress = 0;
        game.scanTarget = null;
        if (planetsSurveyed(game.sector) >= 6) winRun();
      }
    } else {
      game.scanProgress = Math.max(0, game.scanProgress - dt * 1.5);
    }
    game.hint = `Press SPACE to scan ${target.name}`;
  } else {
    game.scanTarget = null;
    game.scanProgress = 0;
    if (!game.hint.startsWith('Docked')) {
      const remaining = game.sector.planets.filter((p) => !p.surveyed).length;
      game.hint = remaining > 0 ? `Survey the planets — ${remaining} to go` : 'All planets surveyed';
    }
  }

  centreCamera();
}

// --- frame loop -------------------------------------------------------------
let last = performance.now();
let tickCount = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // One-shot keys.
  if (input.pressed('Enter')) {
    audio.unlock();
    if (game.state === 'title') resetRun();
  }
  if (input.pressed('KeyP') || input.pressed('Escape')) {
    if (game.state === 'playing') {
      game.state = 'paused';
      audio.stopThrust();
    } else if (game.state === 'paused') {
      game.state = 'playing';
    }
  }
  if (input.pressed('KeyR')) {
    if (game.state === 'win' || game.state === 'over' || game.state === 'paused') resetRun();
  }
  if (input.pressed('KeyM')) {
    game.muted = audio.toggleMute();
  }
  if (input.pressed('KeyE')) {
    audio.unlock();
  }
  const click = game.state === 'title' || game.state === 'paused' ? input.takeClick() : null;
  if (click) {
    audio.unlock();
    if (game.state === 'title') resetRun();
    else if (game.state === 'paused') game.state = 'playing';
  }

  if (!shot) {
    game.time += dt;
    update(dt);
  }
  tickCount++;

  draw(ctx, game, shot ? 0 : game.time);

  // Screen-reader status line.
  if (game.state === 'playing') {
    setStatus(`Playing. Data ${game.data}. Fuel ${Math.round(game.fuel)}. Surveyed ${planetsSurveyed(game.sector)} of 6 planets.`);
  } else if (game.state === 'title') {
    setStatus('Starfall Survey. Press Enter to launch.');
  } else if (game.state === 'win') {
    setStatus(`Survey complete. Final score ${game.score}.`);
  } else if (game.state === 'over') {
    setStatus(`Run over. Score ${game.score}. Press R to try again.`);
  }

  requestAnimationFrame(frame);
}

// Shot modes render one frozen state; anything else plays live.
if (shot) applyShot(shot);
else centreCamera();

// Handle for automated play-testing: window.__game exposes live state.
window.__game = game;
window.__sector = game.sector;

requestAnimationFrame(frame);
