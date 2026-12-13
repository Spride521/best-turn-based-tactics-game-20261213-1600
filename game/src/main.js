// Tideglass Wardens — game state and turn flow.
// Individual initiative: every unit acts once per round in speed order,
// each activation is a move plus one action, in either order.

import { MISSIONS, terrainKeyAt, terrainName } from "./missions.js";
import { makeUnit, resetUnitIds } from "./units.js";
import {
  reachableTiles, rangeTiles, unitAt, manhattan, tileKey,
  canAttackFrom, hasLineOfSight, stepToward, neighbours,
} from "./board.js";
import { previewAttack, resolveAttack, applyDamage, rangeOfUnit } from "./combat.js";
import { chooseEnemyPlan, huskShouldToll } from "./ai.js";
import { drawScene, TILE } from "./render.js";
import {
  ui, renderMissionHeader, renderTurnQueue, renderUnitCard,
  renderPreview, renderAbilityPreview, renderLog,
  showBanner, hideBanner, showEndScreen, hideEndScreen,
} from "./ui.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

let state = null;
let generation = 0; // bumped on restart so stale async turns stop
let restartCount = 0;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logLine(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 30);
  renderLog(state);
}

function addEffect(kind, from, to, color, dur, radius) {
  state.effects.push({
    kind, x: from.x, y: from.y, tx: to.x, ty: to.y,
    color, t: 0, dur: dur || 0.45, radius,
  });
}

function addFloater(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, t: 0 });
}

// ---------- mission setup ----------

export function startMission(missionIndex, announce) {
  generation++;
  const mission = MISSIONS[missionIndex];
  resetUnitIds();
  const units = [];
  for (const [classKey, x, y] of mission.wardens) units.push(makeUnit(classKey, "warden", x, y));
  for (const [classKey, x, y] of mission.enemies) units.push(makeUnit(classKey, "enemy", x, y));
  state = {
    mission,
    missionIndex,
    units,
    round: 1,
    queue: [],
    queueIndex: 0,
    activeUnit: null,
    hover: null,
    cursor: null,
    abilityArmed: false,
    busy: false,
    ending: false,
    gameOver: false,
    victory: false,
    log: [],
    effects: [],
    floaters: [],
    stats: { damageDealt: 0, healingDone: 0 },
    rng: mulberry32(20261214 + missionIndex * 104729 + restartCount * 7919),
  };
  hideEndScreen();
  buildQueue();
  logLine(mission.intro);
  logLine("Turn order is by speed — the Netcaster acts first. Root the pack, then strike.");
  if (announce !== false) {
    showBanner("Mission " + (missionIndex + 1), mission.name + " — " + mission.objective, 1500);
  }
  beginActivation();
}

function buildQueue() {
  state.queue = state.units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => {
      if (b.spec.speed !== a.spec.speed) return b.spec.speed - a.spec.speed;
      if (a.side !== b.side) return a.side === "warden" ? -1 : 1;
      return a.id - b.id;
    });
  state.queueIndex = 0;
}

// ---------- view model for the renderer ----------

function computeView() {
  const unit = state.activeUnit;
  const view = {
    moveTiles: new Map(),
    rangeTiles: [],
    abilityTiles: [],
    pathTiles: null,
    hover: state.hover,
    cursor: state.cursor,
    activeId: unit ? unit.id : -1,
    targetableIds: new Set(),
  };
  if (!unit || state.gameOver || unit.side !== "warden") return view;
  if (!state.busy && !unit.hasMoved && unit.rooted === 0) {
    view.moveTiles = reachableTiles(state.mission, state.units, unit);
  }
  if (state.abilityArmed && !unit.hasActed) {
    const ability = unit.spec.ability;
    view.abilityTiles = rangeTiles(unit.x, unit.y, unit.classKey === "mender" ? 0 : 1, ability.range);
    for (const other of state.units) {
      if (other.alive && isValidAbilityTarget(unit, other)) view.targetableIds.add(other.id);
    }
  } else if (!unit.hasActed) {
    const range = rangeOfUnit(state.mission, unit);
    view.rangeTiles = rangeTiles(unit.x, unit.y, unit.spec.minRange, range);
    for (const other of state.units) {
      if (other.alive && other.side === "enemy" && canAttackFrom(state.mission, unit, other, range)) {
        view.targetableIds.add(other.id);
      }
    }
  }
  const focus = state.cursor || state.hover;
  if (focus && view.moveTiles.has(tileKey(focus.x, focus.y))) {
    view.pathTiles = view.moveTiles.get(tileKey(focus.x, focus.y)).path;
  }
  return view;
}

