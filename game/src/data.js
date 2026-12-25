// MONSOON LEDGER world data — declared explicitly, no generation.
// 12 flood basins (4x3 grid over a 4800x3200 world), 36 landmarks
// (3 per basin), 24 cargo contracts (2 bound for every basin),
// 8 crew for 4 stations, 8 trade goods, 12 portmasters.

export const WORLD = { w: 4800, h: 3200 };

// col/row place the basin on the chart grid; port is an offset from the
// basin centre. produce = cheap here, demand = dear here.
export const BASINS = [
  { name: 'Terraced Steps',   port: 'Stepwell Port', col: 0, row: 0, terrain: 'terraces',
    land: '#7fa653', land2: '#a8c46a', accent: '#e6d189', produce: 'tea',      demand: 'copper',
    portOff: [60, 120],  blurb: 'Tea terraces step down to a mirror-still flood.' },
  { name: 'Copper Gorges',    port: 'Copperfall',    col: 1, row: 0, terrain: 'gorge',
    land: '#b0713f', land2: '#cf9455', accent: '#5e8f7b', produce: 'copper',   demand: 'timber',
    portOff: [-40, 90],  blurb: 'Red rock walls, green copper veins, loud water.' },
  { name: 'Jade Karst',       port: 'Jade Hollow',   col: 2, row: 0, terrain: 'karst',
    land: '#6d9c7d', land2: '#93bd9b', accent: '#dfe8d8', produce: 'medicine', demand: 'rice',
    portOff: [30, 140],  blurb: 'Stone towers rise from herb gardens and mist.' },
  { name: 'Teak Highlands',   port: 'Teaklanding',   col: 3, row: 0, terrain: 'teak',
    land: '#4e7d4a', land2: '#6d9c5c', accent: '#8a5a33', produce: 'timber',   demand: 'iron',
    portOff: [-70, 80],  blurb: 'High forest, saw-song, logs riding the current.' },
  { name: 'Reed Delta',       port: 'Reedhaven',     col: 0, row: 1, terrain: 'reed',
    land: '#9db86a', land2: '#c2cf8a', accent: '#e8e3b0', produce: 'rice',     demand: 'glass',
    portOff: [90, 0],    blurb: 'Your home water: reed beds, rice rafts, slow gold light.' },
  { name: 'Glasswater Reach', port: 'Glassport',     col: 1, row: 1, terrain: 'glasswater',
    land: '#8fc3bd', land2: '#b7dcd2', accent: '#f2f7e8', produce: 'glass',    demand: 'medicine',
    portOff: [0, 60],    blurb: 'Water so clear the barge seems to fly over sand.' },
  { name: 'Lotus Flats',      port: 'Lotus Quay',    col: 2, row: 1, terrain: 'lotus',
    land: '#7fb08a', land2: '#a5c99b', accent: '#e79ec0', produce: 'silk',     demand: 'tea',
    portOff: [-60, 40],  blurb: 'Pink lotus to the horizon, silk worms in the shade.' },
  { name: 'Basalt Channels',  port: 'Blackgate',     col: 3, row: 1, terrain: 'basalt',
    land: '#5c6670', land2: '#7b8791', accent: '#c8d4d8', produce: 'iron',     demand: 'rice',
    portOff: [-90, -20], blurb: 'Black columnar rock splits the river into locks.' },
  { name: 'Mangrove Mouth',   port: 'Rootmarket',    col: 0, row: 2, terrain: 'mangrove',
    land: '#3f7a5c', land2: '#5c9c74', accent: '#d8c690', produce: 'medicine', demand: 'silk',
    portOff: [110, -80], blurb: 'Roots like cathedral arches over black-green water.' },
  { name: 'Amber Floodplain', port: 'Amberford',     col: 1, row: 2, terrain: 'amber',
    land: '#c9a24f', land2: '#e0bf72', accent: '#8a5a2a', produce: 'rice',     demand: 'iron',
    portOff: [20, -110], blurb: 'Wheat and floodwater the colour of bottled sunlight.' },
  { name: 'Thunderhead Flats', port: 'Thunderdock',  col: 2, row: 2, terrain: 'thunder',
    land: '#8a9a5b', land2: '#aeb877', accent: '#5a6b8a', produce: 'copper',   demand: 'glass',
    portOff: [-30, -90], blurb: 'Storms are born here. The grass knows it first.' },
  { name: 'Crown Basin',      port: 'Crown Quay',    col: 3, row: 2, terrain: 'crown',
    land: '#a88f5f', land2: '#c9b07d', accent: '#7a2e3a', produce: 'silk',     demand: 'rice',
    portOff: [-110, -60], blurb: 'The capital basin: gold roofs, ledger halls, the Crown seal.' },
];

for (const b of BASINS) {
  b.cx = b.col * 1200 + 600;
  b.cy = b.row * 1067 + 533;
  b.px = b.cx + b.portOff[0];
  b.py = b.cy + b.portOff[1];
}

