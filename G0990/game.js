(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("start-btn");
  const resetBtn = document.getElementById("reset-btn");
  const overlay = document.getElementById("overlay");
  const overlayStartBtn = document.getElementById("overlay-start-btn");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");

  const evacuatedEl = document.getElementById("evacuated-count");
  const riskEl = document.getElementById("risk-count");
  const lostEl = document.getElementById("lost-count");
  const timerEl = document.getElementById("timer");

  const W = canvas.width;
  const H = canvas.height;
  const TOTAL_PEOPLE = 24;

  // Building walls (x, y, w, h)
  const walls = [
    // Outer boundary
    { x: 0, y: 0, w: W, h: 16 },
    { x: 0, y: H - 16, w: W, h: 16 },
    { x: 0, y: 0, w: 16, h: H },
    { x: W - 16, y: 0, w: 16, h: H },

    // Interior rooms with doorways
    { x: 220, y: 16, w: 16, h: 190 },
    { x: 220, y: 270, w: 16, h: 170 },

    { x: 220, y: 206, w: 180, h: 16 },
    { x: 470, y: 206, w: 190, h: 16 },

    { x: 460, y: 16, w: 16, h: 120 },
    { x: 460, y: 290, w: 16, h: 180 },

    { x: 660, y: 100, w: 16, h: 200 },
    { x: 660, y: 370, w: 16, h: 154 },

    { x: 460, y: 360, w: 130, h: 16 },
  ];

  // Safe exits
  const exits = [
    { x: 24, y: 265, w: 26, h: 70, label: "EXIT" },
    { x: W - 50, y: 60, w: 26, h: 70, label: "EXIT" },
    { x: W - 50, y: H - 140, w: 26, h: 70, label: "EXIT" },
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
    people = [];
    hazards = [];
    beacons = [];
    evacuated = 0;
    lost = 0;
    elapsed = 0;
    hazardTimer = 0;
    showFirstHint = true;
    laterHazardsActive = false;

    // Spawn evacuees in safe rooms
    let attempts = 0;
    while (people.length < TOTAL_PEOPLE && attempts < 1000) {
      attempts++;
      const x = 80 + Math.random() * (W - 180);
      const y = 50 + Math.random() * (H - 100);
      if (!isPointInWall(x, y, 14)) {
        people.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          radius: 7,
          speed: 58 + Math.random() * 18,
          panic: 0,
        });
      }
    }

    // Initial fire source (later hazards remain inactive during tutorial)
    hazards.push(
      { x: 340, y: 120, radius: 22, maxRadius: 75, growth: 2.5 }
    );

    updateHUD();
  }

  function updateHUD() {
    const atRisk = people.length;
    evacuatedEl.textContent = `${evacuated} / ${TOTAL_PEOPLE}`;
    riskEl.textContent = `${atRisk}`;
    lostEl.textContent = `${lost}`;

    const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsed % 60)).padStart(2, "0");
    timerEl.textContent = `${mins}:${secs}`;
  }

  function startGame() {
    if (state === "ended") {
      initGame();
    }
    state = "running";
    overlay.classList.add("hidden");
    startBtn.textContent = "Running...";
    startBtn.disabled = true;
  }

  function resetGame() {
    state = "idle";
    initGame();
    overlayTitle.textContent = "Emergency Evacuation";
    overlayDesc.innerHTML =
      "Fire is spreading through the building. Click anywhere on the floor to place <strong>Guidance Beacons</strong> that direct people toward the green <strong>EXITS</strong>.";
    overlayStartBtn.textContent = "Start Evacuation";
    overlay.classList.remove("hidden");
    startBtn.textContent = "Start Evacuation";
    startBtn.disabled = false;
  }

  function endGame() {
    state = "ended";
    startBtn.textContent = "Start Evacuation";
    startBtn.disabled = false;
    overlayTitle.textContent =
      evacuated >= TOTAL_PEOPLE * 0.75 ? "Evacuation Complete!" : "Evacuation Ended";
    overlayDesc.textContent = `Evacuated: ${evacuated} | Lost: ${lost} | Time: ${timerEl.textContent}`;
    overlayStartBtn.textContent = "Play Again";
    overlay.classList.remove("hidden");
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

  canvas.addEventListener("click", (e) => {
    if (state !== "running") return;
    const { x, y } = mapPointerToCanvas(e.clientX, e.clientY);

    if (!isPointInWall(x, y, 6)) {
      beacons.push({ x, y, life: 12 });
      showFirstHint = false;
      if (beacons.length > 5) {
        beacons.shift();
      }
    }
  });

  startBtn.addEventListener("click", startGame);
  overlayStartBtn.addEventListener("click", startGame);
  resetBtn.addEventListener("click", resetGame);

  function update(dt) {
    if (state !== "running") return;

    elapsed += dt;
    hazardTimer += dt;

    // Update beacons
    for (let i = beacons.length - 1; i >= 0; i--) {
      beacons[i].life -= dt;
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

      // Check exit reached
      const inExit = exits.some((ex) => circleRectCollide(p.x, p.y, p.radius, ex));
      if (inExit) {
        evacuated++;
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
          const cx = ex.x + ex.w / 2;
          const cy = ex.y + ex.h / 2;
          const d = Math.hypot(cx - p.x, cy - p.y);
          if (d < bestDist) {
            bestDist = d;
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

      // Move X
      const nextX = p.x + p.vx * dt;
      if (!walls.some((w) => circleRectCollide(nextX, p.y, p.radius, w))) {
        p.x = nextX;
      } else {
        p.vx *= -0.5;
      }

      // Move Y
      const nextY = p.y + p.vy * dt;
      if (!walls.some((w) => circleRectCollide(p.x, nextY, p.radius, w))) {
        p.y = nextY;
      } else {
        p.vy *= -0.5;
      }
    }

    updateHUD();

    if (people.length === 0) {
      endGame();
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

    // Low-contrast room labels
    ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LOBBY", 118, 120);
    ctx.fillText("OFFICE A", 340, 120);
    ctx.fillText("CORRIDOR", 560, 260);
    ctx.fillText("EXIT HALL", 810, 270);

    // Exits
    for (const ex of exits) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.25)";
      ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 2;
      ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);

      ctx.fillStyle = "#4ade80";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ex.label, ex.x + ex.w / 2, ex.y + ex.h / 2 + 4);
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

    // Beacons
    for (const b of beacons) {
      const alpha = Math.min(1, b.life / 3);
      ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(250, 204, 21, ${alpha})`;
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
