// Canvas rendering: hand-drawn terrain, distinct unit silhouettes per
// class, move/range overlays that never hide the board, and combat effects.

import { GRID_W, GRID_H } from "./missions.js";
import { tileKey } from "./board.js";

export const TILE = 64;

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStoneTile(ctx, x, y, px, py, shallow) {
  const v = hash2(x, y);
  if (shallow) {
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, "#2b7ea6");
    grad.addColorStop(1, "#1d5f83");
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    // Submerged causeway stones showing through the water.
    ctx.fillStyle = "rgba(140, 190, 190, 0.28)";
    roundedRect(ctx, px + 7 + v * 8, py + 10, 34, 20, 6);
    ctx.fill();
    roundedRect(ctx, px + 22, py + 36 + v * 6, 30, 18, 6);
    ctx.fill();
    return;
  }
  const base = 58 + Math.floor(v * 14);
  ctx.fillStyle = "rgb(" + (base - 8) + "," + (base + 34) + "," + (base + 38) + ")";
  ctx.fillRect(px, py, TILE, TILE);
  // Worn flagstone seams and speckle.
  ctx.strokeStyle = "rgba(10, 40, 48, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 21 + v * 6);
  ctx.lineTo(px + TILE - 4, py + 19 + v * 8);
  ctx.moveTo(px + 24 + v * 14, py + 4);
  ctx.lineTo(px + 22 + v * 14, py + TILE - 4);
  ctx.stroke();
  ctx.fillStyle = "rgba(220, 240, 230, 0.10)";
  for (let i = 0; i < 4; i++) {
    const sx = px + 8 + hash2(x * 7 + i, y * 3) * 48;
    const sy = py + 8 + hash2(x * 3, y * 7 + i) * 48;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWaveMarks(ctx, px, py, time, seed) {
  ctx.strokeStyle = "rgba(190, 235, 245, 0.55)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 2; i++) {
    const wy = py + 18 + i * 26 + Math.sin(time * 0.0016 + seed * 6 + i * 2) * 2.5;
    const wx = px + 10 + ((seed * 23 + i * 17) % 22);
    ctx.beginPath();
    ctx.arc(wx, wy, 7, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx + 16, wy + 3, 6, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function drawCoral(ctx, px, py, seed) {
  const cx = px + TILE / 2;
  const cy = py + TILE - 12;
  ctx.lineCap = "round";
  const branches = [
    [0, -34, 0], [-13, -24, -0.5], [13, -26, 0.5], [-20, -13, -0.9], [20, -14, 0.9],
  ];
  for (const [dx, dy] of branches) {
    ctx.strokeStyle = "#c8553d";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + dx * 0.4, cy + dy * 0.6, cx + dx, cy + dy);
    ctx.stroke();
    ctx.strokeStyle = "#f08a6b";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 2);
    ctx.quadraticCurveTo(cx + dx * 0.4, cy + dy * 0.6, cx + dx, cy + dy);
    ctx.stroke();
    ctx.fillStyle = "#ffd9a0";
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  void seed;
}

function drawLanternPlatform(ctx, px, py, time) {
  // Wooden deck raised above the tide.
  ctx.fillStyle = "#8a6434";
  roundedRect(ctx, px + 4, py + 8, TILE - 8, TILE - 12, 5);
  ctx.fill();
  ctx.fillStyle = "#a67c40";
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(px + 6, py + 12 + i * 12, TILE - 12, 8);
  }
  ctx.strokeStyle = "rgba(60, 38, 12, 0.6)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 20 + i * 12);
    ctx.lineTo(px + TILE - 6, py + 20 + i * 12);
    ctx.stroke();
  }
  // Corner lantern posts with a breathing glow.
  const glow = 0.55 + Math.sin(time * 0.003) * 0.14;
  for (const [lx, ly] of [[px + 10, py + 12], [px + TILE - 10, py + 12]]) {
    const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
    halo.addColorStop(0, "rgba(255, 200, 90," + glow + ")");
    halo.addColorStop(1, "rgba(255, 200, 90, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5d4020";
    ctx.fillRect(lx - 1.6, ly, 3.2, 14);
    ctx.fillStyle = "#ffcf7a";
    roundedRect(ctx, lx - 4.5, ly - 8, 9, 10, 2.5);
    ctx.fill();
    ctx.strokeStyle = "#7d5a24";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function drawRock(ctx, px, py, seed) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2 + 4;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const pts = [
    [-24, 16], [-20, -6], [-8, -22], [8, -26], [22, -10], [25, 14], [10, 20], [-10, 20],
  ];
  ctx.beginPath();
  pts.forEach(([dx, dy], i) => {
    const jx = dx + (hash2(seed + i, seed) - 0.5) * 5;
    if (i === 0) ctx.moveTo(cx + jx, cy + dy);
    else ctx.lineTo(cx + jx, cy + dy);
  });
  ctx.closePath();
  const grad = ctx.createLinearGradient(cx, cy - 26, cx, cy + 20);
  grad.addColorStop(0, "#7d8f96");
  grad.addColorStop(1, "#46565e");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(20, 34, 40, 0.7)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(230, 245, 245, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 12);
  ctx.lineTo(cx - 2, cy - 20);
  ctx.lineTo(cx + 12, cy - 12);
  ctx.stroke();
  // Barnacle dots.
  ctx.fillStyle = "#cfe3dd";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx - 14 + i * 13, cy + 12 - (i % 2) * 5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBell(ctx, px, py) {
  const cx = px + TILE / 2;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE - 8, 27, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(px + 8, py, px + TILE - 8, py);
  grad.addColorStop(0, "#8a6a2c");
  grad.addColorStop(0.45, "#d8b25e");
  grad.addColorStop(1, "#7d5f1e");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 9, py + 10);
  ctx.quadraticCurveTo(cx - 20, py + 22, cx - 21, py + 44);
  ctx.lineTo(cx - 26, py + 52);
  ctx.lineTo(cx + 26, py + 52);
  ctx.lineTo(cx + 21, py + 44);
  ctx.quadraticCurveTo(cx + 20, py + 22, cx + 9, py + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(70, 50, 10, 0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#5d4712";
  ctx.beginPath();
  ctx.arc(cx, py + 9, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 66, 16, 0.65)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 22, py + 44);
  ctx.lineTo(cx + 22, py + 44);
  ctx.stroke();
  // Verdigris streaks.
  ctx.strokeStyle = "rgba(80, 160, 140, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 12, py + 18);
  ctx.lineTo(cx - 15, py + 42);
  ctx.moveTo(cx + 13, py + 16);
  ctx.lineTo(cx + 16, py + 40);
  ctx.stroke();
}

function drawTerrain(ctx, mission, time) {
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const px = x * TILE;
      const py = y * TILE;
      const letter = mission.map[y][x];
      const checker = (x + y) % 2 === 0;
      if (letter === "~") {
        drawStoneTile(ctx, x, y, px, py, true);
        drawWaveMarks(ctx, px, py, time, hash2(x, y));
      } else {
        drawStoneTile(ctx, x, y, px, py, false);
        if (!checker) {
          ctx.fillStyle = "rgba(6, 30, 40, 0.13)";
          ctx.fillRect(px, py, TILE, TILE);
        }
        if (letter === "c") drawCoral(ctx, px, py, hash2(x, y));
        if (letter === "^") drawLanternPlatform(ctx, px, py, time);
        if (letter === "#") drawRock(ctx, px, py, x * 10 + y);
        if (letter === "B") drawBell(ctx, px, py);
      }
    }
  }
  // Grid lines over everything terrain, under overlays and units.
  ctx.strokeStyle = "rgba(8, 36, 46, 0.55)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = 0; x <= GRID_W; x++) {
    ctx.moveTo(x * TILE + 0.5, 0);
    ctx.lineTo(x * TILE + 0.5, GRID_H * TILE);
  }
  for (let y = 0; y <= GRID_H; y++) {
    ctx.moveTo(0, y * TILE + 0.5);
    ctx.lineTo(GRID_W * TILE, y * TILE + 0.5);
  }
  ctx.stroke();
}

