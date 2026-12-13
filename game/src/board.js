// Board geometry: movement reach (Dijkstra over terrain costs), attack-range
// tiles, line of sight past rock and bell, and small grid helpers.

import { GRID_W, GRID_H, TERRAIN, terrainKeyAt } from "./missions.js";

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function tileKey(x, y) {
  return x + "," + y;
}

export function unitAt(units, x, y) {
  for (const unit of units) {
    if (unit.alive && unit.x === x && unit.y === y) return unit;
  }
  return null;
}

export function neighbours(x, y) {
  return [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
}

function moveCostInto(mission, x, y) {
  const letter = mission.map[y][x];
  return TERRAIN[letter].moveCost;
}

export function isBlocked(mission, x, y) {
  if (!inBounds(x, y)) return true;
  return TERRAIN[mission.map[y][x]].blocked;
}

// Every tile the unit can end its move on, with the cheapest cost and the
// path that gets there. Enemies block passage; allies can be stepped past
// but not landed on. Shallows cost 2, so wading eats a whole move.
export function reachableTiles(mission, units, unit) {
  const budget = unit.rooted > 0 ? 0 : unit.spec.move;
  const best = new Map();
  const startKey = tileKey(unit.x, unit.y);
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    const currentBest = best.get(tileKey(current.x, current.y));
    if (current.cost > currentBest.cost) continue;
    for (const [nx, ny] of neighbours(current.x, current.y)) {
      if (!inBounds(nx, ny) || isBlocked(mission, nx, ny)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const step = moveCostInto(mission, nx, ny);
      const total = current.cost + step;
      if (total > budget) continue;
      const key = tileKey(nx, ny);
      const known = best.get(key);
      if (!known || total < known.cost) {
        best.set(key, {
          x: nx,
          y: ny,
          cost: total,
          path: currentBest.path.concat([[nx, ny]]),
        });
        frontier.push({ x: nx, y: ny, cost: total });
      }
    }
  }
  // Landing tiles only: drop the start tile and tiles held by allies.
  const landing = new Map();
  for (const [key, tile] of best) {
    if (key === startKey) continue;
    if (unitAt(units, tile.x, tile.y)) continue;
    landing.set(key, tile);
  }
  return landing;
}

// Tiles inside a Manhattan range ring (min..max), clipped to the board.
// Blocked tiles are included so the overlay reads as a true range shape,
// but line of sight still gates an actual shot.
export function rangeTiles(cx, cy, minRange, maxRange) {
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const d = manhattan(cx, cy, x, y);
      if (d >= minRange && d <= maxRange) tiles.push({ x, y, dist: d });
    }
  }
  return tiles;
}

// Bresenham line between tile centres; rock and bell block sight,
// coral and units do not. Adjacent tiles always see each other.
export function hasLineOfSight(mission, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const stepX = ax < bx ? 1 : -1;
  const stepY = ay < by ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (!(x === bx && y === by) && guard++ < 64) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += stepX;
    }
    if (e2 < dx) {
      err += dx;
      y += stepY;
    }
    if (x === bx && y === by) break;
    const key = terrainKeyAt(mission, x, y);
    if (key === "rock" || key === "bell") return false;
  }
  return true;
}

// Can `attacker` legally strike `defender` from where it stands?
export function canAttackFrom(mission, attacker, defender, range) {
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (dist < attacker.spec.minRange || dist > range) return false;
  if (dist > 1 && !hasLineOfSight(mission, attacker.x, attacker.y, defender.x, defender.y)) {
    return false;
  }
  return true;
}

// First free tile stepping from (x,y) toward (tx,ty), for pulls and shoves.
export function stepToward(mission, units, x, y, tx, ty) {
  const options = neighbours(x, y)
    .filter(([nx, ny]) => inBounds(nx, ny) && !isBlocked(mission, nx, ny) && !unitAt(units, nx, ny))
    .sort((a, b) => manhattan(a[0], a[1], tx, ty) - manhattan(b[0], b[1], tx, ty));
  return options.length > 0 ? options[0] : null;
}
