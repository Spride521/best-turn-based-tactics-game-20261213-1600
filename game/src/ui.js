// DOM side of the interface: turn-order queue, unit card, damage preview,
// battle log, banners and the victory/defeat card. The board is canvas;
// everything a player reads as text lives here.

import { statusLabels } from "./units.js";

const el = (id) => document.getElementById(id);

export const ui = {
  missionLine: el("mission-line"),
  objectiveText: el("objective-text"),
  objectiveProgress: el("objective-progress"),
  roundNumber: el("round-number"),
  phaseLabel: el("phase-label"),
  turnQueue: el("turn-queue"),
  banner: el("banner"),
  endScreen: el("end-screen"),
  medallion: el("unit-medallion"),
  unitName: el("unit-name"),
  unitRole: el("unit-role"),
  unitHpText: el("unit-hp-text"),
  unitHpFill: el("unit-hp-fill"),
  statMove: el("stat-move"),
  statRange: el("stat-range"),
  statDamage: el("stat-damage"),
  statSpeed: el("stat-speed"),
  unitStatus: el("unit-status"),
  previewBody: el("preview-body"),
  abilityButton: el("ability-button"),
  waitButton: el("wait-button"),
  restartButton: el("restart-button"),
  soundButton: el("sound-button"),
  battleLog: el("battle-log"),
};

export function renderMissionHeader(state) {
  ui.missionLine.textContent =
    "Mission " + (state.missionIndex + 1) + " · " + state.mission.name;
  ui.objectiveText.textContent = state.mission.objective;
  const enemiesLeft = state.units.filter((u) => u.alive && u.side === "enemy").length;
  const wardensLeft = state.units.filter((u) => u.alive && u.side === "warden").length;
  ui.objectiveProgress.textContent =
    "Enemies left: " + enemiesLeft + " · Wardens standing: " + wardensLeft +
    " · Defeat them all to end the map";
  ui.roundNumber.textContent = String(state.round);
  document.querySelectorAll(".mission-tab").forEach((tab, i) => {
    tab.classList.toggle("active", i === state.missionIndex);
  });
}

// The queue shows the whole round in initiative order: who acted (dimmed),
// who is acting now (amber, NOW), and who is next.
export function renderTurnQueue(state) {
  ui.turnQueue.innerHTML = "";
  state.queue.forEach((unit, index) => {
    if (!unit.alive) return;
    const chip = document.createElement("li");
    chip.className =
      "queue-chip" + (unit.side === "enemy" ? " enemy" : "") +
      (index === state.queueIndex ? " active" : "") +
      (index < state.queueIndex ? " done" : "");
    const dot = document.createElement("span");
    dot.className = "chip-dot";
    dot.style.background = unit.spec.color;
    dot.textContent = unit.spec.initial;
    chip.appendChild(dot);
    const label = document.createElement("span");
    label.textContent = unit.spec.short;
    chip.appendChild(label);
    const hp = document.createElement("span");
    hp.className = "chip-hp";
    hp.textContent = unit.hp + "hp";
    chip.appendChild(hp);
    if (index === state.queueIndex) {
      const now = document.createElement("span");
      now.className = "chip-next";
      now.textContent = "NOW";
      chip.appendChild(now);
    } else if (index === state.queueIndex + 1) {
      const next = document.createElement("span");
      next.className = "chip-next";
      next.textContent = "NEXT";
      chip.appendChild(next);
    }
    ui.turnQueue.appendChild(chip);
  });
}

export function renderUnitCard(state, range) {
  const unit = state.activeUnit;
  if (!unit) return;
  ui.medallion.textContent = unit.spec.initial;
  ui.medallion.style.background = unit.spec.color;
  ui.unitName.textContent = unit.name;
  ui.unitRole.textContent = unit.spec.role;
  ui.unitHpText.textContent = "HP " + unit.hp + " / " + unit.maxHp;
  ui.unitHpFill.style.width = Math.max(0, (unit.hp / unit.maxHp) * 100) + "%";
  ui.statMove.textContent = unit.rooted > 0 ? "0" : String(unit.spec.move);
  ui.statRange.textContent = String(range);
  ui.statDamage.textContent = unit.spec.damage[0] + "–" + unit.spec.damage[1];
  ui.statSpeed.textContent = String(unit.spec.speed);

  const statuses = statusLabels(unit);
  let statusText;
  if (state.gameOver) {
    statusText = state.victory ? "The causeway is quiet again." : "The lanterns have gone out.";
  } else if (unit.side === "enemy") {
    statusText = "Enemy turn — watch where it moves and who it targets.";
  } else if (state.abilityArmed) {
    statusText = "Ability armed: click a violet target. Esc cancels.";
  } else {
    const parts = [];
    parts.push(unit.hasMoved ? "Moved ✓" : "Blue tiles = move");
    parts.push(unit.hasActed ? "Acted ✓" : "Amber tiles = attack range");
    statusText = parts.join(" · ");
  }
  if (statuses.length > 0) statusText += " · " + statuses.join(", ");
  ui.unitStatus.textContent = statusText;

  const ability = unit.spec.ability;
  if (ability) {
    ui.abilityButton.textContent =
      "Q · " + ability.name + (unit.cooldown > 0 ? " (ready in " + unit.cooldown + ")" : "");
    ui.abilityButton.disabled =
      unit.side !== "warden" || unit.hasActed || unit.cooldown > 0 || state.busy || state.gameOver;
    ui.abilityButton.classList.toggle("armed", state.abilityArmed);
  } else {
    ui.abilityButton.textContent = "Enemy ability";
    ui.abilityButton.disabled = true;
    ui.abilityButton.classList.remove("armed");
  }
  ui.waitButton.disabled = unit.side !== "warden" || state.busy || state.gameOver;
  ui.phaseLabel.textContent = state.gameOver
    ? state.victory ? "Victory" : "Defeat"
    : unit.side === "warden" ? "Your move" : "Enemy turn";
  ui.phaseLabel.style.color = unit.side === "warden" ? "#37d0b4" : "#ff6b5e";
}