function refresh() {
  renderMissionHeader(state);
  renderTurnQueue(state);
  const unit = state.activeUnit;
  renderUnitCard(state, unit ? rangeOfUnit(state.mission, unit) : 0);
  updateHoverPreview();
}

function updateHoverPreview() {
  const unit = state.activeUnit;
  if (!unit || state.gameOver) return;
  if (state.abilityArmed && unit.side === "warden") {
    renderAbilityPreview(unit);
    return;
  }
  const focus = state.cursor || state.hover;
  if (unit.side === "warden" && focus && !unit.hasActed) {
    const target = unitAt(state.units, focus.x, focus.y);
    if (target && target.side === "enemy") {
      const range = rangeOfUnit(state.mission, unit);
      if (canAttackFrom(state.mission, unit, target, range)) {
        renderPreview(previewAttack(state.mission, state.units, unit, target), unit, target);
        return;
      }
      const dist = manhattan(unit.x, unit.y, target.x, target.y);
      ui.previewBody.innerHTML =
        '<div class="pv-head">' + target.name + " (" + target.hp + " HP)</div>" +
        "<div>Out of reach: distance " + dist + ", your range is " +
        (unit.spec.minRange > 1 ? unit.spec.minRange + "–" : "") + range +
        (dist > 1 && !hasLineOfSight(state.mission, unit.x, unit.y, target.x, target.y)
          ? ". Rock or bell blocks the shot."
          : ". Move into the amber ring first.") +
        "</div>";
      return;
    }
  }
  renderPreview(null, null, null);
}

// ---------- turn flow ----------

function beginActivation() {
  state.ending = false;
  // Skip units killed before their slot came up.
  while (state.queueIndex < state.queue.length && !state.queue[state.queueIndex].alive) {
    state.queueIndex++;
  }
  if (state.queueIndex >= state.queue.length) {
    state.round++;
    buildQueue();
    showBanner("Round " + state.round, "Initiative reshuffles by speed", 900);
    logLine("— Round " + state.round + " —");
  }
  const unit = state.queue[state.queueIndex];
  state.activeUnit = unit;
  state.abilityArmed = false;
  unit.hasMoved = false;
  unit.hasActed = false;
  if (unit.cooldown > 0) unit.cooldown--;
  state.cursor = unit.side === "warden" ? { x: unit.x, y: unit.y } : null;
  refresh();
  if (unit.side === "enemy" && !state.gameOver) {
    runEnemyActivation(unit, generation);
  } else {
    sfx.turn();
  }
}

async function endActivation() {
  // Reentrancy guard: double E, E + End-turn click, or E during the
  // auto-end window must not advance the queue twice, and a restart
  // during the pause must not let this stale call touch the new mission.
  if (state.ending || state.busy || state.gameOver) return;
  state.ending = true;
  const gen = generation;
  const unit = state.activeUnit;
  if (unit) {
    // Statuses tick down at the end of the afflicted unit's own turn.
    if (unit.rooted > 0) unit.rooted--;
    if (unit.blinded > 0) unit.blinded--;
    if (unit.soaked > 0) unit.soaked--;
  }
  state.abilityArmed = false;
  state.queueIndex++;
  await sleep(260);
  if (gen !== generation) return;
  if (!state.gameOver) beginActivation();
}

function checkGameEnd() {
  const enemiesAlive = state.units.some((u) => u.alive && u.side === "enemy");
  const wardensAlive = state.units.some((u) => u.alive && u.side === "warden");
  if (enemiesAlive && wardensAlive) return false;
  state.gameOver = true;
  state.victory = wardensAlive;
  state.busy = true;
  refresh();
  if (state.victory) sfx.victory();
  else sfx.defeat();
  const gen = generation;
  setTimeout(() => {
    if (gen !== generation) return;
    showEndScreen(
      state,
      () => { restartCount = 0; startMission(Math.min(2, state.missionIndex + 1)); },
      () => {
        if (state.victory && state.missionIndex >= 2) {
          restartCount = 0;
          startMission(0);
        } else {
          restartCount++;
          startMission(state.missionIndex);
        }
      }
    );
  }, 850);
  return true;
}

