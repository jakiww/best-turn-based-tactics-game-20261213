// ai.js — how the fog pirates think. Each enemy scores every tile it can
// reach against every keeper it could hit from there: expected damage,
// a fat bonus for a kill, a taste for cover and high ground, and a fear
// of ending its turn inside a keeper's reach. Ranged pirates keep their
// distance; melee pirates hunt the weakest keeper. With no shot on offer
// they advance on the nearest keeper (or the lighthouse, on map 3).

import { terrainAt, moveRange, targetsFrom, previewCombat, manhattan, rangeFrom } from './units.js';

function dangerAt(map, units, enemy, x, y) {
  let danger = 0;
  for (const p of units) {
    if (!p.alive || p.side !== 'player') continue;
    // Real threat radius: this keeper's move plus their own weapon reach
    // from the tile they stand on (high rock stretches a harpoon), not a
    // flat guess — a warden is feared up close, a harpooner from afar.
    const reach = p.move + rangeFrom(map, p, p.x, p.y)[1];
    if (Math.abs(p.x - x) + Math.abs(p.y - y) <= reach) danger += p.atk;
  }
  return danger;
}

export function planEnemyTurn(map, units, enemy) {
  const range = moveRange(map, units, enemy);
  const players = units.filter((u) => u.alive && u.side === 'player');
  let best = null;

  for (const node of range.values()) {
    const tile = terrainAt(map, node.x, node.y);
    const groundBonus = tile.cover * 0.06 + tile.hit * 0.05;
    for (const target of targetsFrom(map, units, enemy, node.x, node.y)) {
      const p = previewCombat(map, units, enemy, target, node.x, node.y);
      let score = (p.hit / 100) * p.dmg * 2 + groundBonus;
      if (p.lethal) score += 30;
      // Ability combos: a slam into a clustered crew is worth more than the
      // headline damage, and the preview notes already say when it applies.
      if (p.notes.some((n) => n.includes('neighbours'))) {
        const clustered = units.filter((u) => u.alive && u.side === 'player' &&
          u !== target && manhattan(u, target) === 1).length;
        score += clustered * 4;
      }
      score += (1 - target.hp / target.maxHp) * 6;         // finish the wounded
      if (p.counter) score -= (p.counter.hit / 100) * p.counter.dmg * 0.8;
      score -= dangerAt(map, units, enemy, node.x, node.y) * 0.25;
      if (!best || score > best.score) best = { score, node, target };
    }
  }
  if (best) return { path: best.node.path, target: best.target };

  // No attack available: close the distance, preferring cover on the way.
  const goal = map.objective === 'survive'
    ? { x: 5, y: 3 }
    : players.slice().sort((a, b) => manhattan(enemy, a) - manhattan(enemy, b))[0];
  let bestNode = null;
  for (const node of range.values()) {
    const d = Math.abs(goal.x - node.x) + Math.abs(goal.y - node.y);
    const tile = terrainAt(map, node.x, node.y);
    const score = -d * 3 + tile.cover * 0.08 - dangerAt(map, units, enemy, node.x, node.y) * 0.15;
    if (!bestNode || score > bestNode.score) bestNode = { score, node };
  }
  return { path: bestNode.node.path, target: null };
}
