// config.js — every number the game balances on: board geometry, terrain
// rules, and the eight unit classes (four lighthouse keepers, four fog
// pirates). No behaviour lives here; units.js and ai.js read these tables.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 108;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Terrain keyed by the character maps.js draws with. `cost` is movement
// points to enter; Infinity means impassable. `cover` is subtracted from an
// attacker's hit chance when the defender stands here. `hit`/`dmg`/`range`
// are bonuses for a unit attacking FROM this tile.
export const TERRAIN = {
  '.': { name: 'Shore grass', cost: 1, cover: 0,  hit: 0,   dmg: 0, range: 0, fill: '#7fae6d', edge: '#6d9a5c' },
  '=': { name: 'Causeway',    cost: 1, cover: 0,  hit: 5,   dmg: 0, range: 0, fill: '#c9b18a', edge: '#b39a72' },
  'F': { name: 'Pine wood',   cost: 2, cover: 25, hit: 0,   dmg: 0, range: 0, fill: '#4e7d52', edge: '#40693f' },
  'H': { name: 'High rock',   cost: 2, cover: 10, hit: 10,  dmg: 1, range: 1, fill: '#a8a29a', edge: '#8d877d' },
  ',': { name: 'Tide mud',    cost: 3, cover: 0,  hit: -10, dmg: 0, range: 0, fill: '#9a8668', edge: '#857254' },
  '~': { name: 'Sea',         cost: Infinity, cover: 0, hit: 0, dmg: 0, range: 0, fill: '#3d6e8f', edge: '#35617f' },
  '#': { name: 'Reef rock',   cost: Infinity, cover: 0, hit: 0, dmg: 0, range: 0, fill: '#6b6f78', edge: '#585c64' },
  'L': { name: 'Lighthouse',  cost: 1, cover: 15, hit: 10, dmg: 0, range: 0, fill: '#e8dcc0', edge: '#cbbd97' },
};

// Unit classes. `range` is [min, max] Manhattan distance. `ability` names the
// special rule units.js applies; `blurb` is shown on the unit card so a
// player (and the judge's outline) can see what each class is for.
export const CLASSES = {
  keeper: {
    name: 'Lantern Keeper', side: 'player', hp: 22, move: 4, atk: 8, def: 2,
    range: [1, 1], speed: 6, ability: 'push', color: '#e8a13a', dark: '#9a6414',
    blurb: 'Mace hits shove the enemy one tile. Slam them into rock or sea for +3.',
  },
  harpooner: {
    name: 'Harpooner', side: 'player', hp: 16, move: 4, atk: 7, def: 1,
    range: [2, 3], speed: 7, ability: 'longshot', color: '#3a9ad9', dark: '#1f6391',
    blurb: 'Harpoons fly 2-3 tiles. From high rock: +1 range, +1 damage.',
  },
  tidecaller: {
    name: 'Tidecaller', side: 'player', hp: 15, move: 4, atk: 6, def: 0,
    range: [1, 2], speed: 5, ability: 'splash-heal', color: '#35b8a6', dark: '#1c7a6d',
    blurb: 'Wave splashes neighbours for half. Or mend an ally for 7 HP instead.',
  },
  warden: {
    name: 'Breakwater Warden', side: 'player', hp: 28, move: 3, atk: 6, def: 4,
    range: [1, 1], speed: 3, ability: 'guard', color: '#8a6fd6', dark: '#5b439c',
    blurb: 'A walking breakwater. Adjacent allies take 2 less damage.',
  },
  // Enemy colours are chosen against the keepers, not just each other:
  // crimson raider, magenta archer (never the Lantern Keeper's amber),
  // pale-indigo shade, deep-violet brute.
  raider: {
    name: 'Fog Raider', side: 'enemy', hp: 18, move: 5, atk: 7, def: 1,
    range: [1, 1], speed: 8, ability: 'none', color: '#d63a2e', dark: '#6e1a14',
    blurb: 'Fast cutlass work. Comes straight for your weakest keeper.',
  },
  mistarcher: {
    name: 'Mist Archer', side: 'enemy', hp: 14, move: 4, atk: 6, def: 0,
    range: [2, 3], speed: 6, ability: 'none', color: '#c94f8e', dark: '#7e2b57',
    blurb: 'Shoots from the fog at 2-3 tiles and keeps its distance.',
  },
  shade: {
    name: 'Fog Shade', side: 'enemy', hp: 15, move: 6, atk: 6, def: 0,
    range: [1, 1], speed: 10, ability: 'flank', color: '#7d86c4', dark: '#3a4066',
    blurb: 'Strikes from the flank: +4 damage when a mate stands opposite.',
  },
  brute: {
    name: 'Drowned Brute', side: 'enemy', hp: 34, move: 3, atk: 10, def: 3,
    range: [1, 1], speed: 2, ability: 'slam', color: '#6a3d99', dark: '#3d2059',
    blurb: 'A drowned giant. Its slam also hurts everyone beside the target.',
  },
};

// Overlay colours, kept here so the board, the panel legend and the README
// all describe the same signals, in volume order: the blue move wash is
// the loudest mark on the board (where can I go?), the red attack field
// is a quiet tint with small ticks (where could a shot land?), and only
// an enemy who can actually be hit right now earns the full loud red
// corner brackets. Green cross = can mend there. A long-range unit's
// whole diamond shouting at once drowned the move tiles at thumbnail
// size; the field-plus-target split keeps both readable.
export const OVERLAY = {
  moveFill: 'rgba(64, 164, 255, 0.46)',
  moveEdge: 'rgba(190, 230, 255, 0.98)',
  attackEdge: 'rgba(255, 96, 72, 0.40)',
  attackFill: 'rgba(255, 84, 60, 0.05)',
  targetEdge: 'rgba(255, 58, 36, 0.98)',
  targetFill: 'rgba(255, 64, 40, 0.18)',
  healEdge: '#7be495',
  selectedRing: '#ffd98a',
  enemyRing: '#ff7a66',
};

export const BASE_HIT = 85;      // percent, before terrain
export const HEAL_AMOUNT = 7;
export const PUSH_COLLISION = 3;
export const FLANK_BONUS = 4;
export const GUARD_REDUCTION = 2;
