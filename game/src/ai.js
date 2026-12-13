// Enemy AI: every foe scores every tile it can reach against every warden
// it could strike from there, then takes the best plan. It focus-fires the
// wounded, prefers coral cover and lantern platforms, keeps its distance
// when it fights at range, and closes in when it cannot shoot yet.

import { reachableTiles, manhattan, canAttackFrom, tileKey } from "./board.js";
import { terrainKeyAt } from "./missions.js";
import { previewAttack, expectedDamage, rangeOfUnit } from "./combat.js";

function terrainScore(mission, unit, x, y) {
  const key = terrainKeyAt(mission, x, y);
  let score = 0;
  if (key === "coral") score += 2.4; // cover is worth real hit points
  if (key === "high") score += unit.spec.range > 1 ? 2.6 : 1.4;
  if (key === "shallow") score -= 1.6; // exposed and slow to leave
  return score;
}

function targetScore(mission, units, enemy, warden) {
  const preview = previewAttack(mission, units, enemy, warden);
  let score = expectedDamage(preview) * 2.2;
  // Focus fire: wounded wardens are worth finishing.
  score += (warden.maxHp - warden.hp) * 0.38;
  if (preview.dmgMax >= warden.hp) score += 9; // a possible kill
  if (preview.dmgMin >= warden.hp) score += 7; // a certain kill
  if (warden.classKey === "mender") score += 2.2; // kill the healer first
  if (warden.classKey === "lantern") score += 1.4;
  if (preview.counter) score -= preview.counter.damage * (preview.counter.hit / 100) * 0.8;
  return score;
}

export function chooseEnemyPlan(mission, units, enemy) {
  const wardens = units.filter((u) => u.alive && u.side === "warden");
  const reach = reachableTiles(mission, units, enemy);
  const options = [{ x: enemy.x, y: enemy.y, cost: 0, path: [[enemy.x, enemy.y]] }];
  for (const tile of reach.values()) options.push(tile);

  const homeX = enemy.x;
  const homeY = enemy.y;
  let best = null;

  for (const option of options) {
    enemy.x = option.x;
    enemy.y = option.y;
    const range = rangeOfUnit(mission, enemy);
    let bestTarget = null;
    let bestTargetScore = -Infinity;
    for (const warden of wardens) {
      if (!canAttackFrom(mission, enemy, warden, range)) continue;
      const score = targetScore(mission, units, enemy, warden);
      if (score > bestTargetScore) {
        bestTargetScore = score;
        bestTarget = warden;
      }
    }

    let score = terrainScore(mission, enemy, option.x, option.y);
    if (bestTarget) {
      score += 20 + bestTargetScore;
      const dist = manhattan(option.x, option.y, bestTarget.x, bestTarget.y);
      if (enemy.spec.range > 1) {
        // Ranged foes hold their sweet spot instead of hugging wardens.
        if (dist >= 3) score += 2.0;
        if (dist === 1) score -= 3.0;
      }
    } else {
      // No shot from here: close on the nearest, weakest warden.
      let nearest = Infinity;
      for (const warden of wardens) {
        const weighted =
          manhattan(option.x, option.y, warden.x, warden.y) -
          (warden.maxHp - warden.hp) * 0.06;
        if (weighted < nearest) nearest = weighted;
      }
      score -= nearest * 2.1;
      score -= option.cost * 0.05;
    }
    // Do not end the turn surrounded if it can be helped.
    let adjacentWardens = 0;
    for (const warden of wardens) {
      if (manhattan(option.x, option.y, warden.x, warden.y) === 1) adjacentWardens++;
    }
    if (adjacentWardens > 1) score -= (adjacentWardens - 1) * 1.8;

    if (!best || score > best.score) {
      best = {
        score,
        moveTo: option.x === homeX && option.y === homeY ? null : option,
        target: bestTarget,
      };
    }
  }

  enemy.x = homeX;
  enemy.y = homeY;
  return best;
}

// The Bell Husk tolls instead of attacking when wardens crowd it.
export function huskShouldToll(units, husk) {
  let crowded = 0;
  for (const unit of units) {
    if (unit.alive && unit.side === "warden" && manhattan(unit.x, unit.y, husk.x, husk.y) <= 2) {
      crowded++;
    }
  }
  return crowded >= 2 || (crowded >= 1 && husk.tollCharge >= 1);
}

export { tileKey };