function drawOverlays(ctx, view, time) {
  // Blue move tiles first, translucent enough that terrain and coral
  // still read through them — the overlay never hides the board.
  for (const tile of view.moveTiles.values()) {
    const px = tile.x * TILE;
    const py = tile.y * TILE;
    ctx.fillStyle = "rgba(66, 150, 255, 0.30)";
    roundedRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(150, 205, 255, 0.95)";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = "rgba(235, 246, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Amber attack-range ring on top: where move and range overlap, the
  // amber inset frame stays visible inside the blue tile, so both the
  // move and the range read at a glance even in a shrunk screenshot.
  for (const tile of view.rangeTiles) {
    const px = tile.x * TILE;
    const py = tile.y * TILE;
    ctx.fillStyle = "rgba(255, 170, 60, 0.16)";
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = "rgba(255, 182, 78, 0.95)";
    ctx.lineWidth = 2.8;
    ctx.strokeRect(px + 5.5, py + 5.5, TILE - 11, TILE - 11);
  }
  // Violet ability tiles.
  for (const tile of view.abilityTiles) {
    const px = tile.x * TILE;
    const py = tile.y * TILE;
    ctx.fillStyle = "rgba(168, 120, 255, 0.34)";
    roundedRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(205, 180, 255, 0.95)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Hovered move path as dotted footsteps.
  if (view.pathTiles && view.pathTiles.length > 1) {
    ctx.fillStyle = "#ffffff";
    for (let i = 1; i < view.pathTiles.length; i++) {
      const [tx, ty] = view.pathTiles[i];
      ctx.beginPath();
      ctx.arc(tx * TILE + TILE / 2, ty * TILE + TILE / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(20, 80, 160, 0.9)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Keyboard cursor / mouse hover frame.
  const focus = view.cursor || view.hover;
  if (focus) {
    const pulse = 0.75 + Math.sin(time * 0.008) * 0.25;
    ctx.strokeStyle = "rgba(255, 255, 255," + pulse + ")";
    ctx.lineWidth = 3;
    ctx.strokeRect(focus.x * TILE + 2, focus.y * TILE + 2, TILE - 4, TILE - 4);
  }
}

// ---------- unit silhouettes, one per class ----------

function drawWardenBody(ctx, unit, cx, cy, bob) {
  const spec = unit.spec;
  // Cloak.
  ctx.fillStyle = spec.dark;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20 + bob);
  ctx.quadraticCurveTo(cx + 15, cy - 8 + bob, cx + 13, cy + 16);
  ctx.quadraticCurveTo(cx, cy + 21, cx - 13, cy + 16);
  ctx.quadraticCurveTo(cx - 15, cy - 8 + bob, cx, cy - 20 + bob);
  ctx.fill();
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 18 + bob);
  ctx.quadraticCurveTo(cx + 11, cy - 6 + bob, cx + 9, cy + 14);
  ctx.quadraticCurveTo(cx, cy + 17, cx - 9, cy + 14);
  ctx.quadraticCurveTo(cx - 11, cy - 6 + bob, cx, cy - 18 + bob);
  ctx.fill();
  // Hooded head with a pale face shadow.
  ctx.fillStyle = "#f2d7b8";
  ctx.beginPath();
  ctx.arc(cx, cy - 15 + bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spec.dark;
  ctx.beginPath();
  ctx.arc(cx, cy - 18 + bob, 8.6, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(cx, cy - 9 + bob, cx - 8.6, cy - 18 + bob);
  ctx.fill();
  // Belt sash.
  ctx.strokeStyle = "#fff3d6";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 4 + bob);
  ctx.lineTo(cx + 8, cy + 4 + bob);
  ctx.stroke();
}

function drawClassGear(ctx, unit, cx, cy, bob, time) {
  ctx.lineCap = "round";
  if (unit.classKey === "harpooner") {
    // Long harpoon angled over the shoulder, rope trailing.
    ctx.strokeStyle = "#6b4a26";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 14);
    ctx.lineTo(cx + 17, cy - 24 + bob);
    ctx.stroke();
    ctx.fillStyle = "#d9e6e2";
    ctx.beginPath();
    ctx.moveTo(cx + 17, cy - 24 + bob);
    ctx.lineTo(cx + 10, cy - 22 + bob);
    ctx.lineTo(cx + 15, cy - 15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(240, 230, 200, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + 13, cy - 19 + bob);
    ctx.quadraticCurveTo(cx + 20, cy - 2, cx + 9, cy + 8);
    ctx.stroke();
  } else if (unit.classKey === "lantern") {
    // Pole lantern, glowing.
    ctx.strokeStyle = "#6b4a26";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + 11, cy + 16);
    ctx.lineTo(cx + 14, cy - 22 + bob);
    ctx.stroke();
    const flicker = 0.75 + Math.sin(time * 0.01 + cx) * 0.2;
    const halo = ctx.createRadialGradient(cx + 14, cy - 26 + bob, 2, cx + 14, cy - 26 + bob, 30);
    halo.addColorStop(0, "rgba(255, 205, 100," + flicker + ")");
    halo.addColorStop(1, "rgba(255, 205, 100, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx + 14, cy - 26 + bob, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffcf7a";
    roundedRect(ctx, cx + 8, cy - 33 + bob, 12, 14, 3);
    ctx.fill();
    ctx.strokeStyle = "#7d5a24";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (unit.classKey === "mender") {
    // Wave staff with a shell orb.
    ctx.strokeStyle = "#4c7a5a";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 16);
    ctx.lineTo(cx - 15, cy - 20 + bob);
    ctx.stroke();
    ctx.strokeStyle = "#a9ecd0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - 15, cy - 24 + bob, 7, Math.PI * 0.2, Math.PI * 1.7);
    ctx.stroke();
    ctx.fillStyle = "#eafff2";
    ctx.beginPath();
    ctx.arc(cx - 15, cy - 24 + bob, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.classKey === "netcaster") {
    // Cast net held open beside her, weighted rim.
    ctx.strokeStyle = "rgba(230, 220, 255, 0.95)";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(cx + 16, cy - 4 + bob, 11, 15, 0.25, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + 16 + i * 6, cy - 18 + bob);
      ctx.lineTo(cx + 16 + i * 6, cy + 10 + bob);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy - 4 + bob + i * 7);
      ctx.lineTo(cx + 26, cy - 4 + bob + i * 7);
      ctx.stroke();
    }
    ctx.fillStyle = "#d9c8ff";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + 16 + Math.cos(a) * 11, cy - 4 + bob + Math.sin(a) * 15, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrab(ctx, unit, cx, cy, bob) {
  ctx.fillStyle = unit.spec.dark;
  for (const sideSign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = unit.spec.dark;
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + sideSign * 12, cy + 4 + i * 4);
      ctx.lineTo(cx + sideSign * 22, cy + 10 + i * 4);
      ctx.stroke();
    }
    // Big rust claw.
    ctx.fillStyle = "#c8553d";
    ctx.beginPath();
    ctx.ellipse(cx + sideSign * 19, cy - 10 + bob, 9, 12, sideSign * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8f3a28";
    ctx.beginPath();
    ctx.moveTo(cx + sideSign * 19, cy - 22 + bob);
    ctx.lineTo(cx + sideSign * 26, cy - 14 + bob);
    ctx.lineTo(cx + sideSign * 15, cy - 13 + bob);
    ctx.closePath();
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(cx, cy - 16, cx, cy + 14);
  grad.addColorStop(0, "#e8825f");
  grad.addColorStop(1, "#a8432a");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + bob, 18, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 35, 18, 0.7)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + 2 + bob, 11, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  // Stalk eyes.
  ctx.strokeStyle = "#5d2413";
  ctx.lineWidth = 2.4;
  for (const sideSign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sideSign * 6, cy - 12 + bob);
    ctx.lineTo(cx + sideSign * 8, cy - 20 + bob);
    ctx.stroke();
    ctx.fillStyle = "#1c0f08";
    ctx.beginPath();
    ctx.arc(cx + sideSign * 8, cy - 21 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkitter(ctx, unit, cx, cy, bob, time) {
  // A fog wisp with spindly legs and two pale eyes.
  const drift = Math.sin(time * 0.004 + cx * 0.1) * 2;
  for (const sideSign of [-1, 1]) {
    ctx.strokeStyle = "rgba(120, 150, 160, 0.9)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + sideSign * 8, cy + 2 + i * 3);
      ctx.quadraticCurveTo(
        cx + sideSign * 18, cy + 6 + i * 4,
        cx + sideSign * 21, cy + 15 + i * 2
      );
      ctx.stroke();
    }
  }
  const grad = ctx.createRadialGradient(cx + drift, cy - 8 + bob, 3, cx + drift, cy + bob, 22);
  grad.addColorStop(0, "rgba(240, 250, 252, 0.96)");
  grad.addColorStop(0.65, "rgba(185, 210, 218, 0.88)");
  grad.addColorStop(1, "rgba(150, 180, 192, 0.25)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx + drift, cy - 4 + bob, 16, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#20333c";
  for (const sideSign of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + drift + sideSign * 6, cy - 10 + bob, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(70, 100, 112, 0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + drift, cy - 1 + bob, 6, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

function drawEel(ctx, unit, cx, cy, bob, time) {
  // Serpent body coiled out of the shallows, spitter head raised.
  const sway = Math.sin(time * 0.003 + cy * 0.05) * 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = unit.spec.dark;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy + 15);
  ctx.quadraticCurveTo(cx + 14, cy + 16, cx + 8, cy + 2);
  ctx.quadraticCurveTo(cx + 2, cy - 10, cx + sway, cy - 18 + bob);
  ctx.stroke();
  ctx.strokeStyle = unit.spec.color;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy + 15);
  ctx.quadraticCurveTo(cx + 14, cy + 16, cx + 8, cy + 2);
  ctx.quadraticCurveTo(cx + 2, cy - 10, cx + sway, cy - 18 + bob);
  ctx.stroke();
  // Fin ridge.
  ctx.fillStyle = "rgba(160, 240, 250, 0.8)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + 8 - i * 3, cy + 2 - i * 7);
    ctx.lineTo(cx + 17 - i * 3, cy - 3 - i * 7);
    ctx.lineTo(cx + 10 - i * 3, cy - 6 - i * 7);
    ctx.closePath();
    ctx.fill();
  }
  // Head with open spitter mouth.
  ctx.fillStyle = "#8fe0ee";
  ctx.beginPath();
  ctx.ellipse(cx + sway, cy - 20 + bob, 8.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17424e";
  ctx.beginPath();
  ctx.ellipse(cx + sway - 4, cy - 17 + bob, 4.4, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0d2a33";
  ctx.beginPath();
  ctx.arc(cx + sway + 3, cy - 23 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawHusk(ctx, unit, cx, cy, bob) {
  // The bell itself, walking on stubby bronze legs, with heavy arms so it
  // never reads as just another bell-shaped piece of terrain.
  ctx.strokeStyle = "#6e5518";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  for (const sideSign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sideSign * 20, cy - 8 + bob);
    ctx.quadraticCurveTo(
      cx + sideSign * 31, cy + 2,
      cx + sideSign * 28, cy + 15
    );
    ctx.stroke();
    ctx.fillStyle = "#8a6a2c";
    ctx.beginPath();
    ctx.arc(cx + sideSign * 28, cy + 17, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#6e5518";
  for (const sideSign of [-1, 1]) {
    roundedRect(ctx, cx + sideSign * 13 - 5, cy + 8, 10, 14, 3);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(cx - 24, cy, cx + 24, cy);
  grad.addColorStop(0, "#8a6a2c");
  grad.addColorStop(0.45, "#e2c06a");
  grad.addColorStop(1, "#7d5f1e");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 26 + bob);
  ctx.quadraticCurveTo(cx - 23, cy - 12 + bob, cx - 24, cy + 8);
  ctx.lineTo(cx - 29, cy + 16);
  ctx.lineTo(cx + 29, cy + 16);
  ctx.lineTo(cx + 24, cy + 8);
  ctx.quadraticCurveTo(cx + 23, cy - 12 + bob, cx + 10, cy - 26 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(70, 50, 10, 0.85)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Cracked face in the bronze, glowing eyes.
  ctx.strokeStyle = "rgba(60, 42, 8, 0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 24 + bob);
  ctx.lineTo(cx + 2, cy - 12 + bob);
  ctx.lineTo(cx - 3, cy - 2 + bob);
  ctx.stroke();
  for (const sideSign of [-1, 1]) {
    ctx.fillStyle = "#ffdf8a";
    ctx.beginPath();
    ctx.arc(cx + sideSign * 9, cy - 8 + bob, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#402c05";
    ctx.beginPath();
    ctx.arc(cx + sideSign * 9, cy - 8 + bob, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(90, 66, 16, 0.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 25, cy + 8);
  ctx.lineTo(cx + 25, cy + 8);
  ctx.stroke();
}

function drawUnit(ctx, unit, view, time) {
  const cx = unit.px * TILE + TILE / 2 + (unit.shake > 0 ? Math.sin(time * 0.09) * 3 * unit.shake : 0);
  const cy = unit.py * TILE + TILE / 2 + 4;
  const bob = Math.sin(time * 0.0035 + unit.id * 1.7) * 1.6;
  const isActive = view.activeId === unit.id;
  const isTargetable = view.targetableIds.has(unit.id);

  // Ground shadow and side ring: teal for wardens, rust for enemies.
  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 19, 20, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.side === "warden" ? "#37d0b4" : "#ff6b5e";
  ctx.lineWidth = isActive ? 3.6 : 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 19, 21, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (isActive) {
    const pulse = 24 + Math.sin(time * 0.006) * 3;
    ctx.strokeStyle = "rgba(255, 205, 100, 0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 19, pulse, pulse * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Chevron above the active unit.
    const chevY = cy - 44 + Math.sin(time * 0.006) * 3;
    ctx.fillStyle = "#ffcf7a";
    ctx.beginPath();
    ctx.moveTo(cx - 9, chevY);
    ctx.lineTo(cx + 9, chevY);
    ctx.lineTo(cx, chevY + 11);
    ctx.closePath();
    ctx.fill();
  }

  if (unit.side === "warden") {
    drawWardenBody(ctx, unit, cx, cy, bob);
    drawClassGear(ctx, unit, cx, cy, bob, time);
  } else if (unit.classKey === "crab") {
    drawCrab(ctx, unit, cx, cy, bob);
  } else if (unit.classKey === "skitter") {
    drawSkitter(ctx, unit, cx, cy, bob, time);
  } else if (unit.classKey === "eel") {
    drawEel(ctx, unit, cx, cy, bob, time);
  } else if (unit.classKey === "husk") {
    drawHusk(ctx, unit, cx, cy, bob);
  }

  if (unit.flash > 0) {
    ctx.fillStyle = "rgba(255, 90, 70," + unit.flash * 0.45 + ")";
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Targetable corner brackets.
  if (isTargetable) {
    ctx.strokeStyle = "#ff5147";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    const bx = unit.x * TILE;
    const by = unit.y * TILE;
    const len = 15;
    const corners = [
      [bx + 3, by + 3, 1, 1], [bx + TILE - 3, by + 3, -1, 1],
      [bx + 3, by + TILE - 3, 1, -1], [bx + TILE - 3, by + TILE - 3, -1, -1],
    ];
    for (const [x0, y0, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x0 + sx * len, y0);
      ctx.lineTo(x0, y0);
      ctx.lineTo(x0, y0 + sy * len);
      ctx.stroke();
    }
  }

  // HP bar with numbers, readable when the screenshot shrinks.
  const barW = 46;
  const barX = cx - barW / 2;
  const barY = cy - 40;
  ctx.fillStyle = "rgba(5, 24, 32, 0.85)";
  roundedRect(ctx, barX - 1.5, barY - 1.5, barW + 3, 10, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#4ade80" : frac > 0.25 ? "#fbbf24" : "#f87171";
  if (frac > 0) {
    roundedRect(ctx, barX, barY, barW * frac, 7, 3);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10.5px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(unit.hp + "/" + unit.maxHp, cx, barY - 3.5);

  // Status badges: R rooted, B blinded, S soaked.
  const badges = [];
  if (unit.rooted > 0) badges.push(["R", "#b78cff"]);
  if (unit.blinded > 0) badges.push(["B", "#ffcf7a"]);
  if (unit.soaked > 0) badges.push(["S", "#5ec8d8"]);
  badges.forEach(([letter, color], i) => {
    const bx = cx + 20;
    const by = cy - 26 + i * 15;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10222b";
    ctx.font = "bold 10px Trebuchet MS, sans-serif";
    ctx.fillText(letter, bx, by + 3.5);
  });
}

function drawEffects(ctx, effects) {
  for (const effect of effects) {
    const t = Math.min(1, effect.t);
    const sx = effect.x * TILE + TILE / 2;
    const sy = effect.y * TILE + TILE / 2;
    const tx = effect.tx * TILE + TILE / 2;
    const ty = effect.ty * TILE + TILE / 2;
    if (effect.kind === "projectile") {
      const px = sx + (tx - sx) * t;
      const py = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 26;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(px - (tx - sx) * 0.08, py - (ty - sy) * 0.08 + 4);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect.kind === "slash") {
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.globalAlpha = 1 - t * 0.7;
      ctx.beginPath();
      ctx.arc(tx, ty, 24, -2.2 + t * 2.4, -0.9 + t * 2.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (effect.kind === "ring" || effect.kind === "toll") {
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = effect.kind === "toll" ? 5 : 3.4;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.ellipse(tx, ty + 12, 12 + t * (effect.radius || 44), (12 + t * (effect.radius || 44)) * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (effect.kind === "net") {
      ctx.strokeStyle = "rgba(220, 200, 255," + (1 - t * 0.5) + ")";
      ctx.lineWidth = 2;
      const r = 10 + t * 18;
      ctx.beginPath();
      ctx.ellipse(tx, ty, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(tx + i * r * 0.55, ty - r * 0.75);
        ctx.lineTo(tx + i * r * 0.55, ty + r * 0.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - r * 0.9, ty + i * r * 0.45);
        ctx.lineTo(tx + r * 0.9, ty + i * r * 0.45);
        ctx.stroke();
      }
    } else if (effect.kind === "heal") {
      ctx.fillStyle = "rgba(140, 255, 190," + (1 - t) + ")";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t * 2;
        ctx.beginPath();
        ctx.arc(tx + Math.cos(a) * 18, ty + 8 - t * 34 + Math.sin(a) * 5, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = "bold 20px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("+", tx, ty - 6 - t * 26);
    } else if (effect.kind === "flare") {
      const grad = ctx.createRadialGradient(tx, ty, 2, tx, ty, 20 + t * 46);
      grad.addColorStop(0, "rgba(255, 240, 190," + (0.95 - t * 0.9) + ")");
      grad.addColorStop(1, "rgba(255, 190, 80, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(tx, ty, 20 + t * 46, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFloaters(ctx, floaters) {
  ctx.textAlign = "center";
  for (const floater of floaters) {
    const t = Math.min(1, floater.t);
    ctx.globalAlpha = 1 - t * t;
    ctx.font = "bold 19px Trebuchet MS, sans-serif";
    const fx = floater.x * TILE + TILE / 2;
    const fy = floater.y * TILE + 6 - t * 40;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = "rgba(5, 24, 32, 0.9)";
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, fx, fy);
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, state, view, time) {
  ctx.clearRect(0, 0, GRID_W * TILE, GRID_H * TILE);
  drawTerrain(ctx, state.mission, time);
  drawOverlays(ctx, view, time);
  const sorted = state.units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit, view, time);
  drawEffects(ctx, state.effects);
  drawFloaters(ctx, state.floaters);
  // Soft vignette to seat the board in its frame.
  const vignette = ctx.createRadialGradient(
    GRID_W * TILE / 2, GRID_H * TILE / 2, GRID_H * TILE * 0.42,
    GRID_W * TILE / 2, GRID_H * TILE / 2, GRID_W * TILE * 0.62
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(2, 18, 26, 0.34)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, GRID_W * TILE, GRID_H * TILE);
}

export { tileKey };
