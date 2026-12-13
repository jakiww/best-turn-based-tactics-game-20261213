// render.js — everything the player sees, drawn on one 1280x720 canvas:
// the board and its terrain, move/attack overlays that never hide the
// tiles under them, unit silhouettes distinct per class, the turn-order
// bar, the side panel with unit card + damage preview + battle log, and
// the menu / pause / victory screens. It reads state; it never changes it.

import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, VIEW_W, VIEW_H, TERRAIN, CLASSES, OVERLAY } from './config.js';
import { turnOrder } from './units.js';

export const tileCenter = (x, y) => ({ cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 });

export const BUTTONS = {
  endTurn: { x: 824, y: 636, w: 200, h: 52, label: 'END TURN  (E)' },
  wait:    { x: 1036, y: 636, w: 200, h: 52, label: 'WAIT  (W)' },
  start:   { x: 490, y: 520, w: 300, h: 60, label: 'LIGHT THE LAMP' },
  next:    { x: 490, y: 520, w: 300, h: 60, label: 'NEXT MAP' },
  retry:   { x: 490, y: 520, w: 300, h: 60, label: 'TRY AGAIN' },
};

const INK = '#f4ead2';
const PANEL = 'rgba(16, 28, 44, 0.92)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function draw(ctx, s) {
  drawBackdrop(ctx, s);
  if (s.screen !== 'menu') drawTopBar(ctx, s);
  drawBoard(ctx, s);
  drawOverlays(ctx, s);
  drawUnits(ctx, s);
  drawFloaters(ctx, s);
  if (s.screen !== 'menu') drawPanel(ctx, s);
  if (s.screen === 'menu') drawMenu(ctx, s);
  if (s.screen === 'pause') drawPause(ctx);
  if (s.screen === 'won' || s.screen === 'lost') drawEndScreen(ctx, s);
  if (s.banner && s.screen === 'play') drawBanner(ctx, s);
}