async function maybeAutoEnd(gen) {
  const unit = state.activeUnit;
  if (unit && unit.side === "warden" && unit.hasMoved && unit.hasActed && !state.gameOver) {
    await sleep(420);
    // Only end if this same unit is still the active one: the player may
    // have ended manually during the window, advancing to the next unit.
    if (gen === generation && state.activeUnit === unit && !state.ending && !state.gameOver) {
      endActivation();
    }
  }
}

// ---------- movement ----------

async function animateMove(unit, path, gen) {
  state.busy = true;
  refresh();
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    if (gen !== generation) return;
    unit.x = path[i][0];
    unit.y = path[i][1];
    await sleep(150);
  }
  await sleep(90);
  state.busy = false;
  refresh();
}

async function playerMoveTo(tile) {
  const unit = state.activeUnit;
  const gen = generation;
  unit.hasMoved = true;
  const terrain = terrainName(terrainKeyAt(state.mission, tile.x, tile.y));
  await animateMove(unit, tile.path, gen);
  if (gen !== generation) return;
  logLine(unit.name + " moves to " + terrain.toLowerCase() + ".");
  refresh();
  maybeAutoEnd(gen);
}

// ---------- attacks ----------

async function performAttack(attacker, defender, gen, isCounter) {
  const preview = previewAttack(state.mission, state.units, attacker, defender);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (dist > 1) {
    addEffect("projectile", attacker, defender, attacker.spec.color, 0.38);
    sfx.shoot();
    await sleep(360);
  } else {
    addEffect("slash", attacker, defender, attacker.spec.color, 0.35);
    sfx.melee();
    await sleep(260);
  }
  if (gen !== generation) return;
  const result = resolveAttack(state.rng, preview, attacker, defender);
  if (result.hit) {
    const died = applyDamage(defender, result.damage);
    if (attacker.side === "warden") state.stats.damageDealt += result.damage;
    addFloater(defender, "-" + result.damage, defender.side === "enemy" ? "#ffd9a0" : "#ff8a7a");
    sfx.hit();
    logLine(
      (isCounter ? "Counter! " : "") + attacker.name + " hits " + defender.name +
      " for " + result.damage + (died ? " — down!" : " (" + defender.hp + " HP left).")
    );
    if (died) {
      sfx.death();
      addEffect("ring", defender, defender, defender.spec.color, 0.6, 52);
    } else if (attacker.spec.soaks && defender.side === "warden") {
      defender.soaked = 2;
      addFloater(defender, "Soaked", "#5ec8d8");
      logLine(defender.name + " is soaked: −10% hit for 2 rounds.");
    } else if (attacker.classKey === "mender" && defender.side === "enemy") {
      // The mender's wave shoves the target one tile away.
      const away = stepToward(state.mission, state.units, defender.x, defender.y,
        defender.x + (defender.x - attacker.x), defender.y + (defender.y - attacker.y));
      if (away && manhattan(away[0], away[1], attacker.x, attacker.y) >
          manhattan(defender.x, defender.y, attacker.x, attacker.y)) {
        defender.x = away[0];
        defender.y = away[1];
        logLine("The wave shoves " + defender.name + " back.");
      }
    }
  } else {
    addFloater(defender, "MISS", "#c7d7de");
    sfx.miss();
    logLine(attacker.name + " attacks " + defender.name + ": " + result.reason + ".");
  }
  refresh();
  if (checkGameEnd()) return;
  // Counterattack from a surviving defender, at half strength.
  if (!isCounter && defender.alive && attacker.alive && preview.counter) {
    await sleep(420);
    if (gen !== generation || state.gameOver) return;
    const counterPreview = {
      hit: preview.counter.hit,
      dmgMin: preview.counter.damage,
      dmgMax: preview.counter.damage,
      modifiers: [],
    };
    const distBack = manhattan(defender.x, defender.y, attacker.x, attacker.y);
    addEffect(distBack > 1 ? "projectile" : "slash", defender, attacker, defender.spec.color, 0.35);
    sfx.melee();
    await sleep(320);
    if (gen !== generation) return;
    const counterResult = resolveAttack(state.rng, counterPreview, defender, attacker);
    if (counterResult.hit) {
      const died = applyDamage(attacker, counterResult.damage);
      addFloater(attacker, "-" + counterResult.damage, "#ff8a7a");
      sfx.hit();
      logLine("Counter! " + defender.name + " hits " + attacker.name + " for " +
        counterResult.damage + (died ? " — down!" : "."));
      if (died) sfx.death();
    } else {
      addFloater(attacker, "MISS", "#c7d7de");
      logLine("Counter from " + defender.name + " misses.");
    }
    refresh();
    checkGameEnd();
  }
}

