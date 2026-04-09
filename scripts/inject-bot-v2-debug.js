async page => {
  const gf = page.frames().find(f => f.url().includes("construct-arcade.com"));
  if (!gf) return "Game frame not found";
  await gf.evaluate(() => {
    if (window._rafId) cancelAnimationFrame(window._rafId);
    const c = document.querySelector("canvas");
    const gl = c.getContext("webgl") || c.getContext("webgl2");
    if (window._origDA) gl.drawArrays = window._origDA;
    if (window._origDE) gl.drawElements = window._origDE;
    const w = c.width, h = c.height;

    window._bot = {
      jumps: 0, lastJump: 0, running: true,
      startTime: Date.now(), gameStartTime: Date.now(),
      gamesPlayed: 0, games: [],
      gapJumps: 0, wallJumps: 0, comboJumps: 0,
      lastGameJumps: 0, bestDuration: 0
    };
    // Debug: capture last 5 scan snapshots
    window._botDebug = [];
    let debugCounter = 0;

    function rp(x, y) {
      const p = new Uint8Array(4);
      gl.readPixels(x, h - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return p;
    }
    function isT(p) { return p[1] > 200 && p[2] > 150 && p[0] < 130 && p[3] > 200; }

    function findPlatformTop() {
      const px = Math.floor(w * 0.12);
      for (let y = Math.floor(h * 0.35); y < Math.floor(h * 0.85); y += 2) {
        if (isT(rp(px, y))) return y;
      }
      return -1; // explicit failure
    }

    function jump(reason) {
      const now = Date.now();
      const elapsed = (now - window._bot.gameStartTime) / 1000;
      const cooldown = Math.max(180, Math.min(400, 380 - elapsed * 2.2));
      if (now - window._bot.lastJump < cooldown) return;
      const r = c.getBoundingClientRect();
      const t = new Touch({
        identifier: now, target: c,
        clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
        pageX: r.left + r.width / 2, pageY: r.top + r.height / 2
      });
      c.dispatchEvent(new TouchEvent("touchstart", {
        touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true
      }));
      setTimeout(() => c.dispatchEvent(new TouchEvent("touchend", {
        touches: [], targetTouches: [], changedTouches: [t], bubbles: true
      })), 20);
      window._bot.jumps++;
      window._bot.lastJump = now;
      if (reason === "gap") window._bot.gapJumps++;
      else if (reason === "wall") window._bot.wallJumps++;
      else if (reason === "combo") window._bot.comboJumps++;
    }

    const oDA = gl.drawArrays.bind(gl), oDE = gl.drawElements.bind(gl);
    let busy = false;
    let lastHash = 0, frozenFrames = 0;

    function processFrame() {
      if (busy || !window._bot.running) return;
      busy = true;
      try {
        debugCounter++;
        // Sample every 30th frame for debug
        const doDebug = (debugCounter % 30 === 0);

        // Find platform
        const pt = findPlatformTop();

        // Quick scan: check a few key points
        const scanY = pt > 0 ? pt + 4 : Math.floor(h * 0.62);
        const checks = [];
        for (let xp = 0.20; xp <= 0.70; xp += 0.05) {
          const x = Math.floor(w * xp);
          const p = rp(x, scanY);
          const t = isT(p);
          checks.push({ xPct: (xp*100).toFixed(0), ground: t, rgba: [p[0],p[1],p[2],p[3]] });
        }

        // Find gap and wall using simple v1-style logic as fallback
        let hasGap = false, hasWall = false;
        const xChecks = [0.24, 0.30, 0.36];
        const yGround = pt > 0 ? [pt+4, pt+20, pt+40] : [h*0.58, h*0.65, h*0.72].map(Math.floor);
        let noGround = 0;
        for (const xp of xChecks) {
          const x = Math.floor(w * xp);
          const allEmpty = yGround.every(y => !isT(rp(x, y)));
          if (allEmpty) noGround++;
        }
        hasGap = noGround >= 2;

        // Wall check at old position
        const wallY = pt > 0 ? pt - Math.floor(h * 0.12) : Math.floor(h * 0.46);
        hasWall = isT(rp(Math.floor(w * 0.24), wallY));

        if (doDebug) {
          window._botDebug.push({
            frame: debugCounter,
            platformTop: pt,
            platformPct: pt > 0 ? (pt/h*100).toFixed(1) : "NONE",
            scanY: scanY,
            checks: checks.slice(0, 5),
            noGround, hasGap, hasWall,
            wallCheckY: wallY
          });
          if (window._botDebug.length > 10) window._botDebug.shift();
        }

        // Actually jump using v1-style logic (proven working)
        if (hasGap || hasWall) {
          jump(hasGap ? "gap" : "wall");
        }

        // Game over detection
        let fh = 0;
        for (let i = 0; i < 16; i++) {
          const x = Math.floor(w * (0.25 + i * 0.035));
          const p = rp(x, Math.floor(h * 0.50));
          fh += p[0] + p[1] * 256 + p[2] * 65536;
        }
        if (fh === lastHash) frozenFrames++;
        else frozenFrames = 0;
        lastHash = fh;
        if (frozenFrames > 35) {
          const dur = (Date.now() - window._bot.gameStartTime) / 1000;
          window._bot.games.push({ duration: Math.round(dur), jumps: window._bot.jumps - window._bot.lastGameJumps });
          if (dur > window._bot.bestDuration) window._bot.bestDuration = Math.round(dur);
          window._bot.lastGameJumps = window._bot.jumps;
          window._bot.gamesPlayed++;
          frozenFrames = 0; lastHash = 0;
          setTimeout(() => {
            jump("restart");
            setTimeout(() => {
              jump("restart");
              window._bot.gameStartTime = Date.now();
              frozenFrames = 0; lastHash = 0;
            }, 600);
          }, 1200);
        }
      } catch (e) {
        window._botDebug.push({ error: e.message, frame: debugCounter });
      }
      busy = false;
    }

    function raf() {
      if (!window._bot.running) return;
      busy = false;
      window._rafId = requestAnimationFrame(raf);
    }
    window._rafId = requestAnimationFrame(raf);
    gl.drawArrays = function() { oDA.apply(gl, arguments); processFrame(); };
    gl.drawElements = function() { oDE.apply(gl, arguments); processFrame(); };
    window._origDA = oDA;
    window._origDE = oDE;
  });
  return "Debug bot started!";
}