export function renderPreview(preview, attacker, defender) {
  if (!preview || !defender) {
    ui.previewBody.textContent =
      "Hover or tap an enemy inside the amber range to preview hit chance, damage, cover, high ground, flanking and counterattack before you commit.";
    return;
  }
  const mods = preview.modifiers
    .map((mod) => {
      const cls = mod.value > 0 ? "pv-good" : mod.value < 0 ? "pv-bad" : "";
      const sign = mod.value > 0 ? "+" : "";
      const value = mod.value !== 0 ? " " + sign + mod.value + "%" : "";
      return '<li class="' + cls + '">' + mod.label + value + "</li>";
    })
    .join("");
  const lethal = preview.dmgMin >= defender.hp
    ? ' <span class="pv-good">— a certain kill</span>'
    : preview.dmgMax >= defender.hp
      ? ' <span class="pv-good">— can kill</span>'
      : "";
  const counter = preview.counter
    ? '<div class="pv-counter">Counterattack warning: ' + defender.spec.short +
      " strikes back at " + preview.counter.hit + "% for " + preview.counter.damage + "</div>"
    : "<div>No counterattack — out of its range.</div>";
  ui.previewBody.innerHTML =
    '<div class="pv-head">' + attacker.spec.short + " → " + defender.name +
    " (" + defender.hp + " HP)</div>" +
    '<span class="pv-hit">' + preview.hit + "% hit</span> · damage " +
    preview.dmgMin + "–" + preview.dmgMax + lethal +
    (mods ? "<ul>" + mods + "</ul>" : "<div>Clean shot, no modifiers.</div>") +
    counter;
}

export function renderAbilityPreview(unit) {
  const ability = unit.spec.ability;
  ui.previewBody.innerHTML =
    '<div class="pv-head">' + ability.name + "</div>" +
    "<div>" + ability.blurb + "</div>" +
    "<div>Click a violet target tile to use it. Esc cancels.</div>";
}

export function renderLog(state) {
  ui.battleLog.innerHTML = "";
  for (const line of state.log.slice(0, 6)) {
    const item = document.createElement("li");
    item.textContent = line;
    ui.battleLog.appendChild(item);
  }
  // The panel holds exactly 4 lines; drop whole entries that would not
  // fit instead of showing a clipped half-line or half an entry.
  while (ui.battleLog.children.length > 1 &&
         ui.battleLog.scrollHeight > ui.battleLog.clientHeight) {
    ui.battleLog.removeChild(ui.battleLog.lastChild);
  }
}

let bannerTimer = null;
export function showBanner(title, subtitle, holdMs) {
  ui.banner.innerHTML = title + (subtitle ? "<small>" + subtitle + "</small>" : "");
  ui.banner.classList.remove("hidden");
  ui.banner.style.opacity = "1";
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    ui.banner.style.opacity = "0";
    setTimeout(() => ui.banner.classList.add("hidden"), 260);
  }, holdMs || 1150);
}

export function hideBanner() {
  if (bannerTimer) clearTimeout(bannerTimer);
  ui.banner.classList.add("hidden");
}

export function showEndScreen(state, onNext, onRestart) {
  const wardensStanding = state.units.filter((u) => u.alive && u.side === "warden").length;
  const isLast = state.missionIndex >= 2;
  ui.endScreen.innerHTML = "";
  const card = document.createElement("div");
  card.className = "end-card";
  const title = document.createElement("h2");
  title.textContent = state.victory ? "Victory!" : "The Lanterns Fall";
  card.appendChild(title);
  const line = document.createElement("p");
  line.textContent = state.victory
    ? state.mission.name + " is clear. The tide pulls back and the bell stays silent."
    : "Every warden is down. Rework the approach: cover, high ground, and root the fast ones first.";
  card.appendChild(line);
  const stats = document.createElement("p");
  stats.className = "end-stats";
  stats.textContent =
    "Rounds: " + state.round + " · Wardens standing: " + wardensStanding + "/4" +
    " · Damage dealt: " + state.stats.damageDealt +
    " · Healing: " + state.stats.healingDone;
  card.appendChild(stats);
  if (state.victory && !isLast) {
    const next = document.createElement("button");
    next.type = "button";
    next.textContent = "Next mission →";
    next.addEventListener("click", onNext);
    card.appendChild(next);
  }
  const again = document.createElement("button");
  again.type = "button";
  again.textContent = state.victory && isLast ? "Play again from Mission 1" : "Restart mission (R)";
  again.addEventListener("click", onRestart);
  card.appendChild(again);
  ui.endScreen.appendChild(card);
  ui.endScreen.classList.remove("hidden");
}

export function hideEndScreen() {
  ui.endScreen.classList.add("hidden");
  ui.endScreen.innerHTML = "";
}