async function playerAttack(defender) {
  const unit = state.activeUnit;
  const gen = generation;
  unit.hasActed = true;
  state.busy = true;
  refresh();
  await performAttack(unit, defender, gen, false);
  if (gen !== generation) return;
  state.busy = false;
  refresh();
  maybeAutoEnd(gen);
}

// ---------- abilities ----------

function isValidAbilityTarget(unit, target) {
  const ability = unit.spec.ability;
  const dist = manhattan(unit.x, unit.y, target.x, target.y);
  if (unit.classKey === "mender") {
    return target.side === "warden" && dist <= ability.range;
  }
  if (target.side !== "enemy" || dist < 1 || dist > ability.range) return false;
  if (dist > 1 && !hasLineOfSight(state.mission, unit.x, unit.y, target.x, target.y)) return false;
  return true;
}

async function playerUseAbility(target) {
  const unit = state.activeUnit;
  const gen = generation;
  unit.hasActed = true;
  unit.cooldown = unit.spec.ability.cooldown;
  state.abilityArmed = false;
  state.busy = true;
  refresh();

  if (unit.classKey === "harpooner") {
    addEffect("projectile", unit, target, "#37d0b4", 0.36);
    sfx.pull();
    await sleep(340);
    if (gen !== generation) return;
    const died = applyDamage(target, 4);
    state.stats.damageDealt += 4;
    addFloater(target, "-4", "#ffd9a0");
    logLine("Dragging Harpoon spears " + target.name + " for 4" + (died ? " — down!" : "."));
    if (!died) {
      for (let step = 0; step < 2; step++) {
        if (manhattan(unit.x, unit.y, target.x, target.y) <= 1) break;
        const next = stepToward(state.mission, state.units, target.x, target.y, unit.x, unit.y);
        if (!next) break;
        target.x = next[0];
        target.y = next[1];
        await sleep(170);
        if (gen !== generation) return;
      }
      logLine(target.name + " is dragged toward the Harpooner, off its ground.");
    }
  } else if (unit.classKey === "lantern") {
    addEffect("flare", unit, target, "#ffcf7a", 0.7);
    sfx.flare();
    await sleep(420);
    if (gen !== generation) return;
    const died = applyDamage(target, 2);
    state.stats.damageDealt += 2;
    if (!died) target.blinded = 2;
    addFloater(target, "Blinded", "#ffcf7a");
    logLine("Flare Blind sears " + target.name + " for 2 — blinded, −35% hit for 2 rounds.");
  } else if (unit.classKey === "mender") {
    addEffect("heal", unit, target, "#7be0a3", 0.8);
    sfx.heal();
    await sleep(420);
    if (gen !== generation) return;
    const healed = Math.min(10, target.maxHp - target.hp);
    target.hp += healed;
    target.blinded = 0;
    target.soaked = 0;
    state.stats.healingDone += healed;
    addFloater(target, "+" + healed, "#7be0a3");
    logLine("Tide Mend restores " + target.name + " for " + healed + " HP and cleanses it.");
  } else if (unit.classKey === "netcaster") {
    addEffect("net", unit, target, "#b78cff", 0.75);
    sfx.net();
    await sleep(440);
    if (gen !== generation) return;
    const caught = [target];
    for (const [nx, ny] of neighbours(target.x, target.y)) {
      const other = unitAt(state.units, nx, ny);
      if (other && other.side === "enemy") caught.push(other);
    }
    for (const foe of caught) {
      const died = applyDamage(foe, 2);
      state.stats.damageDealt += 2;
      if (!died) foe.rooted = 1;
      addFloater(foe, died ? "Down" : "Rooted", "#d9c8ff");
    }
    logLine("Net Snare roots " + caught.map((f) => f.name).join(", ") +
      " — no movement next turn.");
  }

  refresh();
  if (checkGameEnd()) return;
  state.busy = false;
  refresh();
  maybeAutoEnd(gen);
}

