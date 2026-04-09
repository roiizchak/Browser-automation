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
      startTime: Date.now(),
      gapJumps: 0, wallJumps: 0, comboJumps: 0
    };

    function rp(x, y) {
      const p = new Uint8Array(4);
      gl.readPixels(x, h - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return p;
    }
    function isT(p) { return p[1] > 200 && p[2] > 150 && p[0] < 130 && p[3] > 200; }

    function jump(reason) {
      const now = Date.now();
      // Adaptive cooldown: 350ms → 200ms over ~90 seconds
      const elapsed = (now - window._bot.startTime) / 1000;
      const cooldown = Math.max(200, Math.min(350, 350 - elapsed * 1.7));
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

    // v1 proven scan positions (platform top ~70% height)
    const yLevels = [h * 0.58, h * 0.65, h * 0.72].map(Math.floor);
    // Near lookahead (v1 proven)
    const xNear = [w * 0.24, w * 0.30, w * 0.36].map(Math.floor);
    // Far lookahead (early warning for walls/combos)
    const xFar = [w * 0.42, w * 0.50, w * 0.58].map(Math.floor);
    // Wall check heights
    const wallY1 = Math.floor(h * 0.46);
    const wallY2 = Math.floor(h * 0.38);

    function detect() {
      // Gap detection — near
      let nearGap = 0;
      for (const x of xNear) {
        if (yLevels.every(y => !isT(rp(x, y)))) nearGap++;
      }
      // Wall detection — near
      const wallNear = isT(rp(xNear[0], wallY1)) || isT(rp(xNear[0], wallY2));
      // Wall detection — far
      const wallFar = isT(rp(xFar[0], wallY1)) || isT(rp(xFar[0], wallY2));

      // Combo: gap near + wall far
      if (nearGap >= 2 && wallFar) return "combo";
      // Gap
      if (nearGap >= 2) return "gap";
      // Wall
      if (wallNear) return "wall";
      return null;
    }

    const oDA = gl.drawArrays.bind(gl), oDE = gl.drawElements.bind(gl);
    let busy = false;

    function processFrame() {
      if (busy || !window._bot.running) return;
      busy = true;
      try {
        const reason = detect();
        if (reason) jump(reason);
      } catch (e) {}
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
  return "Bot v2 started!";
}
