# MONSOON LEDGER — 12 flood basins, 36 landmarks, 24 cargo contracts: crew a river barge through living storms

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/nnt94/monsoon-ledger-makefun/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/nnt94/monsoon-ledger-makefun/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

The monsoon has turned twelve river basins into one drowned ledger,
and every port wants its cargo moved before the next storm front
closes the channels. You captain the barge *Ledgerline* with a crew
of eight: read the full chart, load rice, copper, medicine, timber,
glass, tea, silk and iron where they are cheap, run **24 cargo
contracts** between **12 flood basins**, discover **36 named
landmarks**, and collect a harbour stamp from every basin to earn
the Crown Cargo seal.

Storms are alive here — three fronts crawl across the chart,
dragging rain, current and hull damage with them. Your navigator,
engineer, lookout and quartermaster are not decoration: who you
assign to helm, engine, lookout and ledger changes your speed,
storm damage, discovery range and prices. Dock, walk the quay,
talk to the portmaster, haggle over the market board, then cast
off into dawn, dusk or a lantern-lit night.

Everything is drawn in code on one canvas — terraced steps,
mangrove roots, basalt channels, reed deltas, copper gorges,
glasswater, lotus flats, teak highlands, thunderhead grass, jade
karst, amber floodplain and the Crown Basin — with a WebAudio
synth for rain, river, harbour bells and delivery chimes. No image
files, no libraries, no network.

## The world

- **12 flood basins**, one seamless 4800×3200 world, shown whole on
  the opening chart beside your live barge viewport.
- **36 named landmarks** — three per basin: lighthouses, crane
  ports, stilt markets, dam gates, an observatory, a wreck, shrines,
  mills and more, each counted when discovered.
- **24 cargo contracts** — two bound for every basin, with route
  lines, distances, deadlines and coin rewards. Twelve harbour
  stamps win the game.
- **8 crew, 4 stations** — assign by keys 1–4 or by clicking the
  crew panel; skills change speed, repair, storm damage, discovery
  range, prices, food and morale.
- **Living weather** — 3 moving storm fronts, rain and drift, plus
  a full dawn/day/dusk/night cycle with port lanterns.
- **Trade** — 8 goods, different buy/sell prices in every basin, a
  12-slot hold shared with contract cargo, coin/food/hull/morale.

## How to play

- **WASD / arrows** — sail the barge (or walk, once docked).
  **Click** the chart or water to set a waypoint; click a port to
  steer for it.
- **E** — dock / talk to the portmaster. **F** — board the barge.
- **1–4** — cycle crew at helm / engine / lookout / ledger (or
  click a crew row). In a port panel: **1–3** accept contracts,
  **[ ]** choose a good, **B** buy, **V** sell, **T** repair,
  **G** buy food.
- **M** — chart split / full world / full chart. **H** help ·
  **P / Esc** pause · **R** restart · **N** sound on/off.

Open `game/index.html` in a desktop browser — it plays offline from
its own files. `main.ts` (Node 22) writes `game/`, `screenshots/`
and `dossier.json` to the output directory for the make.fun harness.
