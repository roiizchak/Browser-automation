# Browser Automation

Browser automation scripts built with Claude Code as an AI agent assistant. These scripts automate gameplay and web interactions using Playwright CLI for browser control.

## Scripts

### Tetris AI (`scripts/got-tetris-ai-v6.js`)

An AI player for [goodoldtetris.com](https://goodoldtetris.com) using the El-Tetris algorithm (Dellacherie/Fahey 6-feature scoring) with 2-piece lookahead. Reads the game board state, evaluates all possible placements, and plays autonomously with automatic game-over restart.

### Block Runner Bot (`scripts/block-runner-bot.js`)

A WebGL pixel-reading auto-player for [Block Runner](https://www.construct.net/en/free-online-games/block-runner-3387/play). Hooks into WebGL render calls to detect obstacles via pixel scanning, with adaptive cooldown timing and combo detection. Auto-restarts on death.

### Block Runner Injector (`scripts/inject-bot-v2.js`, `scripts/inject-bot-v2-debug.js`)

Injection scripts that navigate to Block Runner inside its iframe, access the WebGL canvas, and install the bot. The debug variant adds jump-reason tracking and visual stats overlay.

### Tetris Reset (`scripts/tetris-reset-start.js`)

Helper script to reset and restart a Tetris game session.

### Block Runner Launcher (`scripts/block-runner.sh`)

Shell script to launch the Block Runner bot via Playwright CLI.

## Tools Used

- **[Playwright CLI](https://playwright.dev/)** -- browser control (navigate, click, fill, screenshot, execute JS)
- **[Claude Code](https://claude.ai/code)** -- AI agent that designed and iterated on these scripts

## How It Works

These scripts are designed to run inside a Playwright browser session. The typical workflow:

1. Open a browser with Playwright CLI
2. Navigate to the target game
3. Execute the bot script in the page context
4. The bot reads game state and plays autonomously

## License

MIT
