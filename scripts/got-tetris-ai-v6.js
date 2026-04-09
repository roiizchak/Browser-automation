async page => {
  // === TETRIS AI v6 FOR goodoldtetris.com ===
  // El-Tetris (Dellacherie/Fahey) 6-feature scoring with 2-piece lookahead
  // Time-based loop with robust game-over restart

  return await page.evaluate(async () => {
    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    function fireKey(kc) {
      document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: kc, bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keyup', { keyCode: kc, bubbles: true }));
    }

    function readState() {
      try {
        const raw = localStorage.getItem('REACT_TETRIS');
        if (!raw) return null;
        const s = JSON.parse(decodeURIComponent(atob(raw)));
        return {
          cur: s.cur, next: s.next, points: s.points,
          clearLines: s.clearLines, lock: s.lock,
          reset: s.reset, pause: s.pause, matrix: s.matrix
        };
      } catch (e) { return null; }
    }

    // Rotations match game's CCW rotation order (UP key = counterclockwise)
    // Rot 1 and 3 swapped vs standard CW for T, L, J
    const PIECES = {
      I: [[[1,1,1,1]], [[1],[1],[1],[1]]],
      O: [[[1,1],[1,1]]],
      T: [[[0,1,0],[1,1,1]], [[0,1],[1,1],[0,1]], [[1,1,1],[0,1,0]], [[1,0],[1,1],[1,0]]],
      L: [[[0,0,1],[1,1,1]], [[1,1],[0,1],[0,1]], [[1,1,1],[1,0,0]], [[1,0],[1,0],[1,1]]],
      J: [[[1,0,0],[1,1,1]], [[0,1],[0,1],[1,1]], [[1,1,1],[0,0,1]], [[1,1],[1,0],[1,0]]],
      S: [[[0,1,1],[1,1,0]], [[1,0],[1,1],[0,1]]],
      Z: [[[1,1,0],[0,1,1]], [[0,1],[1,1],[1,0]]]
    };

    // === El-Tetris Features ===

    function getHeights(board) {
      const h = new Array(10).fill(0);
      for (let c = 0; c < 10; c++)
        for (let r = 0; r < 20; r++)
          if (board[r][c]) { h[c] = 20 - r; break; }
      return h;
    }

    function countHoles(board) {
      let holes = 0;
      for (let c = 0; c < 10; c++) {
        let found = false;
        for (let r = 0; r < 20; r++) {
          if (board[r][c]) found = true;
          else if (found) holes++;
        }
      }
      return holes;
    }

    function rowTransitions(board) {
      let t = 0;
      for (let r = 0; r < 20; r++) {
        // Left wall counts as filled
        let prev = 1;
        for (let c = 0; c < 10; c++) {
          const cur = board[r][c] ? 1 : 0;
          if (cur !== prev) t++;
          prev = cur;
        }
        // Right wall counts as filled
        if (prev !== 1) t++;
      }
      return t;
    }

    function colTransitions(board) {
      let t = 0;
      for (let c = 0; c < 10; c++) {
        // Ceiling is open (0)
        let prev = 0;
        for (let r = 0; r < 20; r++) {
          const cur = board[r][c] ? 1 : 0;
          if (cur !== prev) t++;
          prev = cur;
        }
        // Floor counts as filled
        if (prev !== 1) t++;
      }
      return t;
    }

    function wellSums(board) {
      let ws = 0;
      const h = getHeights(board);
      for (let c = 0; c < 10; c++) {
        const left = (c === 0) ? 20 : h[c - 1];
        const right = (c === 9) ? 20 : h[c + 1];
        if (left > h[c] && right > h[c]) {
          const depth = Math.min(left, right) - h[c];
          // Well sum: 1+2+3+...+depth = depth*(depth+1)/2
          ws += depth * (depth + 1) / 2;
        }
      }
      return ws;
    }

    // === Simulation: drop piece, clear lines, return placement metadata ===

    function simDrop(board, shape, col) {
      const ph = shape.length, pw = shape[0].length;
      if (col < 0 || col + pw > 10) return null;

      // Find landing row
      let dropRow = -1;
      for (let r = 0; r <= 20 - ph; r++) {
        let ok = true;
        for (let pr = 0; pr < ph && ok; pr++)
          for (let pc = 0; pc < pw && ok; pc++)
            if (shape[pr][pc] && board[r + pr][col + pc]) ok = false;
        if (ok) dropRow = r; else break;
      }
      if (dropRow < 0) return null;

      // Place piece on board
      const nb = board.map(r => [...r]);
      for (let pr = 0; pr < ph; pr++)
        for (let pc = 0; pc < pw; pc++)
          if (shape[pr][pc]) nb[dropRow + pr][col + pc] = 1;

      // Landing height: center of piece from bottom (1-indexed)
      const landingHeight = 20 - dropRow - (ph - 1) / 2;

      // Find completed rows and count eroded piece cells
      const completedRows = [];
      for (let r = 0; r < 20; r++) {
        if (nb[r].every(c => c !== 0)) completedRows.push(r);
      }
      const linesCleared = completedRows.length;

      // Count piece cells in completed rows
      let erodedCells = 0;
      for (const cr of completedRows) {
        for (let pc = 0; pc < pw; pc++) {
          const pr = cr - dropRow;
          if (pr >= 0 && pr < ph && shape[pr][pc]) erodedCells++;
        }
      }
      erodedCells *= linesCleared; // eroded = lines * piece_cells_in_those_lines

      // Clear completed rows
      const cleaned = nb.filter(r => !r.every(c => c !== 0));
      while (cleaned.length < 20) cleaned.unshift(new Array(10).fill(0));

      return { board: cleaned, lines: linesCleared, landingHeight, erodedCells };
    }

    // === El-Tetris Scoring (Dellacherie/Fahey weights) ===

    function elTetrisScore(result) {
      const b = result.board;
      return -4.500158 * result.landingHeight
           + 3.418127 * result.erodedCells
           - 3.217888 * rowTransitions(b)
           - 9.348695 * colTransitions(b)
           - 7.899265 * countHoles(b)
           - 3.385597 * wellSums(b);
    }

    // === 2-piece lookahead search ===

    function findBest(board, pieceType, nextType) {
      const rots = PIECES[pieceType];
      if (!rots) return null;
      let bestScore = -Infinity, bestMove = null;

      for (let ri = 0; ri < rots.length; ri++) {
        const shape = rots[ri];
        for (let col = 0; col <= 10 - shape[0].length; col++) {
          const r1 = simDrop(board, shape, col);
          if (!r1) continue;

          let s;

          if (nextType && PIECES[nextType]) {
            // 2-piece lookahead: use best final board score (s2 only)
            // s2 already captures how good the first placement was via
            // the board state it created for the second piece
            s = -Infinity;
            const nextRots = PIECES[nextType];
            for (let nri = 0; nri < nextRots.length; nri++) {
              const ns = nextRots[nri];
              for (let nc = 0; nc <= 10 - ns[0].length; nc++) {
                const r2 = simDrop(r1.board, ns, nc);
                if (!r2) continue;
                const s2 = elTetrisScore(r2);
                if (s2 > s) s = s2;
              }
            }
            if (s === -Infinity) s = elTetrisScore(r1);
          } else {
            s = elTetrisScore(r1);
          }

          if (s > bestScore) { bestScore = s; bestMove = { rot: ri, col: col }; }
        }
      }
      return bestMove;
    }

    // === MAIN LOOP (runs until game over) ===

    const startTime = Date.now();
    let piecesPlaced = 0, gamesPlayed = 0, noStateCount = 0, idleCount = 0;
    let lastActedPiece = '', bestPoints = 0, bestLines = 0;

    // Unpause if needed
    let st = readState();
    if (st && st.pause) { fireKey(80); await sleep(300); }

    while (true) {
      await sleep(50);
      st = readState();

      if (!st) { noStateCount++; if (noStateCount > 60) break; continue; }
      noStateCount = 0;

      // Game over — stop playing
      if (st.reset) {
        break;
      }

      if (st.pause) { fireKey(80); await sleep(200); continue; }
      if (st.lock) { await sleep(30); continue; }

      // Idle state: no piece, no reset — press Space to start
      if (!st.cur) {
        idleCount++;
        if (idleCount > 10) {
          fireKey(32);
          await sleep(500);
          idleCount = 0;
          gamesPlayed++;
          lastActedPiece = '';
        } else {
          await sleep(30);
        }
        continue;
      }
      idleCount = 0;

      // Dedup: don't act on same piece+position twice
      const pieceId = st.cur.type + '_' + st.cur.xy[0] + '_' + st.cur.xy[1] + '_' + (st.cur.rotateIndex || 0);
      if (pieceId === lastActedPiece) { await sleep(30); continue; }

      // Clean board matrix
      const board = st.matrix;
      if (!board || board.length !== 20) continue;
      const clean = board.map(r => (!r || r.length !== 10) ? new Array(10).fill(0) : r.map(c => c ? 1 : 0));

      // Find best move
      const best = findBest(clean, st.cur.type, st.next);
      if (!best) {
        fireKey(32);
        await sleep(100);
        piecesPlaced++;
        lastActedPiece = '';
        continue;
      }

      // Execute: rotate -> re-read -> move -> verify -> hard drop
      const curRot = st.cur.rotateIndex || 0;
      const totalRots = PIECES[st.cur.type].length;
      const neededRots = (best.rot - curRot + totalRots) % totalRots;

      for (let i = 0; i < neededRots; i++) {
        fireKey(38);
        await sleep(50);
      }

      const st2 = readState();
      const curCol = (st2 && st2.cur) ? st2.cur.xy[1] : st.cur.xy[1];
      const diff = best.col - curCol;
      const moveKc = diff > 0 ? 39 : 37;
      for (let i = 0; i < Math.abs(diff); i++) {
        fireKey(moveKc);
        await sleep(50);
      }

      // Hard drop
      const check = readState();
      if (check && check.cur && !check.lock && !check.reset) {
        fireKey(32);
        lastActedPiece = '';
        await sleep(100);
      } else {
        lastActedPiece = pieceId;
        await sleep(50);
      }

      // Track stats
      if (check) {
        if (check.clearLines > bestLines) bestLines = check.clearLines;
        if (check.points > bestPoints) bestPoints = check.points;
      }

      piecesPlaced++;
    }

    const fin = readState();
    return {
      piecesPlaced,
      linesCleared: fin ? Math.max(fin.clearLines, bestLines) : bestLines,
      points: fin ? Math.max(fin.points, bestPoints) : bestPoints,
      gamesPlayed,
      elapsedMs: Date.now() - startTime,
      gameOver: fin ? fin.reset : false
    };
  });
}