// 36 landmarks: [name, kind, dx, dy] from the basin centre, 3 per basin.
// The first of each trio is the basin's "great" landmark, labelled on
// the chart from the start; the rest are labelled once discovered.
export const LANDMARKS = [
  // Terraced Steps
  ['The Thousand Steps', 'terraces', -260, -240], ['Stepwell Bell Tower', 'bell', 240, -180], ['Old Tea Mill', 'mill', -180, 260],
  // Copper Gorges
  ['Copperfall Crane', 'crane', 260, -220], ['The Green Vein Mine', 'mine', -300, 40], ['Echo Arch Bridge', 'bridge', 180, 300],
  // Jade Karst
  ['Observatory of Mists', 'observatory', -240, -260], ['Jade Shrine', 'shrine', 300, -60], ['Herb Terraces of Lian', 'garden', -120, 320],
  // Teak Highlands
  ['The King Teak', 'grove', 220, -280], ['Sawmill Falls', 'falls', -320, -120], ['Rigger\u2019s Watchtower', 'tower', 120, 320],
  // Reed Delta
  ['Reedhaven Lighthouse', 'lighthouse', 330, -260], ['The Sunken Rice Barge', 'wreck', -300, 220], ['Weaver\u2019s Stilt Market', 'market', -240, -300],
  // Glasswater Reach
  ['The Glass Kilns', 'kiln', -300, -240], ['Mirror Dam Gate', 'dam', 320, 200], ['Pale Observatory Dome', 'observatory', 40, -360],
  // Lotus Flats
  ['Lotus Mother Shrine', 'shrine', 260, -300], ['Silk Drying Yards', 'market', -340, 120], ['The Pink Causeway', 'bridge', 60, 340],
  // Basalt Channels
  ['Blackgate Dam', 'dam', -300, -300], ['Columnar Falls', 'falls', 300, -140], ['Iron Crane Port', 'crane', 240, 300],
  // Mangrove Mouth
  ['Root Cathedral', 'grove', -280, -260], ['The Fever Wreck', 'wreck', 320, 240], ['Tonic Stilt Market', 'market', -60, 340],
  // Amber Floodplain
  ['Amber Windmill Row', 'mill', -320, -200], ['The Flood Bell', 'bell', 300, -300], ['Granary of Nine Roofs', 'tower', 180, 320],
  // Thunderhead Flats
  ['Lightning Rod Grove', 'beacon', 0, -300], ['Storm Watch Tower', 'tower', -340, 60], ['The Split Oak Shrine', 'shrine', 320, 260],
  // Crown Basin
  ['Crown Ledger Hall', 'statue', 240, -300], ['The Gilded Crane', 'crane', -320, 180], ['Seal Gate Arch', 'arch', 80, 340],
].map(([name, kind, dx, dy], i) => {
  const basin = Math.floor(i / 3);
  return { name, kind, basin, great: i % 3 === 0,
           x: BASINS[basin].cx + dx, y: BASINS[basin].cy + dy };
});

// 24 contracts: [fromBasin, toBasin, good, qty, reward, deadlineDays, title]
// Exactly two are bound for every basin; delivering into a basin earns
// its harbour stamp. Twelve stamps win the Crown seal.
export const CONTRACTS = [
  [4, 5, 'rice', 3, 90, 3, 'Rice for the Glassblowers'],
  [4, 0, 'glass', 2, 110, 4, 'Glass Panes for the Terraces'],
  [4, 8, 'medicine', 2, 95, 3, 'Fever Medicine Downriver'],
  [5, 6, 'glass', 3, 100, 3, 'Glass to the Lotus Quay'],
  [5, 1, 'tea', 2, 120, 4, 'Tea for the Gorge Crews'],
  [0, 1, 'tea', 3, 105, 3, 'Terrace Tea Upriver'],
  [1, 2, 'copper', 3, 130, 4, 'Copper Bells for Jade Hollow'],
  [2, 3, 'medicine', 2, 125, 4, 'Herb Bundles for the Teak Camps'],
  [3, 7, 'timber', 4, 140, 4, 'Teak Beams for Blackgate'],
  [7, 11, 'iron', 3, 180, 5, 'Iron for the Crown Foundry'],
  [6, 10, 'silk', 2, 135, 4, 'Silk Sails for Thunderdock'],
  [10, 11, 'copper', 3, 200, 5, 'THE CROWN CARGO: Lightning Rods'],
  [8, 9, 'medicine', 3, 100, 3, 'Mangrove Tonics to Amberford'],
  [9, 10, 'rice', 4, 115, 3, 'Amber Rice Before the Storm'],
  [9, 5, 'rice', 3, 95, 3, 'Grain Up to Glassport'],
  [6, 2, 'silk', 2, 120, 4, 'Lotus Silk for the Karst Shrines'],
  [2, 6, 'medicine', 2, 110, 3, 'Karst Herbs to the Lotus Flats'],
  [3, 7, 'timber', 3, 125, 4, 'Teak Piles for the Basalt Locks'],
  [7, 3, 'iron', 3, 130, 4, 'Iron Saws for Teaklanding'],
  [1, 0, 'copper', 2, 105, 3, 'Copper Kettles for Stepwell'],
  [8, 4, 'medicine', 2, 90, 3, 'Rootmarket Remedies to Reedhaven'],
  [0, 4, 'tea', 3, 95, 3, 'First Flush Tea to Reedhaven'],
  [10, 9, 'copper', 2, 110, 3, 'Storm Copper to Amberford'],
  [11, 8, 'silk', 3, 220, 6, 'Crown Silk to the Rootmarket'],
].map(([from, to, good, qty, reward, days, title], i) =>
  ({ id: i, from, to, good, qty, reward, days, title }));

