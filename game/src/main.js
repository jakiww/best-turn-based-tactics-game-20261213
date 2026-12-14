// main.js — the conductor. It owns the battle state and the turn flow:
// select a keeper, preview the move, preview the shot, commit, watch the
// fog pirates answer. Rules live in units.js, enemy brains in ai.js,
// drawing in render.js; this file only sequences them. It also stages the
// deterministic ?shot= scenes the screenshots are rendered from.

import { COLS, ROWS, CLASSES } from './config.js';
import { MAPS } from './maps.js';
import { createUnit, moveRange, attackTiles, targetsFrom, previewCombat, resolveAttack, resolveHeal, unitAt, key } from './units.js';
import { planEnemyTurn } from './ai.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { sfx } from './audio.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261213);

const s = {
  screen: 'menu', mapIndex: 0, map: MAPS[0], units: [], turn: 1,
  phase: 'player', selected: null, acting: null,
  moveTiles: null, attackTiles: null, healTiles: null,
  hover: null, hoverUnit: null, preview: null, healPreview: null,
  pathPreview: null, log: [], floaters: [], banner: null, anim: null,
  time: 0, rng: makeRng(seed), carry: {}, carryAtMapStart: {},
  campaignDone: false, endText: '', staged: false,
};

function loadMap(index, carry) {
  s.mapIndex = index;
  s.map = MAPS[index];
  s.carryAtMapStart = carry;
  s.units = [
    ...s.map.players.map((p) => createUnit(p.cls, p.x, p.y, carry[p.cls])),
    ...s.map.enemies.map((e) => createUnit(e.cls, e.x, e.y)),
  ];
  s.turn = 1;
  s.phase = 'player';
  s.selected = null;
  s.acting = null;
  s.moveTiles = s.attackTiles = s.healTiles = null;
  s.preview = s.healPreview = s.pathPreview = null;
  s.floaters = [];
  s.anim = null;
  s.log = [`${s.map.name} — ${s.map.objectiveText}.`];
}

function logLine(line) {
  s.log.push(line);
  if (s.log.length > 30) s.log.shift();
}

