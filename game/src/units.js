// units.js — the rules of a battle: who a unit is, where it can move
// (Dijkstra over terrain costs), what it can hit from a tile, and exactly
// how an attack resolves. previewCombat and resolveAttack share one
// calculation, so the damage preview never lies about the odds.

import { COLS, ROWS, TERRAIN, CLASSES, BASE_HIT, HEAL_AMOUNT, PUSH_COLLISION, FLANK_BONUS, GUARD_REDUCTION } from './config.js';

let nextId = 1;

export function createUnit(cls, x, y, carry) {
  const c = CLASSES[cls];
  const level = carry?.level ?? 1;
  const maxHp = c.hp + (level - 1) * 3;
  return {
    id: nextId++, cls, side: c.side, x, y, px: x, py: y,
    name: c.name, maxHp,
    hp: carry ? Math.min(maxHp, Math.ceil(carry.hp + maxHp * 0.5)) : maxHp,
    atk: c.atk + (level - 1), def: c.def, move: c.move, speed: c.speed,
    level, xp: carry?.xp ?? 0,
    moved: false, acted: false, alive: true, flash: 0,
  };
}

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (map, x, y) => TERRAIN[map.rows[y][x]];
export const unitAt = (units, x, y) => units.find((u) => u.alive && u.x === x && u.y === y);
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Dijkstra from the unit's tile. Enemies block passage; allies can be
// passed through but not stopped on. Returns a Map key -> {x, y, cost, path}
// for every tile the unit may end its move on (including staying put).
export function moveRange(map, units, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > (best.get(key(cur.x, cur.y))?.cost ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(map, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const blocker = unitAt(units, x, y);
      if (blocker && blocker.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (cost < (best.get(k)?.cost ?? Infinity)) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of best) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

// Effective [min, max] attack range from a tile: high rock extends the
// reach of anyone whose weapon already travels (range max >= 2).
export function rangeFrom(map, unit, x, y) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = hi >= 2 ? terrainAt(map, x, y).range : 0;
  return [lo, hi + bonus];
}

export function attackTiles(map, unit, x, y) {
  const [lo, hi] = rangeFrom(map, unit, x, y);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
    }
  return tiles;
}

export function targetsFrom(map, units, unit, x, y) {
  const [lo, hi] = rangeFrom(map, unit, x, y);
  return units.filter((u) => u.alive && u.side !== unit.side &&
    Math.abs(u.x - x) + Math.abs(u.y - y) >= lo &&
    Math.abs(u.x - x) + Math.abs(u.y - y) <= hi);
}

function flanked(units, attacker, defender) {
  if (CLASSES[attacker.cls].ability !== 'flank') return false;
  const ox = defender.x + (defender.x - attacker.x);
  const oy = defender.y + (defender.y - attacker.y);
  const mate = unitAt(units, ox, oy);
  return !!mate && mate.side === attacker.side;
}

function guarded(units, defender) {
  return units.some((u) => u.alive && u !== defender && u.side === defender.side &&
    CLASSES[u.cls].ability === 'guard' && manhattan(u, defender) === 1);
}

// One honest forecast: hit chance, damage if it lands, and the counter the
// defender would answer with. Terrain, flank and guard all show their work
// in `notes`, which the preview panel prints verbatim.
export function previewCombat(map, units, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const atkTile = terrainAt(map, fromX, fromY);
  const defTile = terrainAt(map, defender.x, defender.y);
  const notes = [];
  let hit = BASE_HIT + atkTile.hit - defTile.cover;
  if (defTile.cover) notes.push(`${defTile.name} cover -${defTile.cover}%`);
  if (atkTile.hit) notes.push(`${atkTile.name} ${atkTile.hit > 0 ? '+' : ''}${atkTile.hit}% to hit`);
  hit = Math.max(5, Math.min(100, hit));
  let dmg = Math.max(1, attacker.atk + atkTile.dmg - defender.def);
  if (atkTile.dmg) notes.push(`high ground +${atkTile.dmg} dmg`);
  if (flanked(units, attacker, defender)) { dmg += FLANK_BONUS; notes.push(`flanked +${FLANK_BONUS} dmg`); }
  if (guarded(units, defender)) { dmg = Math.max(1, dmg - GUARD_REDUCTION); notes.push(`warden guard -${GUARD_REDUCTION} dmg`); }
  const ability = CLASSES[attacker.cls].ability;
  if (ability === 'push') notes.push('hit shoves target back');
  if (ability === 'splash-heal') notes.push('splashes neighbours for half');
  if (ability === 'slam') notes.push('slam hurts neighbours too');

  let counter = null;
  const [clo, chi] = rangeFrom(map, defender, defender.x, defender.y);
  const dist = Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY);
  if (dist >= clo && dist <= chi && defender.hp > dmg) {
    const cHit = Math.max(5, Math.min(100, BASE_HIT + defTile.hit - atkTile.cover));
    let cDmg = Math.max(1, defender.atk + defTile.dmg - attacker.def);
    if (guarded(units, attacker)) cDmg = Math.max(1, cDmg - GUARD_REDUCTION);
    counter = { hit: cHit, dmg: cDmg, lethal: cDmg >= attacker.hp };
    if (counter.lethal) notes.push('counter would kill you');
  }
  // Expected damage folds the hit chance in, so a 60% shot for 10 and a
  // 100% shot for 6 can be compared at a glance in the preview panel.
  const expected = Math.round((hit / 100) * dmg * 10) / 10;
  return { hit, dmg, expected, lethal: dmg >= defender.hp, counter, notes };
}

