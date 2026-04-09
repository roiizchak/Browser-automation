#!/usr/bin/env bash
# Block Runner Bot v2 — launch, play, and stop
# Game auto-restarts on death — bot plays continuously.
#
# Usage:
#   ./scripts/block-runner.sh start      — open game + start bot
#   ./scripts/block-runner.sh stop       — stop the bot and show stats
#   ./scripts/block-runner.sh stats      — check current stats
#   ./scripts/block-runner.sh screenshot — take a screenshot

set -euo pipefail
cd "$(dirname "$0")/.."

GAME_URL="https://www.construct.net/en/free-online-games/block-runner-3387/play"

case "${1:-help}" in

start)
  echo "Opening game..."
  playwright-cli open "$GAME_URL"

  echo "Waiting for page load..."
  sleep 3

  echo "Entering fullscreen..."
  playwright-cli click f1e16 2>/dev/null || echo "(fullscreen click skipped)"
  sleep 1

  echo "Injecting bot v2..."
  playwright-cli run-code "$(cat scripts/inject-bot-v2.js)"
  echo "Bot v2 running. Use './scripts/block-runner.sh stats' to check progress."
  ;;

stop)
  echo "Stopping bot..."
  playwright-cli run-code 'async page => {
    const gf = page.frames().find(f => f.url().includes("construct-arcade.com"));
    if (!gf) return "No game frame";
    const r = await gf.evaluate(() => {
      window._bot.running = false;
      if (window._rafId) cancelAnimationFrame(window._rafId);
      const gl = document.querySelector("canvas").getContext("webgl")
              || document.querySelector("canvas").getContext("webgl2");
      if (window._origDA) gl.drawArrays = window._origDA;
      if (window._origDE) gl.drawElements = window._origDE;
      return window._bot;
    });
    return JSON.stringify(r, null, 2);
  }'
  ;;

stats)
  playwright-cli run-code 'async page => {
    const gf = page.frames().find(f => f.url().includes("construct-arcade.com"));
    const b = await gf.evaluate(() => window._bot);
    const elapsed = ((Date.now() - b.startTime) / 1000).toFixed(0);
    return "Elapsed: " + elapsed + "s | Jumps: " + b.jumps + " (gap:" + b.gapJumps + " wall:" + b.wallJumps + " combo:" + b.comboJumps + ") | Running: " + b.running;
  }'
  ;;

screenshot)
  playwright-cli screenshot --filename="outputs/block-runner-$(date +%H%M%S).png"
  echo "Screenshot saved to outputs/"
  ;;

*)
  echo "Block Runner Bot v2"
  echo ""
  echo "Usage:"
  echo "  $0 start        Open game and start the bot"
  echo "  $0 stop         Stop the bot and show stats"
  echo "  $0 stats        Check current stats (elapsed, jumps, types)"
  echo "  $0 screenshot   Take a screenshot"
  ;;

esac
