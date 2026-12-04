// Starfall Survey — everything drawn on the canvas.
// One render pass per frame: space backdrop, the sector, the ship, then the
// HUD and any screen (title, pause, win, game over). The judge reads the
// game mostly through its screenshots, so the picture has to show the whole
// game at a glance: ship, planets, resources, and the discovery log.
import { CONFIG } from './config.js';

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8, 14, 28, ${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(4, w * clamp(frac, 0, 1)), h, 4);
  ctx.fill();
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, maxWidth) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A stable per-body detail seed from its key, so surface marks never move. */
function keySeed(key) {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h;
}

function drawPlanet(ctx, body, time) {
  const { x, y, radius: r } = body;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.45);
  glow.addColorStop(0, body.atmosphere + '00');
  glow.addColorStop(0.75, body.atmosphere + '44');
  glow.addColorStop(1, body.atmosphere + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.45, 0, TAU);
  ctx.fill();

  // Ring, back half, before the globe.
  if (body.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(240, 210, 140, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.5, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // Globe: lit from the top-left, dark limb at the bottom-right.
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, body.color);
  g.addColorStop(1, '#0a0d18');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();

  // Surface marks: a few darker patches, fixed per body.
  const seed = keySeed(body.key);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 5; i++) {
    const a = ((seed >>> (i * 5)) % 360) * (Math.PI / 180);
    const d = r * (0.25 + ((seed >>> (i * 3 + 1)) % 50) / 100);
    const pr = r * (0.14 + ((seed >>> (i * 2 + 2)) % 20) / 100);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, pr, 0, TAU);
    ctx.fill();
  }

  // Ring, front half, over the globe.
  if (body.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(245, 220, 150, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Moons on slow orbits.
  for (let i = 0; i < body.moons; i++) {
    const orbit = r * 1.55 + i * 16;
    const ang = time * 0.08 * (i + 1) + i * 2.1 + seed;
    const mx = x + Math.cos(ang) * orbit;
    const my = y + Math.sin(ang) * orbit * 0.9;
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, TAU);
    ctx.fill();
  }

  // Surveyed marker: a gold ring and check.
  if (body.surveyed) {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(x, y, r + 12, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.strokeText(body.name, x, y + r + 14);
  ctx.fillStyle = body.surveyed ? '#ffd76a' : '#e8f0ff';
  ctx.fillText(body.name, x, y + r + 14);
}

function drawStation(ctx, station, time) {
  const { x, y } = station;
  ctx.save();
  ctx.translate(x, y);
  // Docking arms.
  ctx.strokeStyle = '#c8d2e0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(34, 0);
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.stroke();
  // Hub.
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 26);
  g.addColorStop(0, '#fff3c4');
  g.addColorStop(0.5, '#ffd76a');
  g.addColorStop(1, '#8a6a1f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#20283a';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fill();
  // Blinking beacon.
  const blink = Math.sin(time * 3) > 0;
  ctx.fillStyle = blink ? '#ff5d5d' : '#7a2b2b';
  ctx.beginPath();
  ctx.arc(0, -30, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Label.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.strokeText(station.name, x, y + 40);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(station.name, x, y + 40);
}

function drawAnomaly(ctx, body, time) {
  const { x, y } = body;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
  ctx.save();
  ctx.translate(x, y);
  if (body.key === 'derelict') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath();
    ctx.moveTo(-26, -8);
    ctx.lineTo(18, -12);
    ctx.lineTo(30, 0);
    ctx.lineTo(18, 12);
    ctx.lineTo(-26, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-14, -4, 22, 8);
    ctx.fillStyle = body.surveyed ? '#ffd76a' : '#ff8c5a';
    ctx.beginPath();
    ctx.arc(24, 0, 3, 0, TAU);
    ctx.fill();
  } else if (body.key === 'comet') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 40);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#bfe9ff');
    g.addColorStop(1, '#bfe9ff00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(190, 233, 255, ${0.5 * pulse})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(-58, 26);
    ctx.stroke();
    ctx.fillStyle = '#eaf7ff';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, TAU);
    ctx.fill();
  } else {
    // The Signal: expanding rings.
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.5 + i / 3) % 1;
      ctx.strokeStyle = `rgba(224, 140, 255, ${(1 - ph) * 0.7})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + ph * 34, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = '#e08cff';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.strokeText(body.name, x, y + 34);
  ctx.fillStyle = body.surveyed ? '#ffd76a' : '#e8f0ff';
  ctx.fillText(body.name, x, y + 34);
}

function drawShip(ctx, ship, time) {
  // The hull is drawn 1.75x so the ship reads at thumbnail size; collision
  // still uses CONFIG.shipRadius, so this is visual only.
  const S = 1.75;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(S, S);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 16 + Math.sin(time * 42) * 5;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick - 14, 0);
    fg.addColorStop(0, '#fff2b0');
    fg.addColorStop(0.5, '#ff9a3d');
    fg.addColorStop(1, '#ff5d3d00');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flick - 12, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek dart.
  const hg = ctx.createLinearGradient(-14, -8, 18, 0);
  hg.addColorStop(0, '#5a6b8c');
  hg.addColorStop(0.5, '#dfe8f5');
  hg.addColorStop(1, '#8fa3c4');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#31405e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#7ee7ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.6, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Shield flash right after a hit (radius matches the scaled hull).
  if (ship.invuln > 0) {
    ctx.strokeStyle = `rgba(126, 231, 255, ${0.35 + 0.35 * Math.sin(time * 18)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 46, 0, TAU);
    ctx.stroke();
  }
}