function drawBackdrop(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#16283f');
  g.addColorStop(0.55, '#1d3a52');
  g.addColorStop(1, '#12222f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // drifting fog banks behind the board
  ctx.fillStyle = 'rgba(220, 232, 240, 0.05)';
  for (let i = 0; i < 7; i++) {
    const fx = ((i * 263 + s.time * 9) % (VIEW_W + 320)) - 160;
    const fy = 60 + (i % 4) * 170;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 190, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTopBar(ctx, s) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_W, 96);
  ctx.fillStyle = '#e8a13a';
  ctx.fillRect(0, 96, VIEW_W, 3);
  text(ctx, 'FOGBOUND LIGHT', 24, 30, 30, '#ffd98a', 'left', '700');
  const phase = s.screen !== 'play' ? '' :
    s.phase === 'player' ? `Turn ${s.turn} · YOUR MOVE` : `Turn ${s.turn} · FOG PIRATES`;
  text(ctx, phase, 24, 68, 19, s.phase === 'player' ? '#9fe8b0' : '#ff9d8a');
  text(ctx, s.map.name, 330, 30, 20, INK);
  text(ctx, s.map.objectiveText, 330, 66, 16, '#b9c9d6');

  // Turn order: every living unit by speed, acted ones dimmed, the unit
  // currently being ordered ringed in gold.
  const order = turnOrder(s.units);
  const chip = 44, gap = 6;
  const totalW = order.length * (chip + gap) - gap;
  let x = VIEW_W - 24 - totalW;
  text(ctx, 'TURN ORDER', VIEW_W - 24, 18, 13, '#8fa6b8', 'right');
  for (const u of order) {
    const y = 30;
    ctx.save();
    if (u.acted) ctx.globalAlpha = 0.35;
    rr(ctx, x, y, chip, chip, 8);
    ctx.fillStyle = u.side === 'player' ? '#274b63' : '#5e2f33';
    ctx.fill();
    ctx.strokeStyle = s.selected === u || s.acting === u ? '#ffd98a' : 'rgba(244,234,210,0.35)';
    ctx.lineWidth = s.selected === u || s.acting === u ? 3 : 1;
    ctx.stroke();
    drawSilhouette(ctx, u, x + chip / 2, y + chip / 2 + 4, 0.52);
    ctx.restore();
    // gold caret under the unit being ordered, so the ringed chip in the
    // turn order reads even when the bar is shrunk to a thumbnail
    if (s.selected === u || s.acting === u) {
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.moveTo(x + chip / 2 - 7, y + chip + 3);
      ctx.lineTo(x + chip / 2 + 7, y + chip + 3);
      ctx.lineTo(x + chip / 2, y + chip + 12);
      ctx.closePath();
      ctx.fill();
    }
    x += chip + gap;
  }
}

function drawBoard(ctx, s) {
  // frame
  ctx.fillStyle = '#0d1a29';
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = s.map.rows[y][x];
      const t = TERRAIN[ch];
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillStyle = (x + y) % 2 ? t.fill : shade(t.fill, 0.94);
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(10, 20, 30, 0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      drawTerrainMark(ctx, ch, px, py, x, y, s.time);
    }
  }
  // objective marker on the lighthouse
  if (s.map.objective === 'reach') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (s.map.rows[y][x] !== 'L') continue;
      const { cx, cy } = tileCenter(x, y);
      ctx.strokeStyle = `rgba(255, 217, 138, ${0.65 + Math.sin(s.time * 4) * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawTerrainMark(ctx, ch, px, py, x, y, time) {
  const cx = px + TILE / 2, cy = py + TILE / 2;
  const jitter = ((x * 37 + y * 17) % 11) - 5;
  if (ch === 'F') {
    for (const [ox, oy, sc] of [[-14, 8, 0.8], [12, 10, 0.95], [0, -6, 1.1]]) {
      ctx.fillStyle = '#2f5a36';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 24 * sc);
      ctx.lineTo(cx + ox - 13 * sc, cy + oy + 8 * sc);
      ctx.lineTo(cx + ox + 13 * sc, cy + oy + 8 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(cx + ox - 2, cy + oy + 8 * sc, 4, 6);
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#8d877d';
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 16);
    ctx.lineTo(cx - 6 + jitter, cy - 18);
    ctx.lineTo(cx + 10, cy + 2);
    ctx.lineTo(cx + 24, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e9e4da';
    ctx.beginPath();
    ctx.moveTo(cx - 12 + jitter, cy - 8);
    ctx.lineTo(cx - 6 + jitter, cy - 18);
    ctx.lineTo(cx + 1, cy - 7);
    ctx.closePath();
    ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(190, 225, 245, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = cy - 10 + i * 20 + Math.sin(time * 2 + x + y + i) * 2;
      ctx.beginPath();
      ctx.arc(cx - 12 + jitter, wy, 9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 14 - jitter, wy + 4, 8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#565b63';
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 14);
    ctx.lineTo(cx - 14, cy - 12);
    ctx.lineTo(cx + 4, cy - 20);
    ctx.lineTo(cx + 22, cy + 4);
    ctx.lineTo(cx + 16, cy + 14);
    ctx.closePath();
    ctx.fill();
  } else if (ch === ',') {
    ctx.fillStyle = 'rgba(90, 74, 52, 0.5)';
    for (const [ox, oy] of [[-14, -8], [10, 4], [-4, 14]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox + jitter, cy + oy, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ch === 'L') {
    // the lighthouse itself
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 24);
    ctx.lineTo(cx - 7, cy - 16);
    ctx.lineTo(cx + 7, cy - 16);
    ctx.lineTo(cx + 11, cy + 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c94f4f';
    ctx.fillRect(cx - 9, cy - 2, 18, 8);
    ctx.fillRect(cx - 10, cy + 12, 20, 8);
    const glow = ctx.createRadialGradient(cx, cy - 22, 2, cx, cy - 22, 30);
    glow.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
    glow.addColorStop(1, 'rgba(255, 224, 150, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOverlays(ctx, s) {
  if (s.screen !== 'play') return;
  // move range: translucent blue wash + bright rim, board stays readable
  if (s.moveTiles) {
    for (const node of s.moveTiles.values()) {
      const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = OVERLAY.moveFill;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = OVERLAY.moveEdge;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  // attack range: loud red corner brackets over a whisper of red wash —
  // the brackets carry the signal at thumbnail size, the wash never hides
  // the terrain (or the pirate) underneath.
  if (s.attackTiles) {
    ctx.strokeStyle = OVERLAY.attackEdge;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (const t of s.attackTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = OVERLAY.attackFill;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      const L = 17;
      for (const [ox, oy, dx, dy] of [[3, 3, 1, 1], [TILE - 3, 3, -1, 1], [3, TILE - 3, 1, -1], [TILE - 3, TILE - 3, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(px + ox + dx * L, py + oy);
        ctx.lineTo(px + ox, py + oy);
        ctx.lineTo(px + ox, py + oy + dy * L);
        ctx.stroke();
      }
    }
  }
  // heal targets: green crosses
  if (s.healTiles) {
    ctx.strokeStyle = OVERLAY.healEdge;
    ctx.lineWidth = 4;
    for (const t of s.healTiles) {
      const { cx, cy } = tileCenter(t.x, t.y);
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10);
      ctx.stroke();
    }
  }
  // path preview dots
  if (s.pathPreview && s.pathPreview.length > 1) {
    ctx.fillStyle = '#ffffff';
    for (const step of s.pathPreview.slice(1)) {
      const { cx, cy } = tileCenter(step.x, step.y);
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // hover frame
  if (s.hover && s.phase === 'player' && !s.anim) {
    const px = BOARD_X + s.hover.x * TILE, py = BOARD_Y + s.hover.y * TILE;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }
}

function drawUnits(ctx, s) {
  const sorted = s.units.filter((u) => u.alive).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const { cx, cy } = tileCenter(u.px, u.py);
    const bob = Math.sin(s.time * 3 + u.id * 1.7) * 1.6;
    // team ring + shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? OVERLAY.selectedRing : OVERLAY.enemyRing;
    ctx.lineWidth = s.selected === u || s.acting === u ? 5 : 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 21, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    if (u.acted && u.side === 'player' && s.phase === 'player') ctx.globalAlpha = 0.55;
    if (u.flash > 0) ctx.filter = `brightness(${1 + u.flash * 1.6})`;
    drawSilhouette(ctx, u, cx, cy + bob, 1);
    ctx.restore();
    // hp bar
    const w = 44, frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(8, 16, 26, 0.8)';
    ctx.fillRect(cx - w / 2 - 1, cy - 40, w + 2, 8);
    ctx.fillStyle = frac > 0.5 ? '#6fd67e' : frac > 0.25 ? '#e8c33a' : '#e85a3a';
    ctx.fillRect(cx - w / 2, cy - 39, w * frac, 6);
    // HP numeral with a dark halo so it survives bright terrain and the
    // contact sheet's shrink.
    ctx.font = "700 15px Georgia, 'Times New Roman', serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8, 16, 26, 0.9)';
    ctx.strokeText(`${u.hp}`, cx, cy - 50);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${u.hp}`, cx, cy - 50);
    if (u.level > 1) text(ctx, `Lv${u.level}`, cx + 24, cy - 49, 12, '#ffd98a', 'left', '700');
  }
}

