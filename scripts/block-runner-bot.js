/**
 * Block Runner Bot v2 — WebGL pixel-reading auto-player
 *
 * Game: https://www.construct.net/en/free-online-games/block-runner-3387/play
 * Game auto-restarts on death — no restart logic needed.
 *
 * v2 improvements over v1 (best score ~2585):
 *   - Adaptive cooldown (350ms → 200ms as game speeds up)
 *   - Far lookahead for early wall/combo detection
 *   - Additional wall check height (38% + 46%)
 *   - Combo detection (gap followed by wall)
 *   - Jump reason tracking (gap/wall/combo stats)
 *
 * How it works:
 *   1. Hooks into WebGL drawArrays/drawElements to read pixels each render frame
 *   2. Scans 3 near positions (24%, 30%, 36%) + 3 far positions (42%, 50%, 58%)
 *   3. Detects gaps (no teal at ground levels) and walls (teal above platform)
 *   4. Dispatches touch events to jump when obstacles are detected
 *
 * Usage:
 *   playwright-cli open "https://www.construct.net/en/free-online-games/block-runner-3387/play"
 *   playwright-cli click <fullscreen-ref>
 *   playwright-cli run-code "$(cat scripts/inject-bot-v2.js)"
 *
 * Or use: ./scripts/block-runner.sh start|stop|stats|screenshot
 */

// The actual injectable code lives in scripts/inject-bot-v2.js
// Below are the one-liner versions for reference:

// ============================================================
// START BOT — use:  playwright-cli run-code "$(cat scripts/inject-bot-v2.js)"
// ============================================================

// ============================================================
// STOP BOT — pass this to:  playwright-cli run-code '...'
// ============================================================
// playwright-cli run-code 'async page => { const gf = page.frames().find(f => f.url().includes("construct-arcade.com")); if (!gf) return "No game frame"; const r = await gf.evaluate(() => { window._bot.running = false; if (window._rafId) cancelAnimationFrame(window._rafId); const gl = document.querySelector("canvas").getContext("webgl") || document.querySelector("canvas").getContext("webgl2"); if (window._origDA) gl.drawArrays = window._origDA; if (window._origDE) gl.drawElements = window._origDE; return window._bot; }); return JSON.stringify(r, null, 2); }'

// ============================================================
// CHECK STATS — pass this to:  playwright-cli run-code '...'
// ============================================================
// playwright-cli run-code 'async page => { const gf = page.frames().find(f => f.url().includes("construct-arcade.com")); const b = await gf.evaluate(() => window._bot); const elapsed = ((Date.now() - b.startTime) / 1000).toFixed(0); return `Elapsed: ${elapsed}s | Jumps: ${b.jumps} (gap:${b.gapJumps} wall:${b.wallJumps} combo:${b.comboJumps})`; }'
