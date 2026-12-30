(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("start-btn");
  const muteBtn = document.getElementById("mute-btn");
  const resetBtn = document.getElementById("reset-btn");
  const overlay = document.getElementById("overlay");
  const overlayStartBtn = document.getElementById("overlay-start-btn");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const levelLabelEl = document.getElementById("level-label");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");

  const evacuatedEl = document.getElementById("evacuated-count");
  const progressFillEl = document.getElementById("progress-fill");
  const riskEl = document.getElementById("risk-count");
  const lostEl = document.getElementById("lost-count");
  const timerEl = document.getElementById("timer");

  const W = canvas.width;
  const H = canvas.height;
  const TOTAL_PEOPLE = 24;
  const WIN_TARGET = 18;
  const MAX_LOST = 6;

  // Level 1 keeps original layout; Level 2 adds a competing dual-hazard pattern & changed walls
  const LEVELS = {
    1: {
      name: "Level 1 · Tutorial",
      laterHazardsActive: false,
      winTarget: 18,
      maxLost: 6,
      exitCapacity: 10,
      walls: [
        { x: 0, y: 0, w: W, h: 16 },
        { x: 0, y: H - 16, w: W, h: 16 },
        { x: 0, y: 0, w: 16, h: H },
        { x: W - 16, y: 0, w: 16, h: H },
        { x: 220, y: 16, w: 16, h: 190 },
        { x: 220, y: 270, w: 16, h: 170 },
        { x: 220, y: 206, w: 180, h: 16 },
        { x: 470, y: 206, w: 190, h: 16 },
        { x: 460, y: 16, w: 16, h: 120 },
        { x: 460, y: 290, w: 16, h: 180 },
        { x: 660, y: 100, w: 16, h: 200 },
        { x: 660, y: 370, w: 16, h: 154 },
        { x: 460, y: 360, w: 130, h: 16 },
      ],
      hazards: [
        { x: 340, y: 120, radius: 22, maxRadius: 75, growth: 2.5 },
      ],
      labels: [
        { text: "LOBBY", x: 118, y: 120 },
        { text: "OFFICE A", x: 340, y: 120 },
        { text: "CORRIDOR", x: 560, y: 260 },
        { text: "EXIT HALL", x: 810, y: 270 },
      ],
    },
    2: {
      name: "Level 2 · Competing Hazards",
      laterHazardsActive: true,
      winTarget: 16,
      maxLost: 7,
      exitCapacity: 10,
      surgeLimits: {
        warningDuration: 2.5,
        activeDuration: 3.2,
        recoveryDuration: 5.0,
        beaconDrainMultiplier: 1.25,
      },
      walls: [
        { x: 0, y: 0, w: W, h: 16 },
        { x: 0, y: H - 16, w: W, h: 16 },
        { x: 0, y: 0, w: 16, h: H },
        { x: W - 16, y: 0, w: 16, h: H },
        // Central divider with north/south choke points
        { x: 320, y: 120, w: 16, h: 300 },
        { x: 580, y: 16, w: 16, h: 200 },
        { x: 580, y: 320, w: 16, h: 204 },
        // Horizontal baffles creating competing routes
        { x: 160, y: 250, w: 160, h: 16 },
        { x: 410, y: 260, w: 110, h: 16 },
        { x: 690, y: 180, w: 130, h: 16 },
        { x: 690, y: 350, w: 130, h: 16 },
      ],
      hazards: [
        { x: 250, y: 140, radius: 20, maxRadius: 95, growth: 3.4 },
        { x: 500, y: 420, radius: 20, maxRadius: 95, growth: 3.2 },
        { x: 760, y: 265, radius: 18, maxRadius: 85, growth: 2.8 },
      ],
      labels: [
        { text: "WEST WING", x: 150, y: 110 },
        { text: "CENTRAL ATRIUM", x: 455, y: 120 },
        { text: "FIRE ZONE", x: 455, y: 450 },
        { text: "EAST EXIT", x: 820, y: 270 },
      ],
    },
  };

  // Separate Level 2 competing hazard constraint (does not affect Level 1)
  const LEVEL_2_RULE = {
    enabled: false,
    phase: "recovery", // warning | active | recovery
    phaseTimer: 0,
    warningDuration: 2.2,
    activeDuration: 3.5,
    recoveryDuration: 4.5,
    target: null, // { x, y }
    activeHazard: null,
    surgeBonus: 14,
    beaconDrainMultiplier: 1.35,
  };

  let currentLevel = 1;
  let walls = LEVELS[1].walls;

  // Safe exits (interactive objects with position, shape, state, capacity, and resetValue)
  const exits = [
    { x: 24, y: 265, w: 26, h: 70, shape: "rect", label: "EXIT", state: "idle", capacity: 10, resetValue: { state: "idle", count: 0 }, count: 0 },
    { x: W - 50, y: 60, w: 26, h: 70, shape: "rect", label: "EXIT", state: "idle", capacity: 10, resetValue: { state: "idle", count: 0 }, count: 0 },
    { x: W - 50, y: H - 140, w: 26, h: 70, shape: "rect", label: "EXIT", state: "idle", capacity: 10, resetValue: { state: "idle", count: 0 }, count: 0 },
  ];

  // Deterministic opening arrangement for evacuees
  const OPENING_PEOPLE = [
    { x: 90, y: 80 }, { x: 140, y: 95 }, { x: 110, y: 150 }, { x: 165, y: 170 },
    { x: 95, y: 230 }, { x: 150, y: 310 }, { x: 105, y: 390 }, { x: 160, y: 450 },
    { x: 280, y: 70 }, { x: 390, y: 75 }, { x: 285, y: 160 }, { x: 410, y: 165 },
    { x: 285, y: 290 }, { x: 350, y: 340 }, { x: 410, y: 420 }, { x: 310, y: 470 },
    { x: 520, y: 70 }, { x: 600, y: 110 }, { x: 530, y: 310 }, { x: 605, y: 430 },
    { x: 730, y: 140 }, { x: 820, y: 210 }, { x: 740, y: 330 }, { x: 830, y: 420 },
  ];

  let state = "idle"; // idle | running | ended
  let people = [];
  let hazards = [];
  let beacons = [];
  let evacuated = 0;
  let lost = 0;
  let elapsed = 0;
  let lastTime = 0;
  let hazardTimer = 0;
  let showFirstHint = true;
  let laterHazardsActive = false;
  let statusMessage = "";
  let statusTimer = 0;
  let invalidFlash = null;
  let fxEffects = [];
  let resultShown = false;
  let beaconsPlaced = 0;
  let muted = false;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playCue(type) {
    if (muted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "action") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "warning") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(170, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (type === "complete") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      osc.frequency.setValueAtTime(659, now + 0.16);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      muted = !muted;
      muteBtn.textContent = muted ? "Sound: Off" : "Sound: On";
      muteBtn.setAttribute("aria-pressed", String(muted));
    });
  }
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const heldKeys = new Set();
  const cursor = { x: 560, y: 250, visible: false };

  function circleRectCollide(cx, cy, cr, r) {
    const closestX = Math.max(r.x, Math.min(cx, r.x + r.w));
    const closestY = Math.max(r.y, Math.min(cy, r.y + r.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function isPointInWall(x, y, pad = 10) {
    return walls.some(
      (w) =>
        x >= w.x - pad &&
        x <= w.x + w.w + pad &&
        y >= w.y - pad &&
        y <= w.y + w.h + pad
    );
  }

  function initGame() {
    const cfg = LEVELS[currentLevel];
    walls = cfg.walls;
    if (levelLabelEl) levelLabelEl.textContent = cfg.name;

    people = [];
    hazards = [];
    beacons = [];
    evacuated = 0;
    lost = 0;
    elapsed = 0;
    hazardTimer = 0;
    showFirstHint = currentLevel === 1;
    laterHazardsActive = cfg.laterHazardsActive;
    LEVEL_2_RULE.enabled = currentLevel === 2;
    LEVEL_2_RULE.phase = "recovery";
    LEVEL_2_RULE.phaseTimer = 0;
    LEVEL_2_RULE.target = null;
    LEVEL_2_RULE.activeHazard = null;
    if (cfg.surgeLimits) {
      LEVEL_2_RULE.warningDuration = cfg.surgeLimits.warningDuration;
      LEVEL_2_RULE.activeDuration = cfg.surgeLimits.activeDuration;
      LEVEL_2_RULE.recoveryDuration = cfg.surgeLimits.recoveryDuration;
      LEVEL_2_RULE.beaconDrainMultiplier = cfg.surgeLimits.beaconDrainMultiplier;
    }
    statusMessage = "";
    statusTimer = 0;
    invalidFlash = null;
    fxEffects = [];
    resultShown = false;
    beaconsPlaced = 0;

    // Reset exits to opening state using level config capacity
    const cap = cfg.exitCapacity || 10;
    for (const ex of exits) {
      ex.capacity = cap;
      ex.state = ex.resetValue.state;
      ex.count = ex.resetValue.count;
    }

    // Spawn evacuees in deterministic opening arrangement (guaranteed clear of walls)
    for (let i = 0; i < OPENING_PEOPLE.length; i++) {
      const pos = OPENING_PEOPLE[i];
      let sx = pos.x;
      let sy = pos.y;
      let tries = 0;
      while (isPointInWall(sx, sy, 12) && tries < 8) {
        sy = sy < H / 2 ? sy + 30 : sy - 30;
        tries++;
      }
      people.push({
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        radius: 7,
        shape: "circle",
        speed: 68,
        state: "idle",
        resetValue: { x: sx, y: sy, state: "idle" },
      });
    }

    // Clone level hazards so reset reproduces exact opening radii
    for (const h of cfg.hazards) {
      hazards.push({ ...h });
    }

    updateHUD(true);
  }

  function updateHUD(force = false) {
    if (state === "ended" && !force) return;
    const atRisk = people.length;
    const pct = Math.min(100, Math.round((evacuated / TOTAL_PEOPLE) * 100));
    evacuatedEl.textContent = `${evacuated} / ${TOTAL_PEOPLE} (${pct}%)`;
    if (progressFillEl) progressFillEl.style.width = `${pct}%`;
    riskEl.textContent = `${atRisk}`;
    lostEl.textContent = `${lost}`;

    const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsed % 60)).padStart(2, "0");
    timerEl.textContent = `${mins}:${secs}`;
  }

  function startGame() {
    ensureAudio();
    if (state === "ended") {
      if (currentLevel === 2 && overlayStartBtn.textContent === "Play Again") {
        currentLevel = 1;
      }
      initGame();
    }
    state = "running";
    overlay.classList.add("hidden");
    startBtn.textContent = "Running...";
    startBtn.disabled = true;
  }

  function resetGame() {
    state = "idle";
    heldKeys.clear();
    cursor.visible = false;
    initGame();
    const cfg = LEVELS[currentLevel];
    if (nextLevelBtn) nextLevelBtn.style.display = "none";
    overlayTitle.textContent =
      currentLevel === 1 ? "Emergency Evacuation" : "Level 2 · Competing Hazards";
    overlayDesc.innerHTML =
      currentLevel === 1
        ? `Save at least <strong>${cfg.winTarget} of ${TOTAL_PEOPLE}</strong> evacuees. Failing condition: <strong>${cfg.maxLost} lost</strong> to fire. Click or press <strong>Space</strong> to place Guidance Beacons.`
        : `Competing fires spread across the atrium and exit hall. Save <strong>${cfg.winTarget} of ${TOTAL_PEOPLE}</strong> evacuees before <strong>${cfg.maxLost} are lost</strong>.`;
    overlayStartBtn.textContent =
      currentLevel === 1 ? "Start Evacuation" : "Start Level 2";
    overlay.classList.remove("hidden");
    startBtn.textContent = "Start";
    startBtn.disabled = false;
  }

  function endGame(won, reason) {
    if (resultShown) return; // ensure only one result appears per run
    resultShown = true;
    playCue(won ? "complete" : "warning");
    updateHUD(true); // freeze final readout on completion
    state = "ended";
    heldKeys.clear();
    startBtn.textContent = "Start";
    startBtn.disabled = false;
    overlayTitle.textContent =
      won && currentLevel === 2
        ? "All Levels Complete!"
        : won
        ? "Evacuation Complete!"
        : "Evacuation Failed";
    overlayDesc.textContent = `${reason} — Evacuated: ${evacuated} / ${TOTAL_PEOPLE} | Lost: ${lost} | Elapsed: ${timerEl.textContent}`;
    overlayStartBtn.textContent =
      won && currentLevel === 2 ? "Play Again" : "Retry (R)";
    if (nextLevelBtn) {
      nextLevelBtn.style.display = won && currentLevel < 2 ? "inline-block" : "none";
    }
    overlay.classList.remove("hidden");
  }

  if (nextLevelBtn) {
    nextLevelBtn.addEventListener("click", () => {
      currentLevel = 2;
      resetGame();
      startGame();
    });
  }

  function mapPointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    return {
      x: Math.max(0, Math.min(W, x)),
      y: Math.max(0, Math.min(H, y)),
    };
  }

  function isPointInHazard(x, y) {
    return hazards.some((h) => Math.hypot(x - h.x, y - h.y) < h.radius);
  }

  // Shared actions mapped from both pointer and keyboard
  function placeBeaconAt(x, y) {
    if (state !== "running") return false;
    if (isPointInWall(x, y, 6) || isPointInHazard(x, y)) {
      invalidFlash = { x, y, life: 0.45 };
      statusMessage = "Cannot place beacon on wall or fire!";
      statusTimer = 1.6;
      playCue("warning");
      return false;
    }
    if (beacons.some((b) => Math.hypot(b.x - x, b.y - y) < 12)) {
      return false;
    }
    for (const b of beacons) {
      if (b.state === "selected") b.state = "idle";
    }
    beacons.push({
      x,
      y,
      radius: 18,
      shape: "circle",
      life: 12,
      state: "selected",
      resetValue: { state: "idle", life: 12 },
    });
    showFirstHint = false;
    beaconsPlaced++;
    playCue("action");
    if (!reducedMotion) {
      fxEffects.push({ x, y, r: 10, maxR: 44, life: 0.4, maxLife: 0.4, color: "250, 204, 21" });
    }
    if (beacons.length > 5) {
      beacons.shift();
    }
    return true;
  }

  function toggleExitSelection(index) {
    if (state !== "running") return;
    const ex = exits[index];
    if (!ex || ex.state === "completed") return;
    ex.state = ex.state === "selected" ? "idle" : "selected";
  }

  canvas.addEventListener("click", (e) => {
    if (state !== "running") return;
    const { x, y } = mapPointerToCanvas(e.clientX, e.clientY);

    for (let i = 0; i < exits.length; i++) {
      const ex = exits[i];
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        toggleExitSelection(i);
        return;
      }
    }

    placeBeaconAt(x, y);
  });

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }
    if (key === "r" && !heldKeys.has(key)) {
      resetGame();
      return;
    }
    if (state !== "running") return;

    if (!heldKeys.has(key)) {
      if (key === " " || key === "enter") {
        cursor.visible = true;
        placeBeaconAt(cursor.x, cursor.y);
      } else if (key === "1" || key === "2" || key === "3") {
        toggleExitSelection(Number(key) - 1);
      }
    }
    heldKeys.add(key);
  });

  window.addEventListener("keyup", (e) => {
    heldKeys.delete(e.key.toLowerCase());
  });

  window.addEventListener("blur", () => {
    heldKeys.clear();
  });

  startBtn.addEventListener("click", startGame);
  overlayStartBtn.addEventListener("click", startGame);
  resetBtn.addEventListener("click", resetGame);

  function update(dt) {
    if (state !== "running") return;

    elapsed += dt;
    hazardTimer += dt;
    if (statusTimer > 0) statusTimer = Math.max(0, statusTimer - dt);
    if (invalidFlash) {
      invalidFlash.life -= dt;
      if (invalidFlash.life <= 0) invalidFlash = null;
    }
    for (let i = fxEffects.length - 1; i >= 0; i--) {
      const fx = fxEffects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        fxEffects.splice(i, 1);
      } else {
        const t = 1 - fx.life / fx.maxLife;
        fx.r = 10 + (fx.maxR - 10) * t;
      }
    }

    // Move keyboard cursor from held keys
    const cursorSpeed = 260;
    let cdx = 0;
    let cdy = 0;
    if (heldKeys.has("arrowleft") || heldKeys.has("a")) cdx -= 1;
    if (heldKeys.has("arrowright") || heldKeys.has("d")) cdx += 1;
    if (heldKeys.has("arrowup") || heldKeys.has("w")) cdy -= 1;
    if (heldKeys.has("arrowdown") || heldKeys.has("s")) cdy += 1;
    if (cdx !== 0 || cdy !== 0) {
      cursor.visible = true;
      const len = Math.hypot(cdx, cdy) || 1;
      cursor.x = Math.max(24, Math.min(W - 24, cursor.x + (cdx / len) * cursorSpeed * dt));
      cursor.y = Math.max(24, Math.min(H - 24, cursor.y + (cdy / len) * cursorSpeed * dt));
    }

    // Update beacons (faster decay in Level 2 due to competing smoke/heat)
    const beaconDrain = LEVEL_2_RULE.enabled ? LEVEL_2_RULE.beaconDrainMultiplier : 1;
    for (let i = beacons.length - 1; i >= 0; i--) {
      beacons[i].life -= dt * beaconDrain;
      if (beacons[i].life <= 0) {
        beacons.splice(i, 1);
      }
    }

    // Grow & spread hazards
    for (const h of hazards) {
      if (h.radius < h.maxRadius) {
        h.radius += h.growth * dt;
      }
    }

    // Level 2 competing hazard cycle: warning -> active -> recovery
    if (LEVEL_2_RULE.enabled) {
      LEVEL_2_RULE.phaseTimer += dt;
      if (LEVEL_2_RULE.phase === "recovery") {
        if (LEVEL_2_RULE.phaseTimer >= LEVEL_2_RULE.recoveryDuration) {
          LEVEL_2_RULE.phase = "warning";
          LEVEL_2_RULE.phaseTimer = 0;
          const busiestExit = exits
            .filter((ex) => ex.count < ex.capacity)
            .sort((a, b) => b.count - a.count)[0];
          if (busiestExit) {
            const tx = Math.max(80, Math.min(W - 80, busiestExit.x + (busiestExit.x < W / 2 ? 95 : -95)));
            const ty = Math.max(60, Math.min(H - 60, busiestExit.y + busiestExit.h / 2));
            LEVEL_2_RULE.target = { x: tx, y: ty };
            statusMessage = "Warning: Competing hazard forming near exit!";
            statusTimer = LEVEL_2_RULE.warningDuration;
          }
        }
      } else if (LEVEL_2_RULE.phase === "warning") {
        if (LEVEL_2_RULE.phaseTimer >= LEVEL_2_RULE.warningDuration) {
          LEVEL_2_RULE.phase = "active";
          LEVEL_2_RULE.phaseTimer = 0;
          if (LEVEL_2_RULE.target && !isPointInWall(LEVEL_2_RULE.target.x, LEVEL_2_RULE.target.y, 8)) {
            const h = {
              x: LEVEL_2_RULE.target.x,
              y: LEVEL_2_RULE.target.y,
              radius: 26 + LEVEL_2_RULE.surgeBonus * 0.5,
              maxRadius: 86,
              growth: 6.0,
              isSurge: true,
            };
            hazards.push(h);
            LEVEL_2_RULE.activeHazard = h;
            statusMessage = "Hazard surge ACTIVE — reroute evacuees!";
            statusTimer = 2.0;
          }
        }
      } else if (LEVEL_2_RULE.phase === "active") {
        if (LEVEL_2_RULE.phaseTimer >= LEVEL_2_RULE.activeDuration) {
          LEVEL_2_RULE.phase = "recovery";
          LEVEL_2_RULE.phaseTimer = 0;
          if (LEVEL_2_RULE.activeHazard) {
            const idx = hazards.indexOf(LEVEL_2_RULE.activeHazard);
            if (idx !== -1) hazards.splice(idx, 1);
            LEVEL_2_RULE.activeHazard = null;
          }
          LEVEL_2_RULE.target = null;
          statusMessage = "Recovery window — passage clear!";
          statusTimer = 2.0;
        }
      }
    }

    if (laterHazardsActive && hazardTimer > 6.5 && hazards.length < 7) {
      hazardTimer = 0;
      const parent = hazards[Math.floor(Math.random() * hazards.length)];
      const angle = Math.random() * Math.PI * 2;
      const dist = parent.radius + 25;
      const nx = Math.max(40, Math.min(W - 40, parent.x + Math.cos(angle) * dist));
      const ny = Math.max(40, Math.min(H - 40, parent.y + Math.sin(angle) * dist));
      if (!isPointInWall(nx, ny, 8)) {
        hazards.push({ x: nx, y: ny, radius: 14, maxRadius: 95, growth: 4.5 });
      }
    }

    // Update people
    for (let i = people.length - 1; i >= 0; i--) {
      const p = people[i];

      // Check exit reached (exact state & sprite bounds, prevent double credit)
      if (p.state === "completed") continue;
      const reachedExit = exits.find(
        (ex) =>
          ex.state !== "completed" &&
          ex.count < ex.capacity &&
          circleRectCollide(p.x, p.y, p.radius, ex)
      );
      if (reachedExit) {
        p.state = "completed";
        evacuated++;
        reachedExit.count++;
        if (!reducedMotion) {
          fxEffects.push({
            x: reachedExit.x + reachedExit.w / 2,
            y: reachedExit.y + reachedExit.h / 2,
            r: 12,
            maxR: 46,
            life: 0.45,
            maxLife: 0.45,
            color: "74, 222, 128",
          });
        }
        if (reachedExit.count >= reachedExit.capacity) {
          reachedExit.state = "completed";
          statusMessage = "Exit at capacity — rerouting evacuees!";
          statusTimer = 2.2;
        }
        people.splice(i, 1);
        continue;
      }

      // Check hazard collision
      const hitFire = hazards.some((h) => {
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        return dx * dx + dy * dy < (h.radius - 4) * (h.radius - 4);
      });
      if (hitFire) {
        lost++;
        people.splice(i, 1);
        continue;
      }

      // Steering: nearest beacon if any, otherwise nearest exit
      let target = null;
      let bestDist = Infinity;

      if (beacons.length > 0) {
        for (const b of beacons) {
          const d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < 240 && d < bestDist) {
            bestDist = d;
            target = b;
          }
        }
      }

      if (!target) {
        for (const ex of exits) {
          if (ex.count >= ex.capacity) continue;
          const cx = ex.x + ex.w / 2;
          const cy = ex.y + ex.h / 2;
          const blockedByHazard = hazards.some(
            (h) => Math.hypot(cx - h.x, cy - h.y) < h.radius + 35
          );
          if (blockedByHazard) {
            if (statusTimer <= 0) {
              statusMessage = "Hazard blocking exit — rerouting!";
              statusTimer = 2.0;
            }
            continue;
          }
          const d = Math.hypot(cx - p.x, cy - p.y);
          const score = ex.state === "selected" ? d * 0.65 : d;
          if (score < bestDist) {
            bestDist = score;
            target = { x: cx, y: cy };
          }
        }
      }

      let ax = 0;
      let ay = 0;
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        ax += (dx / len) * p.speed;
        ay += (dy / len) * p.speed;
      }

      // Repel from fire
      for (const h of hazards) {
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        const d = Math.hypot(dx, dy) || 1;
        const safeDist = h.radius + 45;
        if (d < safeDist) {
          const push = ((safeDist - d) / safeDist) * 140;
          ax += (dx / d) * push;
          ay += (dy / d) * push;
        }
      }

      // Smooth velocity
      p.vx = p.vx * 0.85 + ax * 0.15;
      p.vy = p.vy * 0.85 + ay * 0.15;

      // Move X (with vertical wall-slide so evacuees never stall against Level 2 walls)
      const nextX = p.x + p.vx * dt;
      if (!walls.some((w) => circleRectCollide(nextX, p.y, p.radius, w))) {
        p.x = nextX;
      } else {
        const slideDirY = target ? (target.y >= p.y ? 1 : -1) : (p.y < H / 2 ? 1 : -1);
        const slideY = p.y + slideDirY * p.speed * dt;
        if (!walls.some((w) => circleRectCollide(p.x, slideY, p.radius, w))) {
          p.y = slideY;
        }
        p.vx *= -0.2;
      }

      // Move Y (with horizontal wall-slide so evacuees navigate around baffles)
      const nextY = p.y + p.vy * dt;
      if (!walls.some((w) => circleRectCollide(p.x, nextY, p.radius, w))) {
        p.y = nextY;
      } else {
        const slideDirX = target ? (target.x >= p.x ? 1 : -1) : (p.x < W / 2 ? 1 : -1);
        const slideX = p.x + slideDirX * p.speed * dt;
        if (!walls.some((w) => circleRectCollide(slideX, p.y, p.radius, w))) {
          p.x = slideX;
        }
        p.vy *= -0.2;
      }
    }

    updateHUD();

    const cfg = LEVELS[currentLevel];
    const maxLost = cfg.maxLost || MAX_LOST;
    const winTarget = cfg.winTarget || WIN_TARGET;
    if (lost >= maxLost) {
      endGame(false, `Too many casualties (${lost} lost reached limit of ${maxLost})`);
    } else if (people.length === 0) {
      if (evacuated < winTarget) {
        endGame(false, `Only ${evacuated} evacuated (needed ${winTarget})`);
      } else if (currentLevel === 2 && beaconsPlaced < 1) {
        endGame(false, "Must actively direct evacuees with at least 1 beacon");
      } else {
        endGame(true, `All mandatory conditions met: ${evacuated} evacuated (target ${winTarget})`);
      }
    }
  }

  function draw() {
    // Low-contrast architectural floor background
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, W, H);

    // Subtle blueprint grid
    ctx.strokeStyle = "#162032";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Low-contrast room labels from current level config
    ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    for (const lbl of LEVELS[currentLevel].labels) {
      ctx.fillText(lbl.text, lbl.x, lbl.y);
    }

    // Exits (idle, selected, completed states)
    for (const ex of exits) {
      if (ex.state === "completed") {
        ctx.fillStyle = "rgba(16, 185, 129, 0.45)";
        ctx.strokeStyle = "#6ee7b7";
        ctx.lineWidth = 2.5;
      } else if (ex.state === "selected") {
        ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
      } else {
        ctx.fillStyle = "rgba(34, 197, 94, 0.25)";
        ctx.strokeStyle = "#22c55e";
        ctx.lineWidth = 2;
      }
      ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
      ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);

      ctx.fillStyle = ex.state === "selected" ? "#ffffff" : "#4ade80";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        ex.state === "completed" ? "FULL" : `${ex.count}/${ex.capacity}`,
        ex.x + ex.w / 2,
        ex.y + ex.h / 2 + 4
      );
    }

    // Hazards (fire)
    for (const h of hazards) {
      const grad = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, h.radius);
      grad.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      grad.addColorStop(0.45, "rgba(239, 68, 68, 0.85)");
      grad.addColorStop(1, "rgba(127, 29, 29, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Level 2 visible warning telegraph before surge activates
    if (LEVEL_2_RULE.enabled && LEVEL_2_RULE.phase === "warning" && LEVEL_2_RULE.target) {
      const { x, y } = LEVEL_2_RULE.target;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.015);
      ctx.save();
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.45 + pulse * 0.55})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(x, y, 36 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fdba74";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SURGE", x, y + 4);
      ctx.restore();
    }

    // Beacons (idle, selected, completed states)
    for (const b of beacons) {
      const alpha = Math.min(1, b.life / 3);
      const isSelected = b.state === "selected";
      ctx.strokeStyle = isSelected
        ? `rgba(255, 255, 255, ${alpha * 0.9})`
        : `rgba(250, 204, 21, ${alpha * 0.6})`;
      ctx.lineWidth = isSelected ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isSelected
        ? `rgba(56, 189, 248, ${alpha})`
        : `rgba(250, 204, 21, ${alpha})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Walls (high-contrast structural barriers)
    ctx.fillStyle = "#64748b";
    for (const w of walls) {
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    // Keyboard cursor
    if (state === "running" && cursor.visible) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, 12, 0, Math.PI * 2);
      ctx.moveTo(cursor.x - 16, cursor.y);
      ctx.lineTo(cursor.x + 16, cursor.y);
      ctx.moveTo(cursor.x, cursor.y - 16);
      ctx.lineTo(cursor.x, cursor.y + 16);
      ctx.stroke();
      ctx.restore();
    }

    // State-driven motion feedback ripples (beacon placement & exit success)
    for (const fx of fxEffects) {
      const a = Math.max(0, fx.life / fx.maxLife);
      ctx.strokeStyle = `rgba(${fx.color}, ${a * 0.85})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Distinct invalid placement cue (red ring + X mark)
    if (invalidFlash) {
      const a = Math.min(1, invalidFlash.life / 0.45);
      const r = reducedMotion ? 14 : 12 + (1 - a) * 10;
      ctx.strokeStyle = `rgba(239, 68, 68, ${a})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(invalidFlash.x, invalidFlash.y, r, 0, Math.PI * 2);
      ctx.moveTo(invalidFlash.x - 6, invalidFlash.y - 6);
      ctx.lineTo(invalidFlash.x + 6, invalidFlash.y + 6);
      ctx.moveTo(invalidFlash.x + 6, invalidFlash.y - 6);
      ctx.lineTo(invalidFlash.x - 6, invalidFlash.y + 6);
      ctx.stroke();
    }

    // Live status banner on canvas
    if (state === "running" && statusTimer > 0 && statusMessage) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fillRect(W / 2 - 170, 24, 340, 26);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1;
      ctx.strokeRect(W / 2 - 170, 24, 340, 26);
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(statusMessage, W / 2, 41);
      ctx.restore();
    }

    // First-interaction tutorial hint (removed after first beacon placed)
    if (state === "running" && showFirstHint) {
      const hx = 560;
      const hy = 250;
      ctx.save();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(hx, hy, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fillRect(hx - 125, hy - 54, 250, 24);
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Click here to place a Guidance Beacon", hx, hy - 38);
      ctx.restore();
    }

    // People
    for (const p of people) {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  initGame();
  requestAnimationFrame(loop);
})();