// One silhouette per class, readable at thumbnail size: hood+lantern,
// harpoon diagonal, wave robe, tower shield, bandana+cutlass, bow arc,
// ghost wisp, horned brute.
export function drawSilhouette(ctx, u, cx, cy, scale) {
  const c = CLASSES[u.cls];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const body = c.color, dark = c.dark;
  const skin = u.side === 'player' ? '#f0c8a0' : '#c9b8a8';

  const head = (y = -16, r = 8) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.fill();
  };
  const robe = (wTop, wBot, top, bot, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-wTop, top); ctx.lineTo(wTop, top);
    ctx.lineTo(wBot, bot); ctx.lineTo(-wBot, bot);
    ctx.closePath(); ctx.fill();
  };

  switch (u.cls) {
    case 'keeper': {
      robe(9, 15, -8, 22, body);
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(-11, -12); ctx.quadraticCurveTo(0, -34, 11, -12);
      ctx.quadraticCurveTo(0, -18, -11, -12);
      ctx.fill();
      head(-14, 7);
      // lantern on a raised arm, glowing
      ctx.strokeStyle = dark; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(19, -14); ctx.stroke();
      const glow = ctx.createRadialGradient(21, -8, 1, 21, -8, 17);
      glow.addColorStop(0, 'rgba(255,224,150,0.95)');
      glow.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(21, -8, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2c14';
      ctx.fillRect(15, -17, 13, 16);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(17.5, -14, 8, 10);
      break;
    }
    case 'harpooner': {
      robe(7, 12, -8, 22, body);
      head();
      ctx.fillStyle = dark;
      ctx.fillRect(-8, -24, 16, 5);
      // long harpoon held diagonal
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-16, 16); ctx.lineTo(20, -26); ctx.stroke();
      ctx.fillStyle = '#cfd8e2';
      ctx.beginPath();
      ctx.moveTo(20, -26); ctx.lineTo(13, -24); ctx.lineTo(18, -17);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'tidecaller': {
      robe(8, 17, -8, 22, body);
      ctx.fillStyle = '#bff0e6';
      ctx.beginPath();
      ctx.moveTo(-17, 22);
      for (let i = 0; i <= 4; i++) ctx.quadraticCurveTo(-17 + i * 8.5 + 4, 14, -17 + (i + 1) * 8.5, 22);
      ctx.lineTo(17, 22); ctx.closePath(); ctx.fill();
      head();
      // wave crest hair
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(-4, -22, 7, Math.PI, 0);
      ctx.arc(5, -24, 6, Math.PI, 0);
      ctx.fill();
      break;
    }
    case 'warden': {
      robe(11, 14, -8, 22, dark);
      head(-16, 8);
      ctx.fillStyle = '#d8dee8';
      ctx.beginPath(); ctx.arc(0, -18, 10, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e8a13a';
      ctx.fillRect(-2, -34, 4, 9);
      // tower shield fills the front, lighthouse stripe down the middle
      ctx.fillStyle = body;
      rr(ctx, -17, -9, 34, 34, 6); ctx.fill();
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 2.5;
      rr(ctx, -17, -9, 34, 34, 6); ctx.stroke();
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(-4, -9, 8, 34);
      ctx.fillStyle = '#c94f4f';
      ctx.fillRect(-4, -1, 8, 7);
      ctx.fillRect(-4, 13, 8, 7);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'raider': {
      robe(8, 13, -8, 22, body);
      head();
      ctx.fillStyle = '#2b2b33';
      ctx.fillRect(-9, -25, 18, 7);
      ctx.beginPath();
      ctx.moveTo(8, -22); ctx.lineTo(17, -14); ctx.lineTo(9, -15);
      ctx.closePath(); ctx.fill();
      // cutlass arc
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(16, -2, 15, -1.9, -0.4); ctx.stroke();
      break;
    }
    case 'mistarcher': {
      robe(7, 12, -8, 22, body);
      head();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, -18, 10, Math.PI, 0); ctx.fill();
      // bow
      ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(10, -4, 19, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,240,0.8)'; ctx.lineWidth = 1.5;
      const bx = 10 + Math.cos(1.25) * 19, by = Math.sin(1.25) * 19;
      ctx.beginPath(); ctx.moveTo(bx, -4 - by); ctx.lineTo(bx, -4 + by); ctx.stroke();
      break;
    }
    case 'shade': {
      // ghost wisp: bell body, wavy hem, hollow eyes
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(0, -12, 13, Math.PI, 0);
      ctx.lineTo(13, 16);
      for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(13 - i * 6.5 - 3, 8, 13 - (i + 1) * 6.5, 16);
      ctx.lineTo(-13, -12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#14182e';
      ctx.beginPath(); ctx.arc(-5, -13, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, -13, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -4, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'brute': {
      robe(16, 20, -10, 24, body);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(-17, 2, 8, 14, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(17, 2, 8, 14, -0.3, 0, Math.PI * 2); ctx.fill();
      head(-16, 9);
      // horns
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-11, -22, 8, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(11, -22, 8, Math.PI * 1.3, Math.PI * 2.1); ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(-3.5, -16, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(3.5, -16, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawFloaters(ctx, s) {
  for (const f of s.floaters) {
    const { cx, cy } = tileCenter(f.x, f.y);
    const rise = f.staged ? 0 : (1 - f.life) * 44;
    ctx.save();
    ctx.globalAlpha = f.staged ? 1 : Math.min(1, f.life * 2);
    ctx.font = `700 ${f.big ? 30 : 23}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,16,26,0.85)';
    const yy = cy - 58 - rise;
    ctx.strokeText(f.text, cx, yy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, yy);
    ctx.restore();
  }
}

// The three overlay signals, drawn with the same colours the board uses.
function drawLegend(ctx, x, y) {
  ctx.fillStyle = OVERLAY.moveFill;
  ctx.fillRect(x, y - 9, 18, 18);
  ctx.strokeStyle = OVERLAY.moveEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y - 9, 18, 18);
  text(ctx, 'move', x + 24, y, 14, '#cfe0ee');

  const bx = x + 92;
  ctx.strokeStyle = OVERLAY.attackEdge;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const [ox, oy, dx, dy] of [[0, -9, 1, 1], [18, -9, -1, 1], [0, 9, 1, -1], [18, 9, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(bx + ox + dx * 7, y + oy);
    ctx.lineTo(bx + ox, y + oy);
    ctx.lineTo(bx + ox, y + oy + dy * 7);
    ctx.stroke();
  }
  text(ctx, 'attack range', bx + 24, y, 14, '#cfe0ee');

  const hx = x + 252;
  ctx.strokeStyle = OVERLAY.healEdge;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hx, y); ctx.lineTo(hx + 16, y);
  ctx.moveTo(hx + 8, y - 8); ctx.lineTo(hx + 8, y + 8);
  ctx.stroke();
  text(ctx, 'mend', hx + 22, y, 14, '#cfe0ee');
}

function drawPanel(ctx, s) {
  const x = 808, w = 448;
  ctx.fillStyle = PANEL;
  rr(ctx, x, 108, w, 576, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,161,58,0.5)';
  ctx.lineWidth = 2;
  rr(ctx, x, 108, w, 576, 12);
  ctx.stroke();

  let y = 136;
  const focus = s.preview?.defender ?? s.hoverUnit ?? s.selected;
  if (focus) {
    const c = CLASSES[focus.cls];
    drawSilhouette(ctx, focus, x + 44, y + 22, 1.05);
    text(ctx, focus.name, x + 84, y + 6, 24, focus.side === 'player' ? '#ffd98a' : '#ff9d8a', 'left', '700');
    text(ctx, `Lv${focus.level} · HP ${focus.hp}/${focus.maxHp} · ATK ${focus.atk} · DEF ${focus.def}`,
      x + 84, y + 30, 16, '#cfe0ee');
    text(ctx, `MOVE ${focus.move} · RANGE ${c.range[0]}-${c.range[1]} · SPEED ${focus.speed}`,
      x + 84, y + 50, 16, '#cfe0ee');
    y += 78;
    for (const line of wrap(c.blurb, 52)) {
      text(ctx, line, x + 24, y, 15, '#9fb6c9');
      y += 20;
    }
    y += 6;
  } else {
    text(ctx, 'Select a keeper', x + 24, y + 8, 23, '#ffd98a', 'left', '700');
    text(ctx, 'Blue tiles: where they can move.', x + 24, y + 40, 16, '#cfe0ee');
    text(ctx, 'Red brackets: what they can hit.', x + 24, y + 64, 16, '#cfe0ee');
    y += 92;
  }

  if (s.preview && s.selected) {
    const p = s.preview;
    ctx.fillStyle = 'rgba(120, 40, 32, 0.55)';
    rr(ctx, x + 16, y, w - 32, 128, 10);
    ctx.fill();
    ctx.strokeStyle = '#ff7a66';
    ctx.lineWidth = 2;
    rr(ctx, x + 16, y, w - 32, 128, 10);
    ctx.stroke();
    text(ctx, `${s.selected.name}  →  ${p.defender.name}`, x + 32, y + 24, 19, '#ffffff', 'left', '700');
    text(ctx, `Hit ${p.hit}%    Damage ${p.dmg}${p.lethal ? '   LETHAL!' : ''}`,
      x + 32, y + 52, 23, p.lethal ? '#ffd98a' : '#ffffff', 'left', '700');
    text(ctx, `Expected ${p.expected} damage after hit chance`,
      x + 32, y + 76, 15, '#e8b8ac');
    text(ctx, p.counter
      ? `Counter: ${p.counter.hit}% for ${p.counter.dmg}${p.counter.lethal ? ' — WOULD KILL YOU' : ''}`
      : 'No counterattack',
      x + 32, y + 98, 17, p.counter?.lethal ? '#ffd98a' : '#ffc9bd', 'left', p.counter?.lethal ? '700' : '600');
    text(ctx, p.notes.join(' · ') || 'Clean shot', x + 32, y + 118, 13.5, '#e8b8ac');
    y += 142;
  } else if (s.healPreview) {
    ctx.fillStyle = 'rgba(32, 90, 52, 0.55)';
    rr(ctx, x + 16, y, w - 32, 74, 10);
    ctx.fill();
    text(ctx, `Mend ${s.healPreview.name}: +${Math.min(7, s.healPreview.maxHp - s.healPreview.hp)} HP`,
      x + 32, y + 28, 21, '#c9f5d4', 'left', '700');
    text(ctx, 'Click to heal instead of attacking', x + 32, y + 54, 15, '#a8dcb4');
    y += 88;
  }

  // board legend + this map's terrain plan, always on screen so the
  // overlays explain themselves in every screenshot
  drawLegend(ctx, x + 24, 428);
  if (s.map.tip) {
    for (const [i, line] of wrap(s.map.tip, 54).entries()) {
      text(ctx, line, x + 24, 454 + i * 18, 13.5, '#8fa6b8');
    }
  }

  // battle log
  text(ctx, 'BATTLE LOG', x + 24, 496, 14, '#8fa6b8');
  const lines = s.log.slice(-6);
  lines.forEach((line, i) => {
    text(ctx, line, x + 24, 512 + i * 21, 15.5, i === lines.length - 1 ? INK : '#93a9bc');
  });

  drawButton(ctx, BUTTONS.endTurn, s.phase === 'player' && !s.anim && s.screen === 'play', '#e8a13a', '#2b1d08');
  drawButton(ctx, BUTTONS.wait, !!s.selected && !s.anim && s.phase === 'player', '#33506b', INK);
  text(ctx, 'Click unit → move → click enemy to attack · E end turn · P pause · M mute',
    x + w / 2, 706, 13.5, '#7d94a9', 'center');
}

function drawButton(ctx, b, enabled, fill, ink) {
  ctx.save();
  if (!enabled) ctx.globalAlpha = 0.4;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 19, ink, 'center', '700');
  ctx.restore();
}

function drawBanner(ctx, s) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, s.banner.life * 2);
  ctx.fillStyle = 'rgba(10, 20, 32, 0.82)';
  ctx.fillRect(0, 300, 800, 84);
  ctx.fillStyle = '#e8a13a';
  ctx.fillRect(0, 300, 800, 3);
  ctx.fillRect(0, 381, 800, 3);
  text(ctx, s.banner.text, 400, 343, 40, '#ffd98a', 'center', '700');
  ctx.restore();
}

function drawMenu(ctx, s) {
  ctx.fillStyle = 'rgba(8, 16, 28, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'FOGBOUND LIGHT', VIEW_W / 2, 150, 76, '#ffd98a', 'center', '700');
  text(ctx, 'Four keepers. One lighthouse. The fog is coming ashore.',
    VIEW_W / 2, 212, 24, INK, 'center');
  const lines = [
    'Move on blue tiles, strike inside red brackets — every shot previews',
    'its hit chance, damage and counter before you commit.',
    'Forest hides you, high rock extends your reach, the warden shields',
    'neighbours, and a lantern mace shoves pirates into the sea.',
    'Three maps: rout the fog, race the causeway, hold the light.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, 272 + i * 32, 20, '#cfe0ee', 'center'));
  // the four keepers on parade
  const parade = ['keeper', 'harpooner', 'tidecaller', 'warden'];
  parade.forEach((cls, i) => {
    const fake = { cls, side: 'player' };
    drawSilhouette(ctx, fake, VIEW_W / 2 - 180 + i * 120, 462, 1.5);
    text(ctx, CLASSES[cls].name.replace('Breakwater ', ''), VIEW_W / 2 - 180 + i * 120, 506, 15, '#ffd98a', 'center');
  });
  drawButton(ctx, BUTTONS.start, true, '#e8a13a', '#2b1d08');
  text(ctx, 'Mouse + keyboard · E end turn · W wait · P pause · M mute',
    VIEW_W / 2, 622, 16, '#8fa6b8', 'center');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 16, 28, 0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 320, 54, '#ffd98a', 'center', '700');
  text(ctx, 'P or Esc to resume · R restart map', VIEW_W / 2, 380, 20, INK, 'center');
}

function drawEndScreen(ctx, s) {
  ctx.fillStyle = s.screen === 'won' ? 'rgba(20, 34, 20, 0.66)' : 'rgba(34, 14, 14, 0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = s.screen === 'won';
  text(ctx, won ? (s.campaignDone ? 'THE LIGHT HOLDS' : 'MAP CLEARED') : 'THE FOG TAKES THE SHORE',
    VIEW_W / 2, 240, 56, won ? '#ffd98a' : '#ff9d8a', 'center', '700');
  text(ctx, s.endText, VIEW_W / 2, 308, 23, INK, 'center');
  text(ctx, `Turns taken: ${s.turn} · Keepers standing: ${s.units.filter((u) => u.alive && u.side === 'player').length}/4`,
    VIEW_W / 2, 356, 20, '#cfe0ee', 'center');
  if (won && !s.campaignDone) drawButton(ctx, BUTTONS.next, true, '#e8a13a', '#2b1d08');
  else drawButton(ctx, BUTTONS.retry, true, '#e8a13a', '#2b1d08');
}

function wrap(str, width) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width) { lines.push(line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}
