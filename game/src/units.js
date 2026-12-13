// Unit classes for Tideglass Wardens: four lantern-keepers and four tide foes.
// Every class differs in move, range, damage, speed and one signature ability,
// so positioning and turn order — not raw stats — decide a fight.

export const WARDEN_CLASSES = {
  harpooner: {
    key: "harpooner",
    name: "Harpooner",
    short: "Harpoon",
    initial: "H",
    role: "Melee bruiser · drags foes off cover",
    color: "#37d0b4",
    dark: "#14705f",
    maxHp: 27,
    move: 4,
    range: 1,
    minRange: 1,
    damage: [7, 11],
    hit: 88,
    speed: 7,
    ability: {
      key: "dragging-harpoon",
      name: "Dragging Harpoon",
      range: 3,
      cooldown: 2,
      blurb: "Range 3 · 4 damage · pulls the target 2 tiles toward you",
    },
  },
  lantern: {
    key: "lantern",
    name: "Lantern Keeper",
    short: "Lantern",
    initial: "L",
    role: "Long-range marksman · blinds with flare light",
    color: "#ffb84d",
    dark: "#9a5d14",
    maxHp: 18,
    move: 4,
    range: 4,
    minRange: 2,
    damage: [5, 9],
    hit: 82,
    speed: 6,
    ability: {
      key: "flare-blind",
      name: "Flare Blind",
      range: 4,
      cooldown: 3,
      blurb: "Range 4 · 2 damage · blinded: −35% hit for 2 rounds",
    },
  },
  mender: {
    key: "mender",
    name: "Tide Mender",
    short: "Mender",
    initial: "M",
    role: "Healer · shoves foes back with a wave",
    color: "#7be0a3",
    dark: "#2c7a4b",
    maxHp: 20,
    move: 5,
    range: 3,
    minRange: 1,
    damage: [4, 7],
    hit: 84,
    speed: 8,
    ability: {
      key: "tide-mend",
      name: "Tide Mend",
      range: 3,
      cooldown: 2,
      blurb: "Range 3 · heal an ally for 10 HP and cleanse blind/soak",
    },
  },
  netcaster: {
    key: "netcaster",
    name: "Netcaster",
    short: "Net",
    initial: "N",
    role: "Control · roots whole packs in place",
    color: "#b78cff",
    dark: "#5f3fa8",
    maxHp: 19,
    move: 4,
    range: 3,
    minRange: 1,
    damage: [4, 7],
    hit: 85,
    speed: 9,
    ability: {
      key: "net-snare",
      name: "Net Snare",
      range: 3,
      cooldown: 3,
      blurb: "Range 3 · 2 damage · target and neighbours rooted (no move)",
    },
  },
};

export const ENEMY_CLASSES = {
  crab: {
    key: "crab",
    name: "Rust Crab",
    short: "Crab",
    initial: "C",
    role: "Armoured melee · shell shrugs off 1 damage",
    color: "#e2725b",
    dark: "#8f3a28",
    maxHp: 21,
    move: 3,
    range: 1,
    minRange: 1,
    damage: [6, 9],
    hit: 82,
    speed: 5,
    armor: 1,
  },
  skitter: {
    key: "skitter",
    name: "Fog Skitter",
    short: "Skitter",
    initial: "S",
    role: "Fast flanker · hard to hit in the open",
    color: "#c7d7de",
    dark: "#5f7a86",
    maxHp: 13,
    move: 6,
    range: 1,
    minRange: 1,
    damage: [4, 7],
    hit: 90,
    speed: 8,
    evasive: 10,
  },
  eel: {
    key: "eel",
    name: "Spitter Eel",
    short: "Eel",
    initial: "E",
    role: "Ranged spitter · soaks wardens, −10% hit",
    color: "#5ec8d8",
    dark: "#256d7d",
    maxHp: 15,
    move: 3,
    range: 4,
    minRange: 2,
    damage: [5, 8],
    hit: 78,
    speed: 6,
    soaks: true,
  },
  husk: {
    key: "husk",
    name: "Bell Husk",
    short: "Husk",
    initial: "B",
    role: "Drowned bell golem · tolls a shockwave",
    color: "#d8b25e",
    dark: "#7d5f1e",
    maxHp: 48,
    move: 2,
    range: 2,
    minRange: 1,
    damage: [8, 12],
    hit: 78,
    speed: 4,
    armor: 1,
    boss: true,
  },
};

let nextUnitId = 1;

// Build one live unit from a class table entry at a grid position.
export function makeUnit(classKey, side, x, y) {
  const table = side === "warden" ? WARDEN_CLASSES : ENEMY_CLASSES;
  const spec = table[classKey];
  return {
    id: nextUnitId++,
    classKey,
    side,
    spec,
    name: spec.name,
    x,
    y,
    // Render position in tile units; lerps toward x/y for smooth steps.
    px: x,
    py: y,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    alive: true,
    hasMoved: false,
    hasActed: false,
    cooldown: 0,
    rooted: 0, // rounds of no movement remaining
    blinded: 0, // rounds of reduced hit chance remaining
    soaked: 0, // rounds of reduced hit chance remaining
    tollCharge: 0, // Bell Husk shockwave counter
    flash: 0, // hit-flash timer for rendering
    shake: 0,
  };
}

export function resetUnitIds() {
  nextUnitId = 1;
}

// Effective attack range: ranged units gain +1 from a lantern platform.
export function effectiveRange(unit, terrainAt) {
  const bonus = unit.spec.range > 1 && terrainAt(unit.x, unit.y) === "high" ? 1 : 0;
  return unit.spec.range + bonus;
}

export function statusLabels(unit) {
  const labels = [];
  if (unit.rooted > 0) labels.push("Rooted");
  if (unit.blinded > 0) labels.push("Blinded");
  if (unit.soaked > 0) labels.push("Soaked");
  if (unit.cooldown > 0) labels.push("Ability " + unit.cooldown);
  return labels;
}