// Resolve one attack (and its counter). Mutates hp/positions and returns a
// list of events {kind, unit, text} for floaters, sound and the battle log.
// A miss always says why: cover, mud, or plain fog.
export function resolveAttack(map, units, attacker, defender, rng) {
  const events = [];
  const strike = (att, def, isCounter) => {
    const p = previewCombat(map, units, att, def);
    const rolled = rng.roll(p.hit);
    if (!rolled.hit) {
      const cover = terrainAt(map, def.x, def.y).cover;
      const footing = terrainAt(map, att.x, att.y).hit;
      const why = cover >= 20 ? 'COVER!'
        : cover > 0 ? 'MISSED — cover'
        : footing < 0 ? 'MISSED — mud footing'
        : 'MISSED in the fog';
      events.push({
        kind: 'miss', unit: def, text: why, by: att,
        roll: rolled.value, percent: rolled.percent,
      });
      return false;
    }
    def.hp -= p.dmg;
    def.flash = 1;
    events.push({ kind: 'hit', unit: def, text: `-${p.dmg}`, by: att, counter: isCounter });
    const ability = CLASSES[att.cls].ability;
    if (ability === 'splash-heal' || ability === 'slam') {
      for (const other of units) {
        if (!other.alive || other === def || other.side !== def.side) continue;
        if (manhattan(other, def) !== 1) continue;
        const splash = Math.max(1, Math.floor(p.dmg / 2));
        other.hp -= splash;
        other.flash = 1;
        events.push({ kind: 'hit', unit: other, text: `-${splash} splash`, by: att });
      }
    }
    if (ability === 'push' && def.hp > 0) {
      const dx = Math.sign(def.x - att.x), dy = Math.sign(def.y - att.y);
      const nx = def.x + dx, ny = def.y + dy;
      const blocked = !inBoard(nx, ny) || !Number.isFinite(terrainAt(map, nx, ny).cost) || !!unitAt(units, nx, ny);
      if (blocked) {
        def.hp -= PUSH_COLLISION;
        events.push({ kind: 'hit', unit: def, text: `SLAM -${PUSH_COLLISION}`, by: att });
      } else {
        def.x = nx; def.y = ny;
        events.push({ kind: 'push', unit: def, text: 'SHOVED!', by: att });
      }
    }
    return true;
  };

  strike(attacker, defender, false);
  for (const u of units) if (u.alive && u.hp <= 0) {
    u.alive = false;
    events.push({ kind: 'death', unit: u, text: u.side === 'enemy' ? 'DRIVEN OFF!' : 'FALLEN!' });
    gainXp(attacker, u.side === 'enemy' ? 40 : 0, events);
  }
  if (defender.alive) {
    const p = previewCombat(map, units, attacker, defender);
    if (p.counter) {
      strike(defender, attacker, true);
      if (attacker.alive && attacker.hp <= 0) {
        attacker.alive = false;
        events.push({ kind: 'death', unit: attacker, text: attacker.side === 'enemy' ? 'DRIVEN OFF!' : 'FALLEN!' });
      }
    }
  }
  gainXp(attacker, 10, events);
  return events;
}

export function resolveHeal(healer, ally) {
  const amount = Math.min(HEAL_AMOUNT, ally.maxHp - ally.hp);
  ally.hp += amount;
  const events = [{ kind: 'heal', unit: ally, text: `+${amount} HP`, by: healer }];
  gainXp(healer, 15, events);
  return events;
}

function gainXp(unit, amount, events) {
  if (!amount || unit.side !== 'player') return;
  unit.xp += amount;
  if (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level += 1;
    unit.maxHp += 3;
    unit.hp += 3;
    unit.atk += 1;
    events.push({ kind: 'level', unit, text: 'LEVEL UP!' });
  }
}

export function turnOrder(units) {
  return units.filter((u) => u.alive).slice().sort((a, b) => b.speed - a.speed || a.id - b.id);
}
