// Combat maths: the damage preview a player reads before committing, and
// the resolution that explains itself — every miss names its cause.

import { manhattan, neighbours, unitAt, canAttackFrom } from "./board.js";
import { terrainKeyAt } from "./missions.js";
import { effectiveRange } from "./units.js";

export function rangeOfUnit(mission, unit) {
  return effectiveRange(unit, (x, y) => terrainKeyAt(mission, x, y));
}

// A flank is any ally of the attacker standing beside the defender:
// the defender cannot watch both threats at once.
export function isFlanked(units, attacker, defender) {
  for (const [nx, ny] of neighbours(defender.x, defender.y)) {
    const ally = unitAt(units, nx, ny);
    if (ally && ally.side === attacker.side && ally.id !== attacker.id) return true;
  }
  return false;
}

export function previewAttack(mission, units, attacker, defender) {
  const modifiers = [];
  let hit = attacker.spec.hit;
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const attackerTerrain = terrainKeyAt(mission, attacker.x, attacker.y);
  const defenderTerrain = terrainKeyAt(mission, defender.x, defender.y);

  if (defenderTerrain === "coral") {
    modifiers.push({ label: "Coral cover", value: -20 });
    hit -= 20;
  }
  if (attackerTerrain === "high") {
    modifiers.push({ label: "High ground", value: 10 });
    hit += 10;
  }
  if (defenderTerrain === "high" && attackerTerrain !== "high") {
    modifiers.push({ label: "Target on high ground", value: -10 });
    hit -= 10;
  }
  if (defenderTerrain === "shallow") {
    modifiers.push({ label: "Target exposed in shallows", value: 10 });
    hit += 10;
  }
  const flanked = isFlanked(units, attacker, defender);
  if (flanked) {
    modifiers.push({ label: "Flanking ally", value: 10 });
    hit += 10;
  }
  if (attacker.blinded > 0) {
    modifiers.push({ label: "Blinded", value: -35 });
    hit -= 35;
  }
  if (attacker.soaked > 0) {
    modifiers.push({ label: "Soaked", value: -10 });
    hit -= 10;
  }
  if (defender.spec.evasive && defenderTerrain !== "coral") {
    modifiers.push({ label: "Fog-fast evasion", value: -defender.spec.evasive });
    hit -= defender.spec.evasive;
  }
  if (dist >= 4) {
    modifiers.push({ label: "Long shot", value: -5 });
    hit -= 5;
  }
  hit = Math.max(15, Math.min(97, hit));

  const armor = defender.spec.armor || 0;
  let dmgMin = Math.max(1, attacker.spec.damage[0] - armor + (flanked ? 1 : 0));
  let dmgMax = Math.max(1, attacker.spec.damage[1] - armor + (flanked ? 1 : 0));
  if (armor > 0) modifiers.push({ label: "Shell armour −" + armor + " damage", value: 0 });

  // Counterattack: a surviving defender in range strikes back at half
  // strength. The preview warns before the player commits.
  let counter = null;
  const defenderRange = rangeOfUnit(mission, defender);
  if (canAttackFrom(mission, defender, attacker, defenderRange)) {
    counter = {
      hit: Math.max(15, Math.min(95, defender.spec.hit - 15)),
      damage: Math.max(1, Math.round((defender.spec.damage[0] + defender.spec.damage[1]) / 4)),
    };
  }

  return { hit, dmgMin, dmgMax, modifiers, flanked, counter, dist };
}

// Roll one attack. `rng` returns [0,1). The reason string is what the
// battle log and floating text show, hit or miss.
export function resolveAttack(rng, preview, attacker, defender) {
  const roll = Math.floor(rng() * 100) + 1;
  if (roll > preview.hit) {
    let worst = null;
    for (const mod of preview.modifiers) {
      if (mod.value < 0 && (!worst || mod.value < worst.value)) worst = mod;
    }
    const reason = worst
      ? "Missed — " + worst.label.toLowerCase() + " (" + worst.value + "%)"
      : "Missed — the shot went wide";
    return { hit: false, damage: 0, roll, reason };
  }
  const span = preview.dmgMax - preview.dmgMin;
  const damage = preview.dmgMin + Math.floor(rng() * (span + 1));
  return { hit: true, damage, roll, reason: "Hit for " + damage };
}

export function applyDamage(defender, damage) {
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 1;
  defender.shake = 1;
  if (defender.hp <= 0) defender.alive = false;
  return !defender.alive;
}

// Expected damage of an attack, for the enemy AI's target scoring.
export function expectedDamage(preview) {
  return (preview.hit / 100) * ((preview.dmgMin + preview.dmgMax) / 2);
}
