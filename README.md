# Fogbound Light

![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jakiww/best-turn-based-tactics-game-20261213/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jakiww/best-turn-based-tactics-game-20261213/reward.svg)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Four lighthouse keepers hold a fog-bound shore against the pirates who ride
the mist in. Three maps, one lamp: rout the fog on the shore, race the
sunken causeway to relight the lighthouse, then hold the light for six
turns while the mist throws everything it has at you.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network.
Or serve the folder with any static file server.

- **Click a keeper** — blue tiles show where they can move; a quiet red
  field shows where a shot could land, and loud red corner brackets mark
  the pirates they can hit right now.
- **Click a blue tile** to move (the white dots preview the path), then
  **click an enemy in range** to attack. Hovering an enemy first shows the
  honest forecast: hit chance, damage, whether it kills, and the counter
  you would eat — with the terrain maths spelled out.
- **E** ends your turn, **W** waits with the selected keeper, **Tab**
  cycles keepers, **P** pauses, **R** restarts the map, **M** mutes.
  Right-click deselects. Arrow keys walk a cursor, **Enter** confirms
  its tile — a whole turn works without the mouse.

## Reading the board

The side panel carries the legend in every screenshot: the **blue wash**
is the board's loudest signal — where the selected keeper can move. The
attack range is a quiet red field, and only a pirate who can actually be
hit from where the keeper stands earns the loud **red corner brackets**.
A **green cross** is an ally the
Tidecaller can mend, and the **gold caret** in the turn-order bar marks
whose orders you are giving. The forecast panel shows hit chance, damage,
expected damage after the hit chance, whether the shot kills, and the
counter you would eat — including a warning when that counter would kill
you. Misses report their roll (`rolled 91 vs 85%`) and their reason:
pine cover, mud footing, or plain fog.

Combos the board rewards: shove a pirate off the causeway into the sea
with the Lantern Keeper, park the Harpooner on high rock behind the
Warden's guard, splash a clustered crew with the Tidecaller and mend the
Warden next turn, and let a Fog Shade's flank bonus teach you why
standing in a line is a plan, not an accident.

## The keepers

- **Lantern Keeper** — mace hits shove the enemy one tile. Slam a pirate
  into reef rock or the sea for +3 damage.
- **Harpooner** — throws 2–3 tiles; from high rock the harpoon flies one
  tile farther and hits harder.
- **Tidecaller** — a wave that splashes neighbours for half damage, or
  mend an ally for 7 HP instead of attacking.
- **Breakwater Warden** — slow, armoured, and adjacent allies take 2 less
  damage while he stands beside them.

Against them, each readable at a glance: lean crimson **Fog Raiders** in
tricorns, magenta-hooded **Mist Archers** who keep their distance,
pale clawed **Fog Shades** that strike for +4 from the flank, and the
seaweed-hung **Drowned Brute**, twice a keeper's width, whose slam hurts
everyone beside its target.

## Terrain is the plan

Pine wood gives 25% cover but costs 2 to enter. High rock adds hit,
damage and ranged reach. The causeway steadies your aim (+5% to hit).
Tide mud slows everyone and ruins footing. Sea and reef rock block
movement entirely — and make excellent walls to shove pirates into.

Survivors carry their level and experience to the next map and recover
half their health on the way. Every miss tells you why it missed:
`COVER!` is information, not bad luck.

## Structure

Plain canvas 2D, ES modules, no library, all art and sound synthesized in
code (WebAudio sea-wash and blips; silhouettes drawn per class).

- `game/src/config.js` — board geometry, terrain rules, class tables
- `game/src/maps.js` — the three battles as text grids
- `game/src/units.js` — movement (Dijkstra), combat forecast + resolution
- `game/src/ai.js` — how the fog pirates choose their moves
- `game/src/render.js` — board, overlays, silhouettes, panels, screens
- `game/src/input.js` — mouse/keyboard into intentions
- `game/src/audio.js` — synthesized sound
- `game/src/rng.js` — seeded randomness (same seed, same battle)
- `game/src/main.js` — state, turn flow, screenshot staging (`?shot=cover|preview|map2|finale&seed=N`)
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program
