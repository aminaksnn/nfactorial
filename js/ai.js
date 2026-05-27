// ── Backgammon AI ──
// Builds all complete move sequences and scores the resulting board positions.

function getAllCombos(state) {
  const bg = window.BG;
  const results = [];
  function dfs(s, path) {
    const moves = bg.getValidMoves(s);
    if (moves.length === 0 || s.movesLeft.length === 0) {
      results.push({ path, final: s });
      return;
    }
    // Deduplicate by (from, to) to avoid exponential blowup on doubles
    const seen = new Set();
    for (const m of moves) {
      const key = `${m.from}:${m.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const ns = bg.applyMove(s, m.from, m.to, m.die);
      dfs(ns, [...path, m]);
    }
  }
  dfs(state, []);
  return results;
}

async function doAITurn(state, difficulty, onMove) {
  const bg = window.BG;
  const combos = getAllCombos(state);

  if (combos.length === 0) return bg.endTurn(state);

  let chosen;
  if (difficulty === 'easy') {
    chosen = combos[Math.floor(Math.random() * combos.length)];
  } else {
    const scored = combos.map(c => ({ ...c, score: bg.evaluateBoard(c.final) }));
    scored.sort((a, b) => b.score - a.score);
    if (difficulty === 'medium') {
      const pool = scored.slice(0, Math.max(1, Math.ceil(scored.length * 0.35)));
      chosen = pool[Math.floor(Math.random() * pool.length)];
    } else {
      chosen = scored[0];
    }
  }

  if (!chosen || chosen.path.length === 0) return bg.endTurn(state);

  let s = state;
  for (const move of chosen.path) {
    await sleep(420);
    s = bg.applyMove(s, move.from, move.to, move.die);
    onMove(s);
  }
  return bg.checkTurnEnd(s);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

window.AI = { doAITurn };