export const GOODS = {
  rice:     { label: 'Rice',     base: 12, color: '#e8dcc0' },
  timber:   { label: 'Timber',   base: 18, color: '#9a6a3a' },
  tea:      { label: 'Tea',      base: 26, color: '#5c8a4a' },
  copper:   { label: 'Copper',   base: 30, color: '#c47a45' },
  iron:     { label: 'Iron',     base: 34, color: '#8a97a5' },
  glass:    { label: 'Glass',    base: 38, color: '#a8d8dc' },
  medicine: { label: 'Medicine', base: 40, color: '#c45a6a' },
  silk:     { label: 'Silk',     base: 44, color: '#e0a8c8' },
};
export const GOOD_KEYS = Object.keys(GOODS);

// Buy/sell price of a good in a basin. Produce is cheap to buy and
// worthless to sell back; demand goods sell dear. A small fixed
// per-basin variance keeps neighbouring ports from matching exactly.
export function priceAt(basinIdx, good) {
  const b = BASINS[basinIdx];
  const base = GOODS[good].base;
  const variance = 1 + (((basinIdx * 7 + good.length * 3) % 5) - 2) * 0.04;
  let buy;
  if (b.produce === good) buy = base * 0.55;
  else if (b.demand === good) buy = base * 1.5;
  else buy = base * 1.02;
  // Sell is always 72% of the local buy price, so even a max-ledger
  // quartermaster (+12% sell / -9% buy) cannot arbitrage one port;
  // profit comes from carrying produce to a demand basin.
  const sell = buy * 0.72;
  return { buy: Math.max(2, Math.round(buy * variance)),
           sell: Math.max(1, Math.round(sell * variance)) };
}

// 8 crew, skills [helm, engine, lookout, ledger] each 1..5.
export const CREW = [
  { name: 'Mara Venn',    role: 'Navigator',     skills: [5, 2, 4, 2], trait: 'Reads current like print' },
  { name: 'Tobin Ash',    role: 'Engineer',      skills: [2, 5, 2, 2], trait: 'Hull whisperer' },
  { name: 'Sefina Quill', role: 'Quartermaster', skills: [2, 2, 3, 5], trait: 'Never overpays' },
  { name: 'Juno Pell',    role: 'Lookout',       skills: [3, 2, 5, 2], trait: 'Sees storms a day off' },
  { name: 'Old Bako',     role: 'Cook',          skills: [2, 3, 2, 3], trait: 'Half rations, full hearts' },
  { name: 'Dr Lian Moss', role: 'Medic',         skills: [2, 3, 3, 3], trait: 'Morale in a bottle' },
  { name: 'Petra Rigg',   role: 'Rigger',        skills: [4, 4, 2, 1], trait: 'Storm-proof knots' },
  { name: 'Ivo Strand',   role: 'Pilot',         skills: [5, 3, 3, 1], trait: 'Fast hands, faster water' },
];
export const STATIONS = ['Helm', 'Engine', 'Lookout', 'Ledger'];

// One portmaster per basin: [name, greeting]
export const PORTMASTERS = [
  ['Warden Sui', 'Tea first, business second. The terraces provide both.'],
  ['Foreman Brakk', 'Mind the gorge current, captain. It minds nobody.'],
  ['Sister Fen', 'The karst herbs heal most things. Rice heals the rest.'],
  ['Master Hollis', 'Teak floats, iron sinks, and both pay. What have you got?'],
  ['Auntie Rue', 'Home water, Ledgerline. The delta missed your lantern.'],
  ['Glassmaster Ondine', 'Careful with the cargo, captain. Everything here breaks beautifully.'],
  ['Madame Lianhua', 'Silk for tea, tea for silk — the flats run on both.'],
  ['Lockkeeper Dain', 'Blackgate locks open for stamped barges and honest iron.'],
  ['Doctor Mangrove', 'Tonics, fever bark, and news. In that order of price.'],
  ['Reeve Amber', 'The flood took the low field again. Grain is dear, captain.'],
  ['Stormreader Vex', 'Three fronts walking, captain. I can smell which is yours.'],
  ['High Ledger Anthea', 'Twelve stamps, captain, and the Crown seal is yours.'],
];