// ---------- enemy activation ----------

async function runEnemyActivation(unit, gen) {
  state.busy = true;
  refresh();
  await sleep(620);
  if (gen !== generation || state.gameOver || !unit.alive) return;

  if (unit.classKey === "husk" && huskShouldToll(state.units, unit)) {
    unit.tollCharge = 0;
    addEffect("toll", unit, unit, "#d8b25e", 0.95, 150);
    sfx.toll();
    showBanner("The Bell Tolls", "Shockwave — every warden within 2 tiles takes 5", 950);
    await sleep(620);
    if (gen !== generation) return;
    for (const warden of state.units) {
      if (warden.alive && warden.side === "warden" &&
          manhattan(warden.x, warden.y, unit.x, unit.y) <= 2) {
        const died = applyDamage(warden, 5);
        addFloater(warden, "-5", "#ff8a7a");
        logLine("The toll slams " + warden.name + " for 5" + (died ? " — down!" : "."));
        if (died) sfx.death();
      }
    }
    refresh();
    if (checkGameEnd()) return;
    state.busy = false;
    endActivation();
    return;
  }
  if (unit.classKey === "husk") unit.tollCharge++;

  const plan = chooseEnemyPlan(state.mission, state.units, unit);
  if (plan.moveTo) {
    const terrain = terrainName(terrainKeyAt(state.mission, plan.moveTo.x, plan.moveTo.y));
    await animateMove(unit, plan.moveTo.path, gen);
    if (gen !== generation || state.gameOver) return;
    state.busy = true;
    logLine(unit.name + " moves to " + terrain.toLowerCase() + ".");
    refresh();
    await sleep(300);
    if (gen !== generation) return;
  }
  if (plan.target && plan.target.alive &&
      canAttackFrom(state.mission, unit, plan.target, rangeOfUnit(state.mission, unit))) {
    await performAttack(unit, plan.target, gen, false);
    if (gen !== generation) return;
  } else {
    logLine(unit.name + " waits, watching the lanterns.");
    await sleep(320);
  }
  if (state.gameOver) return;
  state.busy = false;
  refresh();
  endActivation();
}

// ---------- input ----------

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * 12);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * 9);
  if (x < 0 || y < 0 || x >= 12 || y >= 9) return null;
  return { x, y };
}

function handleTileChosen(tile) {
  const unit = state.activeUnit;
  if (!unit || unit.side !== "warden" || state.busy || state.ending || state.gameOver) return;
  const target = unitAt(state.units, tile.x, tile.y);

  if (state.abilityArmed) {
    if (target && isValidAbilityTarget(unit, target)) {
      playerUseAbility(target);
    } else {
      logLine("No valid ability target there — violet tiles are in reach.");
    }
    return;
  }
  if (target && target.side === "enemy" && !unit.hasActed &&
      canAttackFrom(state.mission, unit, target, rangeOfUnit(state.mission, unit))) {
    playerAttack(target);
    return;
  }
  if (!unit.hasMoved && unit.rooted === 0) {
    const reach = reachableTiles(state.mission, state.units, unit);
    const dest = reach.get(tileKey(tile.x, tile.y));
    if (dest) {
      playerMoveTo(dest);
      return;
    }
  }
  if (target && target.side === "enemy") {
    logLine(target.name + " is out of range — blue tiles move you, amber is your range.");
  } else if (target && target.side === "warden" && target.id !== unit.id) {
    logLine(target.name + " acts on its own slot in the turn order.");
  }
}