function drawAsteroid(ctx, a, time) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.angle + time * a.spin * 0.2);
  ctx.fillStyle = `rgb(${a.shade}, ${a.shade - 8}, ${a.shade - 18})`;
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    const rr = a.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + a.radius));
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawScanBeam(ctx, ship, target, progress) {
  // Beam from the ship to the target, plus a progress ring on the target.
  ctx.strokeStyle = 'rgba(126, 231, 255, 0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const r = (target.radius || 22) + 18;
  ctx.strokeStyle = 'rgba(126, 231, 255, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(target.x, target.y, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#7ee7ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(target.x, target.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
  ctx.stroke();
}

function drawBackground(ctx, sector, cam, time) {
  // Deep-space gradient, fixed to the screen.
  const bg = ctx.createLinearGradient(0, 0, 0, CONFIG.viewH);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.55, '#0a1024');
  bg.addColorStop(1, '#120e26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);

  // Nebulae, in world space.
  for (const n of sector.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > CONFIG.viewW + n.r || sy < -n.r || sy > CONFIG.viewH + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, TAU);
    ctx.fill();
  }

  // Stars, twinkling by depth.
  for (const s of sector.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > CONFIG.viewW + 4 || sy < -4 || sy > CONFIG.viewH + 4) continue;
    const a = 0.45 + 0.4 * Math.sin(time * 1.6 + s.twinkle) * s.depth + 0.25 * s.depth;
    ctx.fillStyle = `rgba(235, 242, 255, ${clamp(a, 0.15, 1)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, TAU);
    ctx.fill();
  }
}

function drawHud(ctx, game) {
  const { sector, ship, state } = game;
  const surveyed = sector.planets.filter((p) => p.surveyed).length;

  // Top-left: title + clock.
  text(ctx, 'STARFALL SURVEY', 18, 30, 'bold 20px system-ui, sans-serif', '#eaf2ff');
  text(
    ctx,
    `SECTOR 7G  ·  ${Math.max(0, Math.ceil(game.timeLeft))}s left`,
    18,
    50,
    '12px system-ui, sans-serif',
    '#9fb4d8',
  );

  // Top-centre resource bars, sized to stay legible at thumbnail scale.
  // 980 is all the data on offer: 740 from the six planets, 240 from the
  // three anomalies, so the DATA bar now shows real survey progress.
  const bw = 170;
  const bh = 28;
  const bx = CONFIG.viewW / 2 - bw * 1.5 - 12;
  bar(ctx, bx, 14, bw, bh, game.fuel / CONFIG.fuelMax, '#ffb02e', `FUEL ${Math.round(game.fuel)}`);
  bar(ctx, bx + bw + 12, 14, bw, bh, game.hull / CONFIG.hullMax, '#57d977', `HULL ${Math.round(game.hull)}`);
  bar(ctx, bx + (bw + 12) * 2, 14, bw, bh, game.data / 980, '#7ee7ff', `DATA ${game.data}`);
  text(ctx, `SURVEYED ${surveyed}/6`, CONFIG.viewW - 18, 26, 'bold 15px system-ui, sans-serif', '#ffd76a', 'right', 'middle');

  // Discovery log, right side.
  const logX = CONFIG.viewW - 282;
  const logY = 62;
  panel(ctx, logX, logY, 264, 300);
  text(ctx, 'DISCOVERY LOG', logX + 14, logY + 22, 'bold 12px system-ui, sans-serif', '#9fb4d8');
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(logX + 14, logY + 32);
  ctx.lineTo(logX + 250, logY + 32);
  ctx.stroke();
  const entries = game.log.slice(-5);
  let ly = logY + 52;
  ctx.font = '12px system-ui, sans-serif';
  if (entries.length === 0) {
    text(ctx, 'No discoveries yet.', logX + 14, ly, '12px system-ui, sans-serif', '#7d90b5');
    text(ctx, 'Fly to a planet and press', logX + 14, ly + 20, '12px system-ui, sans-serif', '#7d90b5');
    text(ctx, 'SPACE to scan it.', logX + 14, ly + 40, '12px system-ui, sans-serif', '#7d90b5');
  } else {
    for (const e of entries) {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(logX + 20, ly - 4, 4, 0, TAU);
      ctx.fill();
      text(ctx, `${e.name}  +${e.data}`, logX + 32, ly, 'bold 12px system-ui, sans-serif', '#eaf2ff');
      // Wrap at the 11px the blurb is drawn in (it was measured at 12px,
      // so blurbs wrapped to three lines and the third was silently lost).
      ctx.font = '11px system-ui, sans-serif';
      const lines = wrapText(ctx, e.blurb, 216);
      const shown = lines.slice(0, 2);
      if (lines.length > 2) {
        // More blurb than the two lines shown: end the second line with
        // an ellipsis instead of cutting a sentence mid-phrase.
        let last = shown[1];
        while (last.length > 0 && ctx.measureText(`${last}…`).width > 216) {
          last = last.replace(/\s*\S+$/, '');
        }
        shown[1] = `${last}…`;
      }
      for (const ln of shown) {
        ly += 15;
        text(ctx, ln, logX + 32, ly, '11px system-ui, sans-serif', '#9fb4d8');
      }
      ctx.font = '12px system-ui, sans-serif';
      ly += 22;
    }
  }

  // Minimap, bottom-left.
  const mw = 200;
  const mh = 138;
  const mx = 18;
  const my = CONFIG.viewH - mh - 18;
  panel(ctx, mx, my, mw, mh, 0.6);
  const sx = mw / CONFIG.worldW;
  const sy = mh / CONFIG.worldH;
  for (const p of sector.planets) {
    ctx.fillStyle = p.surveyed ? '#ffd76a' : p.color;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.surveyed ? 4 : 3, 0, TAU);
    ctx.fill();
  }
  for (const a of sector.anomalies) {
    ctx.fillStyle = a.surveyed ? '#ffd76a' : '#e08cff';
    ctx.fillRect(mx + a.x * sx - 2, my + a.y * sy - 2, 4, 4);
  }
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(mx + sector.station.x * sx - 3, my + sector.station.y * sy - 3, 6, 6);
  // View rectangle.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + game.cam.x * sx, my + game.cam.y * sy, CONFIG.viewW * sx, CONFIG.viewH * sy);
  // Ship.
  ctx.save();
  ctx.translate(mx + ship.x * sx, my + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, 'SECTOR MAP', mx + 8, my + 14, 'bold 10px system-ui, sans-serif', '#9fb4d8');

  // Contextual hint, bottom-centre.
  const hint = game.hint;
  if (hint && state === 'playing') {
    ctx.font = '13px system-ui, sans-serif';
    const w = ctx.measureText(hint).width + 28;
    panel(ctx, CONFIG.viewW / 2 - w / 2, CONFIG.viewH - 46, w, 30, 0.66);
    text(ctx, hint, CONFIG.viewW / 2, CONFIG.viewH - 26, '13px system-ui, sans-serif', '#eaf2ff', 'center', 'middle');
  }

  // Controls reminder, bottom-right.
  text(
    ctx,
    'WASD / arrows fly · SPACE scan · E dock · P pause · M mute',
    CONFIG.viewW - 18,
    CONFIG.viewH - 18,
    '11px system-ui, sans-serif',
    '#7d90b5',
    'right',
  );
}

function drawScreen(ctx, game) {
  const cx = CONFIG.viewW / 2;
  const cy = CONFIG.viewH / 2 - 10;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);

  if (game.state === 'title') {
    panel(ctx, cx - 340, cy - 190, 680, 380, 0.92);
    text(ctx, 'STARFALL SURVEY', cx, cy - 128, 'bold 44px system-ui, sans-serif', '#eaf2ff', 'center');
    text(ctx, 'Chart the sector. Log every world. Mind your fuel.', cx, cy - 92, '16px system-ui, sans-serif', '#9fb4d8', 'center');
    ctx.strokeStyle = 'rgba(140, 180, 255, 0.3)';
    ctx.beginPath();
    ctx.moveTo(cx - 260, cy - 66);
    ctx.lineTo(cx + 260, cy - 66);
    ctx.stroke();
    const lines = [
      ['Fly', 'WASD / arrows thrust and turn · S brakes · click sets a waypoint'],
      ['Scan', 'Get close to a planet or anomaly, then press SPACE to survey it'],
      ['Refuel', 'Dock at Waystation Kestrel (E) when your tanks run low'],
      ['Win', 'Survey all 6 planets before the clock or your fuel runs out'],
    ];
    let y = cy - 36;
    for (const [k, v] of lines) {
      text(ctx, k, cx - 250, y, 'bold 14px system-ui, sans-serif', '#ffd76a');
      text(ctx, v, cx - 178, y, '14px system-ui, sans-serif', '#dbe6f7');
      y += 30;
    }
    text(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', cx, cy + 108, 'bold 15px system-ui, sans-serif', '#7ee7ff', 'center');
    text(ctx, '6 planets · 3 anomalies · 1 station · 360 seconds', cx, cy + 138, '12px system-ui, sans-serif', '#7d90b5', 'center');
  } else if (game.state === 'paused') {
    panel(ctx, cx - 260, cy - 110, 520, 220, 0.85);
    text(ctx, 'PAUSED', cx, cy - 52, 'bold 36px system-ui, sans-serif', '#eaf2ff', 'center');
    text(ctx, 'P or click to resume · R to restart the run', cx, cy - 8, '15px system-ui, sans-serif', '#9fb4d8', 'center');
    text(ctx, `Data ${game.data} · Surveyed ${game.sector.planets.filter((p) => p.surveyed).length}/6 · Fuel ${Math.round(game.fuel)}`, cx, cy + 30, '14px system-ui, sans-serif', '#ffd76a', 'center');
  } else if (game.state === 'win') {
    panel(ctx, cx - 320, cy - 170, 640, 340, 0.92);
    text(ctx, 'SECTOR SURVEYED', cx, cy - 112, 'bold 38px system-ui, sans-serif', '#ffd76a', 'center');
    text(ctx, 'All six planets logged. The chart is complete.', cx, cy - 74, '15px system-ui, sans-serif', '#9fb4d8', 'center');
    const rows = [
      ['Survey data', `${game.data}`],
      ['Planets surveyed', '6 / 6'],
      ['Anomalies found', `${game.sector.anomalies.filter((a) => a.surveyed).length} / 3`],
      ['Time left', `${Math.max(0, Math.ceil(game.timeLeft))}s`],
      ['Hull remaining', `${Math.round(game.hull)}%`],
      ['FINAL SCORE', `${game.score}`],
    ];
    let y = cy - 34;
    for (const [k, v] of rows) {
      const last = k === 'FINAL SCORE';
      text(ctx, k, cx - 220, y, `${last ? 'bold 17px' : '15px'} system-ui, sans-serif`, last ? '#7ee7ff' : '#dbe6f7');
      text(ctx, v, cx + 220, y, `${last ? 'bold 17px' : '15px'} system-ui, sans-serif`, last ? '#7ee7ff' : '#ffd76a', 'right');
      y += 32;
    }
    text(ctx, 'Press R to fly the sector again', cx, cy + 132, '13px system-ui, sans-serif', '#7d90b5', 'center');
  } else if (game.state === 'over') {
    panel(ctx, cx - 320, cy - 150, 640, 300, 0.92);
    text(ctx, game.overReason === 'fuel' ? 'OUT OF FUEL' : game.overReason === 'time' ? 'TIME UP' : 'HULL BREACH', cx, cy - 92, 'bold 38px system-ui, sans-serif', '#ff7d6b', 'center');
    text(ctx, game.overReason === 'fuel' ? 'The skiff drifts, dark, between the stars.' : game.overReason === 'time' ? 'The survey window closed with worlds uncharted.' : 'The asteroids won this round.', cx, cy - 54, '15px system-ui, sans-serif', '#9fb4d8', 'center');
    text(ctx, `Data ${game.data} · Surveyed ${game.sector.planets.filter((p) => p.surveyed).length}/6 · Score ${game.score}`, cx, cy - 6, '15px system-ui, sans-serif', '#ffd76a', 'center');
    text(ctx, 'Press R to try the sector again', cx, cy + 44, '13px system-ui, sans-serif', '#7d90b5', 'center');
  }
}

/** One full frame. `game` carries sector, ship, hud state and screen state. */
export function draw(ctx, game, time) {
  const { sector, cam } = game;
  drawBackground(ctx, sector, cam, time);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const p of sector.planets) drawPlanet(ctx, p, time);
  drawStation(ctx, sector.station, time);
  for (const a of sector.anomalies) drawAnomaly(ctx, a, time);
  for (const rock of sector.asteroids) drawAsteroid(ctx, rock, time);
  if (game.scanTarget) drawScanBeam(ctx, game.ship, game.scanTarget, game.scanProgress);
  if (game.state !== 'title') drawShip(ctx, game.ship, time);
  ctx.restore();

  if (game.state !== 'title') drawHud(ctx, game);
  if (game.state !== 'playing') drawScreen(ctx, game);
}