function banner(text) {
  s.banner = { text, life: 1.6 };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function animateMove(unit, path) {
  if (!path || path.length < 2) { unit.px = unit.x; unit.py = unit.y; return; }
  s.anim = { kind: 'move', unit };
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 9;
    for (let k = 1; k <= steps; k++) {
      unit.px = from.x + (to.x - from.x) * (k / steps);
      unit.py = from.y + (to.y - from.y) * (k / steps);
      await sleep(16);
    }
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
  s.anim = null;
}

async function animateStrike(attacker, defender, events) {
  s.anim = { kind: 'strike', unit: attacker };
  const dx = Math.sign(defender.x - attacker.x) * 0.28;
  const dy = Math.sign(defender.y - attacker.y) * 0.28;
  for (let k = 0; k < 5; k++) { attacker.px += dx / 5; attacker.py += dy / 5; await sleep(16); }
  const hit = events.some((e) => e.kind === 'hit' && e.by === attacker);
  if (events.some((e) => e.kind === 'push')) sfx.push();
  else if (hit) sfx.hit(); else sfx.miss();
  spawnFloaters(events);
  for (const e of events) {
    if (e.kind === 'death') { sfx.death(); logLine(`${e.unit.name} ${e.unit.side === 'enemy' ? 'is driven into the fog.' : 'has fallen.'}`); }
    if (e.kind === 'level') sfx.level();
    if (e.kind === 'heal') sfx.heal();
  }
  await sleep(420);
  attacker.px = attacker.x; attacker.py = attacker.y;
  for (const u of s.units) { u.px = u.x; u.py = u.y; }
  s.anim = null;
}

function spawnFloaters(events) {
  for (const e of events) {
    const colors = { hit: '#ffd0a8', miss: '#cfe6ff', heal: '#9fe8b0', death: '#ffffff', push: '#ffe9a8', level: '#ffd98a' };
    s.floaters.push({
      x: e.unit.x, y: e.unit.y, text: e.text,
      color: colors[e.kind] ?? '#ffffff', life: 1.15,
      big: e.kind === 'death' || e.kind === 'level',
    });
  }
}

function refreshOverlays() {
  const u = s.selected;
  s.preview = null;
  s.healPreview = null;
  s.pathPreview = null;
  if (!u || s.phase !== 'player') { s.moveTiles = s.attackTiles = s.healTiles = null; return; }
  s.moveTiles = u.moved ? null : moveRange(s.map, s.units, u);
  s.attackTiles = attackTiles(s.map, u, u.x, u.y);
  s.healTiles = null;
  if (CLASSES[u.cls].ability === 'splash-heal') {
    s.healTiles = s.units
      .filter((a) => a.alive && a.side === 'player' && a !== u && a.hp < a.maxHp &&
        Math.abs(a.x - u.x) + Math.abs(a.y - u.y) <= 2)
      .map((a) => ({ x: a.x, y: a.y, unit: a }));
    if (!s.healTiles.length) s.healTiles = null;
  }
  updateHoverPreview();
}

function updateHoverPreview() {
  s.preview = null;
  s.healPreview = null;
  s.pathPreview = null;
  if (!s.selected || !s.hover || s.anim) return;
  const target = unitAt(s.units, s.hover.x, s.hover.y);
  if (target && target.side === 'enemy' &&
      targetsFrom(s.map, s.units, s.selected, s.selected.x, s.selected.y).includes(target)) {
    s.preview = { ...previewCombat(s.map, s.units, s.selected, target), defender: target };
  } else if (target && s.healTiles?.some((t) => t.unit === target)) {
    s.healPreview = target;
  } else if (s.moveTiles?.has(key(s.hover.x, s.hover.y))) {
    s.pathPreview = s.moveTiles.get(key(s.hover.x, s.hover.y)).path;
  }
}

function select(unit) {
  s.selected = unit;
  if (unit) sfx.select();
  refreshOverlays();
}

function finishUnit(unit) {
  unit.acted = true;
  unit.moved = true;
  if (s.selected === unit) s.selected = null;
  refreshOverlays();
  if (checkEnd()) return;
  const players = s.units.filter((u) => u.alive && u.side === 'player');
  if (players.every((u) => u.acted) && s.phase === 'player' && s.screen === 'play') {
    setTimeout(() => { if (s.phase === 'player' && s.screen === 'play' && !s.anim) endPlayerTurn(); }, 450);
  }
}

async function playerAttack(target) {
  const attacker = s.selected;
  s.preview = null;
  const events = resolveAttack(s.map, s.units, attacker, target, s.rng);
  const dealt = events.filter((e) => e.kind === 'hit' && e.by === attacker && e.unit === target)
    .reduce((sum, e) => sum + parseInt(e.text.replace(/\D/g, '') || 0), 0);
  const miss = events.find((e) => e.kind === 'miss' && e.by === attacker);
  logLine(dealt ? `${attacker.name} hits ${target.name} for ${dealt}.`
                : `${attacker.name} swings at ${target.name} — ${miss.text.toLowerCase()} (rolled ${miss.roll} vs ${miss.percent}%).`);
  await animateStrike(attacker, target, events);
  finishUnit(attacker);
}

async function playerHeal(ally) {
  const healer = s.selected;
  const events = resolveHeal(healer, ally);
  logLine(`${healer.name} mends ${ally.name} (${events[0].text}).`);
  spawnFloaters(events);
  sfx.heal();
  await sleep(380);
  finishUnit(healer);
}

async function onTile(tile) {
  sfx.unlock();
  if (s.screen !== 'play' || s.phase !== 'player' || s.anim || !tile) return;
  const clicked = unitAt(s.units, tile.x, tile.y);

  if (s.selected) {
    if (clicked && clicked.side === 'enemy' &&
        targetsFrom(s.map, s.units, s.selected, s.selected.x, s.selected.y).includes(clicked)) {
      await playerAttack(clicked);
      return;
    }
    if (clicked && s.healTiles?.some((t) => t.unit === clicked)) {
      await playerHeal(clicked);
      return;
    }
    if (!s.selected.moved && s.moveTiles?.has(key(tile.x, tile.y)) &&
        !(tile.x === s.selected.x && tile.y === s.selected.y)) {
      const node = s.moveTiles.get(key(tile.x, tile.y));
      const unit = s.selected;
      await animateMove(unit, node.path);
      unit.moved = true;
      logLine(`${unit.name} moves to ${terrainName(tile.x, tile.y)}.`);
      if (checkEnd()) return;
      refreshOverlays();
      const canAct = targetsFrom(s.map, s.units, unit, unit.x, unit.y).length > 0 || s.healTiles;
      if (!canAct) finishUnit(unit);
      return;
    }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) select(clicked);
  else if (clicked === s.selected) select(null);
  else if (!clicked) select(null);
}

function terrainName(x, y) {
  return { '.': 'the shore grass', '=': 'the causeway', F: 'the pine wood', H: 'high rock', ',': 'the tide mud', L: 'the lighthouse' }[s.map.rows[y][x]] ?? 'the shore';
}

async function endPlayerTurn() {
  if (s.phase !== 'player' || s.anim || s.screen !== 'play') return;
  select(null);
  s.phase = 'enemy';
  banner('FOG PIRATES');
  sfx.turn();
  await sleep(750);
  for (const enemy of s.units.filter((u) => u.alive && u.side === 'enemy')) {
    if (s.screen !== 'play') return;
    s.acting = enemy;
    const plan = planEnemyTurn(s.map, s.units, enemy);
    await animateMove(enemy, plan.path);
    if (plan.target && plan.target.alive) {
      const events = resolveAttack(s.map, s.units, enemy, plan.target, s.rng);
      const dealt = events.filter((e) => e.kind === 'hit' && e.by === enemy && e.unit === plan.target)
        .reduce((sum, e) => sum + parseInt(e.text.replace(/\D/g, '') || 0), 0);
      const miss = events.find((e) => e.kind === 'miss' && e.by === enemy);
      logLine(dealt ? `${enemy.name} hits ${plan.target.name} for ${dealt}.`
                    : `${enemy.name} lunges at ${plan.target.name} — ${miss.text.toLowerCase()} (rolled ${miss.roll} vs ${miss.percent}%).`);
      await animateStrike(enemy, plan.target, events);
    }
    enemy.acted = true;
    if (checkEnd()) { s.acting = null; return; }
    await sleep(180);
  }
  s.acting = null;
  s.turn += 1;
  if (s.map.objective === 'survive' && s.turn > s.map.surviveTurns) { winMap('Dawn breaks. The light never went out.'); return; }
  s.phase = 'player';
  for (const u of s.units) { u.moved = false; u.acted = false; }
  banner(`TURN ${s.turn} — YOUR MOVE`);
  sfx.turn();
  logLine(`— Turn ${s.turn} —`);
}

function checkEnd() {
  const players = s.units.filter((u) => u.alive && u.side === 'player');
  const enemies = s.units.filter((u) => u.alive && u.side === 'enemy');
  if (!players.length) {
    s.screen = 'lost';
    s.endText = 'Every keeper has fallen, and the lamp goes dark.';
    sfx.lose();
    return true;
  }
  if (!enemies.length) { winMap('The fog pulls back from the shore.'); return true; }
  if (s.map.objective === 'reach' &&
      players.some((u) => s.map.rows[u.y][u.x] === 'L')) {
    winMap('A keeper reaches the lighthouse and the lamp flares bright.');
    return true;
  }
  return false;
}

function winMap(text) {
  s.carry = {};
  for (const u of s.units.filter((u) => u.side === 'player')) {
    if (u.alive) s.carry[u.cls] = { level: u.level, xp: u.xp, hp: u.hp };
  }
  s.campaignDone = s.mapIndex >= MAPS.length - 1;
  s.endText = text;
  s.screen = 'won';
  sfx.win();
}

function startCampaign() {
  s.rng = makeRng(seed);
  loadMap(0, {});
  s.screen = 'play';
  banner('MAP 1 · FIRST FOG');
}

function onButton(name) {
  sfx.unlock();
  // The menu / next-map / retry / play-again buttons share one rectangle,
  // so a click reports whichever name input.js finds first. Treat all
  // four as "the primary button" and let the screen decide what it means.
  const primary = ['start', 'next', 'retry', 'again'].includes(name);
  if (primary && s.screen === 'menu') startCampaign();
  else if (primary && s.screen === 'won' && !s.campaignDone) {
    loadMap(s.mapIndex + 1, s.carry);
    s.screen = 'play';
    banner(s.map.name.toUpperCase());
  } else if (primary && (s.screen === 'lost' || (s.screen === 'won' && s.campaignDone))) {
    startCampaign();
  } else if (name === 'endTurn') endPlayerTurn();
  else if (name === 'wait' && s.selected && !s.anim && s.phase === 'player') {
    logLine(`${s.selected.name} holds position.`);
    finishUnit(s.selected);
  }
}

attachInput(canvas, {
  onHover(tile) {
    s.hover = tile;
    s.hoverUnit = tile ? unitAt(s.units, tile.x, tile.y) ?? null : null;
    updateHoverPreview();
  },
  onTile,
  onButton,
  onCancel() { select(null); },
  onPause() {
    if (s.screen === 'play') s.screen = 'pause';
    else if (s.screen === 'pause') s.screen = 'play';
  },
  onMute() { logLine(sfx.toggleMute() ? 'Sound off.' : 'Sound on.'); },
  onRestart() {
    if (s.screen === 'play' || s.screen === 'pause' || s.screen === 'lost') {
      loadMap(s.mapIndex, s.carryAtMapStart);
      s.screen = 'play';
      banner(s.map.name.toUpperCase());
    }
  },
  onConfirm(tile) {
    if (s.screen === 'menu') onButton('start');
    else if (s.screen === 'won') onButton(s.campaignDone ? 'retry' : 'next');
    else if (s.screen === 'lost') onButton('retry');
    else if (s.screen === 'play' && tile) onTile(tile);   // keyboard cursor
  },
  onCycle() {
    if (s.screen !== 'play' || s.phase !== 'player' || s.anim) return;
    const ready = s.units.filter((u) => u.alive && u.side === 'player' && !u.acted);
    if (!ready.length) return;
    const i = ready.indexOf(s.selected);
    select(ready[(i + 1) % ready.length]);
  },
});

// ---- deterministic screenshot staging -------------------------------------
function stageShot(name) {
  s.staged = true;
  const place = (cls, x, y, hp) => {
    const u = s.units.find((unit) => unit.cls === cls && !unit.placed);
    u.x = x; u.y = y; u.px = x; u.py = y; u.placed = true;
    if (hp) u.hp = hp;
    return u;
  };
  if (name === 'menu') {
    loadMap(0, {});
    s.screen = 'menu';
    return;
  }
  if (name === 'map2') {
    loadMap(1, { keeper: { level: 2, xp: 40, hp: 20 }, harpooner: { level: 2, xp: 10, hp: 14 } });
    s.screen = 'play';
    s.turn = 3;
    place('keeper', 6, 5); place('harpooner', 4, 5, 11);
    place('tidecaller', 7, 6); const warden = place('warden', 6, 4, 24);
    place('raider', 6, 3, 12); place('mistarcher', 3, 2); place('mistarcher', 9, 2);
    place('shade', 8, 5); place('raider', 4, 4, 9); place('brute', 6, 2, 30);
    s.log = ['— Turn 3 —', 'Harpooner hits Fog Raider for 6.', 'Mist Archer lunges at Tidecaller — missed.', 'Breakwater Warden holds the causeway.'];
    select(warden);
    return;
  }
  if (name === 'finale') {
    // campaign ending on map 3: the crew that held the light for six
    // turns, levels carried from maps 1-2, every pirate driven off
    loadMap(2, {
      keeper: { level: 3, xp: 30, hp: 14 }, harpooner: { level: 2, xp: 60, hp: 8 },
      tidecaller: { level: 3, xp: 10, hp: 8 }, warden: { level: 2, xp: 80, hp: 12 },
    });
    place('tidecaller', 5, 3, 19);
    place('warden', 6, 3, 28);
    place('keeper', 5, 4, 24);
    place('harpooner', 7, 2, 15);
    for (const u of s.units) if (u.side === 'enemy') u.alive = false;
    s.turn = 6;
    s.screen = 'won';
    s.campaignDone = true;
    s.endText = 'Dawn breaks over the Heart of the Mist. The light never went out.';
    s.log = ['— Turn 6 —', 'Drowned Brute is driven into the fog.', 'Tidecaller mends Breakwater Warden (+7 HP).', 'The fog pulls back from the shore.'];
    return;
  }
  // cover + preview share a staged mid-battle on map 1
  loadMap(0, {});
  s.screen = 'play';
  s.turn = 2;
  place('keeper', 4, 4, 19);
  const harpooner = place('harpooner', 5, 3);
  place('tidecaller', 3, 5, 13);
  place('warden', 6, 4, 25);
  const raider = place('raider', 8, 4, 11);
  place('raider', 9, 3);
  place('mistarcher', 10, 2);
  place('shade', 7, 5);
  place('raider', 8, 6);
  s.log = ['— Turn 2 —', 'Lantern Keeper shoves Fog Raider onto the causeway.', 'Fog Shade lunges at Breakwater Warden — COVER!', 'Harpooner takes the high rock.'];
  select(harpooner);
  if (name === 'preview') {
    s.hover = { x: raider.x, y: raider.y };
    s.hoverUnit = raider;
    updateHoverPreview();
  } else {
    s.floaters = [{ x: 7, y: 5.4, text: 'COVER!', color: '#cfe6ff', life: 1, big: false, staged: true }];
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else loadMap(0, {});

// automation hooks for play-testing (also handy for curious players)
window.__fogbound = {
  state: s,
  start: startCampaign,
  clickTile: (x, y) => onTile({ x, y }),
  endTurn: endPlayerTurn,
  selectClass(cls) {
    const u = s.units.find((unit) => unit.cls === cls && unit.alive);
    if (u) select(u);
    return u;
  },
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  s.time += dt;
  for (const f of s.floaters) if (!f.staged) f.life -= dt / 1.15;
  s.floaters = s.floaters.filter((f) => f.staged || f.life > 0);
  if (s.banner) {
    s.banner.life -= dt;
    if (s.banner.life <= 0) s.banner = null;
  }
  for (const u of s.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
  draw(ctx, s);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
