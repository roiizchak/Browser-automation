async page => {
  // Press R to reset
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 82, bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keyup', { keyCode: 82, bubbles: true }));
  });
  await page.waitForTimeout(500);

  // Press Space to start fresh game
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 32, bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keyup', { keyCode: 32, bubbles: true }));
  });
  await page.waitForTimeout(1000);

  return await page.evaluate(() => {
    const raw = localStorage.getItem('REACT_TETRIS');
    const s = JSON.parse(decodeURIComponent(atob(raw)));
    const h = new Array(10).fill(0);
    for (let c = 0; c < 10; c++)
      for (let r = 0; r < 20; r++)
        if (s.matrix[r][c]) { h[c] = 20 - r; break; }
    return {
      hasCur: !!s.cur,
      type: s.cur ? s.cur.type : null,
      heights: h,
      reset: s.reset
    };
  });
}
