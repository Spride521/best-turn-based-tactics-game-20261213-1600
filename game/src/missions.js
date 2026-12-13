// Three hand-built missions on a 12x9 grid. Terrain letters:
//   . causeway stone    ~ shallows (move cost 2, exposed)
//   c coral reef cover  ^ lantern platform (high ground)
//   # rock (blocked)    B drowned bell (blocked, blocks sight)

export const GRID_W = 12;
export const GRID_H = 9;

export const TERRAIN = {
  ".": { key: "stone", name: "Causeway stone", moveCost: 1, blocked: false },
  "~": { key: "shallow", name: "Shallows", moveCost: 2, blocked: false },
  "c": { key: "coral", name: "Coral cover", moveCost: 1, blocked: false },
  "^": { key: "high", name: "Lantern platform", moveCost: 1, blocked: false },
  "#": { key: "rock", name: "Rock", moveCost: Infinity, blocked: true },
  "B": { key: "bell", name: "Drowned bell", moveCost: Infinity, blocked: true },
};

export const MISSIONS = [
  {
    name: "The Sunken Causeway",
    objective: "Defeat every enemy on the causeway",
    intro: "Rust crabs hold the causeway. Blue = move, amber = range. Coral is cover, lantern platforms are high ground.",
    map: [
      "~~~..c....~~",
      "~~.^....#..~",
      "..c...~~..c.",
      "....##....c.",
      ".^...~~...^.",
      "..c....#....",
      "~...c..~~.c~",
      "~~..^....#~~",
      "~~~..c...~~~",
    ],
    wardens: [
      ["netcaster", 3, 4],
      ["harpooner", 2, 3],
      ["mender", 2, 5],
      ["lantern", 1, 4],
    ],
    enemies: [
      ["crab", 7, 3],
      ["skitter", 8, 5],
      ["eel", 9, 2],
      ["crab", 9, 6],
      ["skitter", 10, 4],
    ],
  },
  {
    name: "The Flooded Market",
    objective: "Clear the flooded market stalls",
    intro: "Stalls break sight lines and the shallows slow every step. Root the skitters before they flank your Lantern Keeper.",
    map: [
      "~~..#....#~~",
      "~.c....c...~",
      "...##..##...",
      ".^..~~~~..^.",
      "..c.~..~.c..",
      "...~~~~.....",
      ".#..c..c..#.",
      "~...^..^...~",
      "~~..#..#..~~",
    ],
    wardens: [
      ["netcaster", 2, 6],
      ["harpooner", 2, 4],
      ["mender", 1, 7],
      ["lantern", 1, 3],
    ],
    enemies: [
      ["crab", 8, 3],
      ["skitter", 9, 5],
      ["eel", 10, 2],
      ["skitter", 8, 6],
      ["crab", 10, 7],
      ["eel", 9, 1],
    ],
  },
  {
    name: "The Drowned Bell",
    objective: "Silence the Bell Husk and its escorts",
    intro: "The husk tolls every other turn: a shockwave hits every warden within 2 tiles. Spread out, blind it, and finish it together.",
    map: [
      "~~~..c...~~~",
      "~~.^....^..~",
      "..c..##..c..",
      "....#BB#....",
      ".^...BB...^.",
      "..c.#BB#.c..",
      "~...c..c...~",
      "~~..^..^..~~",
      "~~~...c..~~~",
    ],
    wardens: [
      ["netcaster", 3, 5],
      ["harpooner", 3, 3],
      ["mender", 2, 6],
      ["lantern", 1, 4],
    ],
    enemies: [
      ["husk", 9, 4],
      ["crab", 8, 2],
      ["eel", 10, 1],
      ["skitter", 8, 6],
      ["skitter", 10, 6],
      ["crab", 8, 7],
    ],
  },
];

export function terrainKeyAt(mission, x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return "rock";
  return TERRAIN[mission.map[y][x]].key;
}

export function terrainName(key) {
  for (const letter of Object.keys(TERRAIN)) {
    if (TERRAIN[letter].key === key) return TERRAIN[letter].name;
  }
  return key;
}