canvas.addEventListener("mousemove", (event) => {
  const tile = tileFromEvent(event);
  const changed = JSON.stringify(tile) !== JSON.stringify(state.hover);
  state.hover = tile;
  state.cursor = null;
  if (changed) updateHoverPreview();
});
canvas.addEventListener("mouseleave", () => {
  state.hover = null;
  updateHoverPreview();
});
canvas.addEventListener("click", (event) => {
  const tile = tileFromEvent(event);
  if (tile) {
    state.cursor = tile;
    sfx.select();
    handleTileChosen(tile);
    refresh();
  }
});

function toggleAbility() {
  const unit = state.activeUnit;
  if (!unit || unit.side !== "warden" || unit.hasActed || unit.cooldown > 0 ||
      state.busy || state.ending || state.gameOver) return;
  state.abilityArmed = !state.abilityArmed;
  sfx.select();
  refresh();
}

ui.abilityButton.addEventListener("click", toggleAbility);
ui.waitButton.addEventListener("click", () => {
  const unit = state.activeUnit;
  if (unit && unit.side === "warden" && !state.busy && !state.ending && !state.gameOver) {
    logLine(unit.name + " ends its turn.");
    endActivation();
  }
});
ui.restartButton.addEventListener("click", () => {
  restartCount++;
  startMission(state.missionIndex);
});
ui.soundButton.addEventListener("click", () => {
  setMuted(!isMuted());
  ui.soundButton.textContent = isMuted() ? "Sound: off" : "Sound: on";
});
document.querySelectorAll(".mission-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    restartCount = 0;
    startMission(Number(tab.dataset.mission));
  });
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const unit = state.activeUnit;
  if (key === "r") {
    restartCount++;
    startMission(state.missionIndex);
    return;
  }
  if (key === "m") {
    setMuted(!isMuted());
    ui.soundButton.textContent = isMuted() ? "Sound: off" : "Sound: on";
    return;
  }
  if (!unit || state.gameOver) return;
  if (!state.cursor) state.cursor = { x: unit.x, y: unit.y };
  const moves = {
    arrowup: [0, -1], w: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0],
    arrowright: [1, 0], d: [1, 0],
  };
  if (moves[key]) {
    event.preventDefault();
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + moves[key][0])),
      y: Math.max(0, Math.min(8, state.cursor.y + moves[key][1])),
    };
    updateHoverPreview();
  } else if (key === "enter" || key === " ") {
    event.preventDefault();
    handleTileChosen(state.cursor);
    refresh();
  } else if (key === "q") {
    toggleAbility();
  } else if (key === "e") {
    if (unit.side === "warden" && !state.busy && !state.ending) {
      logLine(unit.name + " ends its turn.");
      endActivation();
    }
  } else if (key === "escape") {
    state.abilityArmed = false;
    refresh();
  } else if (key === "tab") {
    event.preventDefault();
    const foes = state.units.filter((u) => u.alive && u.side === "enemy");
    if (foes.length > 0) {
      const current = foes.findIndex(
        (f) => state.cursor && f.x === state.cursor.x && f.y === state.cursor.y
      );
      const next = foes[(current + 1) % foes.length];
      state.cursor = { x: next.x, y: next.y };
      updateHoverPreview();
    }
  }
});

// ---------- render loop ----------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state) {
    for (const unit of state.units) {
      const speed = 7.5 * dt;
      unit.px += Math.max(-speed, Math.min(speed, unit.x - unit.px));
      unit.py += Math.max(-speed, Math.min(speed, unit.y - unit.py));
      if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.6);
      if (unit.shake > 0) unit.shake = Math.max(0, unit.shake - dt * 2.2);
    }
    for (const effect of state.effects) effect.t += dt / effect.dur;
    state.effects = state.effects.filter((e) => e.t < 1);
    for (const floater of state.floaters) floater.t += dt / 1.15;
    state.floaters = state.floaters.filter((f) => f.t < 1);
    drawScene(ctx, state, computeView(), now);
  }
  requestAnimationFrame(frame);
}

startMission(0);
requestAnimationFrame(frame);

// Small handle for automated play-testing in a real browser.
window.Tideglass = {
  get state() { return state; },
  startMission,
  version: "1.0.0",
};
