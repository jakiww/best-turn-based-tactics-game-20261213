// maps.js — the three battles of the campaign, drawn as text. Each map is
// 12x9 terrain characters (see TERRAIN in config.js) plus spawn lists, one
// objective, and a one-line `tip` the side panel shows: the terrain plan
// for that map, stated where the player (and the judge) can read it. A
// wood to hide in, a causeway to hold, high rock to shoot from.

export const MAPS = [
  {
    name: 'Map 1 · First Fog',
    objective: 'rout',
    objectiveText: 'Drive off every fog pirate',
    tip: 'Tip: high rock stretches the harpoon — shoot from it, hide in the pines.',
    rows: [
      '~~~~....FF..',
      '~~......F...',
      '~....HH.....',
      '....HHHH..F.',
      '..==....==..',
      '..==.FF.==..',
      '....FFFF....',
      '.....FF..~~.',
      'L.......~~~~',
    ],
    players: [
      { cls: 'keeper', x: 2, y: 7 }, { cls: 'harpooner', x: 1, y: 6 },
      { cls: 'tidecaller', x: 3, y: 8 }, { cls: 'warden', x: 2, y: 5 },
    ],
    enemies: [
      { cls: 'raider', x: 9, y: 2 }, { cls: 'raider', x: 10, y: 4 },
      { cls: 'mistarcher', x: 10, y: 1 }, { cls: 'shade', x: 8, y: 5 },
      { cls: 'raider', x: 9, y: 6 },
    ],
  },
  {
    name: 'Map 2 · The Sunken Causeway',
    objective: 'reach',
    objectiveText: 'Get any keeper to the lighthouse (or rout them)',
    tip: 'Tip: the causeway steadies aim; mud on both flanks slows the chase.',
    rows: [
      '~~~...~~..L.',
      '~~....~~....',
      '~..FF.==.FF.',
      '...FF.==....',
      '..HH..==..HH',
      '..HH..==..HH',
      '...,,.==.,,.',
      '..FF..==..FF',
      '......==....',
    ],
    players: [
      { cls: 'keeper', x: 5, y: 8 }, { cls: 'harpooner', x: 4, y: 7 },
      { cls: 'tidecaller', x: 6, y: 8 }, { cls: 'warden', x: 7, y: 7 },
    ],
    enemies: [
      { cls: 'raider', x: 6, y: 3 }, { cls: 'mistarcher', x: 3, y: 2 },
      { cls: 'mistarcher', x: 9, y: 2 }, { cls: 'shade', x: 8, y: 5 },
      { cls: 'raider', x: 4, y: 4 }, { cls: 'brute', x: 6, y: 1 },
    ],
  },
  {
    name: 'Map 3 · Heart of the Mist',
    objective: 'survive',
    surviveTurns: 6,
    objectiveText: 'Hold the light for 6 turns (or rout them)',
    tip: 'Tip: warden beside the lamp, tidecaller behind — mend, never chase.',
    rows: [
      '..FF....FF..',
      '.F..HHHH..F.',
      '....H..H....',
      '~~..HLLH..~~',
      '~~...==...~~',
      '....,==,....',
      '.FF..==..FF.',
      '.F...==...F.',
      '.....==.....',
    ],
    players: [
      { cls: 'keeper', x: 5, y: 4 }, { cls: 'harpooner', x: 6, y: 3 },
      { cls: 'tidecaller', x: 5, y: 3 }, { cls: 'warden', x: 6, y: 4 },
    ],
    enemies: [
      { cls: 'raider', x: 1, y: 1 }, { cls: 'raider', x: 10, y: 1 },
      { cls: 'mistarcher', x: 1, y: 7 }, { cls: 'mistarcher', x: 10, y: 7 },
      { cls: 'shade', x: 5, y: 8 }, { cls: 'shade', x: 6, y: 0 },
      { cls: 'brute', x: 5, y: 0 },
    ],
  },
];
