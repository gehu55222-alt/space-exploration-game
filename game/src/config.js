// Starfall Survey — tuning and content constants.
// Everything the game shows or plays is defined here, so a balance pass
// touches one file and the world stays consistent.
export const CONFIG = {
  // Logical canvas size. The canvas scales to the window; all drawing uses
  // these coordinates so screenshots are identical at any window size.
  viewW: 1280,
  viewH: 800,
  // The sector the ship flies in. Larger than the view; the camera follows.
  worldW: 2600,
  worldH: 1800,
  // Ship handling.
  thrust: 260, // px/s^2 while the main engine burns
  turnRate: 3.4, // rad/s
  brake: 0.86, // velocity kept per second while braking
  damping: 0.995, // velocity kept per frame at 60fps, no input
  maxSpeed: 420,
  shipRadius: 14,
  // Resources.
  fuelMax: 100,
  fuelBurn: 6.5, // per second of thrust
  fuelRefill: 26, // per second while docked at the station
  hullMax: 100,
  asteroidDamage: 14,
  // Scanning.
  scanRange: 190, // px from a body's centre to start a scan
  scanTime: 1.2, // seconds a scan channel takes
  dockRange: 150, // px from the station to refuel
  // Run.
  timeLimit: 360, // seconds; the run ends in a loss if the clock runs out
};

// The six survey targets. Each is a planet with its own look, a short
// flavour line for the discovery log, and the data its survey is worth.
// Names and lines are original to this game.
export const PLANETS = [
  {
    key: 'ember',
    name: 'Ember',
    kind: 'Volcanic world',
    color: '#e8632c',
    atmosphere: '#ff9a4d',
    radius: 64,
    ring: false,
    moons: 1,
    data: 120,
    blurb: 'Rivers of cooling basalt under a sulphur haze. Seismic hum everywhere.',
  },
  {
    key: 'tide',
    name: 'Tide',
    kind: 'Ocean world',
    color: '#2b7fd4',
    atmosphere: '#7ec8ff',
    radius: 58,
    ring: false,
    moons: 2,
    data: 110,
    blurb: 'One endless sea, no land at all. Something vast moves below the swell.',
  },
  {
    key: 'halo',
    name: 'Halo',
    kind: 'Ringed gas giant',
    color: '#d9a441',
    atmosphere: '#f2d492',
    radius: 86,
    ring: true,
    moons: 3,
    data: 150,
    blurb: 'Rings of bright ice, shepherded by three small moons. A navigator’s dream.',
  },
  {
    key: 'marrow',
    name: 'Marrow',
    kind: 'Cratered rock',
    color: '#9a8f85',
    atmosphere: '#cbb9a8',
    radius: 46,
    ring: false,
    moons: 0,
    data: 90,
    blurb: 'Old impacts, older silence. A metal glint in the largest crater.',
  },
  {
    key: 'verdant',
    name: 'Verdant',
    kind: 'Garden world',
    color: '#3fae5a',
    atmosphere: '#9fe6a8',
    radius: 60,
    ring: false,
    moons: 1,
    data: 140,
    blurb: 'Clouds, green continents, rain. The first breathable air in the sector.',
  },
  {
    key: 'pale',
    name: 'Pale',
    kind: 'Ice giant',
    color: '#8fd6e8',
    atmosphere: '#d8f4ff',
    radius: 72,
    ring: true,
    moons: 2,
    data: 130,
    blurb: 'Methane-blue ice and winds that never stop. Diamonds in the deep cold.',
  },
];

// Bonus finds. They are not required for the win, but each one is worth data
// and a log line, so a thorough pilot earns more.
export const ANOMALIES = [
  {
    key: 'derelict',
    name: 'Derelict Ark',
    kind: 'Anomaly',
    color: '#c9a86a',
    data: 80,
    blurb: 'A generation ship, dark for a century. Its log ends mid-sentence.',
  },
  {
    key: 'comet',
    name: 'Comet Vessa',
    kind: 'Anomaly',
    color: '#bfe9ff',
    data: 60,
    blurb: 'A bright tail of ancient ice. Samples fizz with trapped gas.',
  },
  {
    key: 'signal',
    name: 'The Signal',
    kind: 'Anomaly',
    color: '#e08cff',
    data: 100,
    blurb: 'A repeating pulse from no known beacon. It counts down, then starts over.',
  },
];

export const STATION = {
  name: 'Waystation Kestrel',
  kind: 'Refuel station',
  color: '#ffd76a',
  radius: 34,
  blurb: 'Docked. Tanks refilled, hull patched, coffee terrible. As ever.',
};
