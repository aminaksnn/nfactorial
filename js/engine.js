// ── Backgammon Game Engine ──
// Points 1–24. White moves 24→1 (bears off past 1). Black moves 1→24 (bears off past 24).

const WHITE = 'white';
const BLACK = 'black';

function createBoard() {
  const pts = Array.from({ length: 25 }, () => ({ count: 0, color: null }));
  // Standard starting position
  pts[24] = { count: 2, color: WHITE };
  pts[13] = { count: 5, color: WHITE };
  pts[8]  = { count: 3, color: WHITE };
  pts[6]  = { count: 5, color: WHITE };
  pts[1]  = { count: 2, color: BLACK };
  pts[12] = { count: 5, color: BLACK };
  pts[17] = { count: 3, color: BLACK };
  pts[19] = { count: 5, color: BLACK };
  return pts;
}

function createGameState() {
  return {
    points:    createBoard(),
    bar:       { [WHITE]: 0, [BLACK]: 0 },
    off:       { [WHITE]: 0, [BLACK]: 0 },
    current:   WHITE,
    dice:      [],
    movesLeft: [],
    phase:     'rolling', // rolling | moving | gameover
    winner:    null,
    selectedPoint: null,
    validMoves:    [],
  };
}

const opponent = c => c === WHITE ? BLACK : WHITE;
const direction = c => c === WHITE ? -1 : 1; // white: high→low, black: low→high

function homeRange(color) {
  return color === WHITE ? [1, 6] : [19, 24];
}

function rollDice() {
  const d1 = Math.ceil(Math.random() * 6);
  const d2 = Math.ceil(Math.random() * 6);
  const movesLeft = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
  return { dice: [d1, d2], movesLeft };
}

function allInHome(state, color) {
  const [lo, hi] = homeRange(color);
  if (state.bar[color] > 0) return false;
  for (let i = 1; i <= 24; i++) {
    if ((i < lo || i > hi) && state.points[i].color === color && state.points[i].count > 0) return false;
  }
  return true;
}

// Is `from` the checker farthest from the exit for `color`?
// White exit = past 1 (highest-numbered point is farthest).
// Black exit = past 24 (lowest-numbered point is farthest).
function isFarthestChecker(state, from, color) {
  if (color === WHITE) {
    for (let i = from + 1; i <= 24; i++) {
      if (state.points[i].color === WHITE && state.points[i].count > 0) return false;
    }
  } else {
    for (let i = from - 1; i >= 1; i--) {
      if (state.points[i].color === BLACK && state.points[i].count > 0) return false;
    }
  }
  return true;
}

function getValidMoves(state) {
  const { current, movesLeft, bar, points } = state;
  const dir  = direction(current);
  const moves = [];
  if (movesLeft.length === 0) return moves;

  const dice = [...new Set(movesLeft)];

  // Bar: must enter first
  if (bar[current] > 0) {
    for (const die of dice) {
      const to = current === WHITE ? 25 - die : die;
      if (to < 1 || to > 24) continue;
      const pt = points[to];
      if (!pt.color || pt.color === current || pt.count === 1) {
        if (!moves.find(m => m.from === 'bar' && m.to === to && m.die === die)) {
          moves.push({ from: 'bar', to, die });
        }
      }
    }
    return moves;
  }

  const bearing = allInHome(state, current);

  for (let from = 1; from <= 24; from++) {
    const pt = points[from];
    if (!pt.color || pt.color !== current || pt.count === 0) continue;

    for (const die of dice) {
      const to = from + dir * die;

      if (bearing) {
        // Bear-off case
        if (current === WHITE) {
          if (to === 0) {
            // Exact
            if (!moves.find(m => m.from === from && m.to === 'off' && m.die === die))
              moves.push({ from, to: 'off', die });
          } else if (to < 0) {
            // Overshoot: only allowed if this is the highest occupied point
            if (isFarthestChecker(state, from, current)) {
              if (!moves.find(m => m.from === from && m.to === 'off' && m.die === die))
                moves.push({ from, to: 'off', die });
            }
          } else {
            // Normal move within home board
            const dest = points[to];
            if (!dest.color || dest.color === current || dest.count === 1)
              if (!moves.find(m => m.from === from && m.to === to))
                moves.push({ from, to, die });
          }
        } else {
          // BLACK
          if (to === 25) {
            if (!moves.find(m => m.from === from && m.to === 'off' && m.die === die))
              moves.push({ from, to: 'off', die });
          } else if (to > 25) {
            if (isFarthestChecker(state, from, current)) {
              if (!moves.find(m => m.from === from && m.to === 'off' && m.die === die))
                moves.push({ from, to: 'off', die });
            }
          } else {
            const dest = points[to];
            if (!dest.color || dest.color === current || dest.count === 1)
              if (!moves.find(m => m.from === from && m.to === to))
                moves.push({ from, to, die });
          }
        }
      } else {
        // Normal move
        if (to < 1 || to > 24) continue;
        const dest = points[to];
        if (!dest.color || dest.color === current || dest.count === 1) {
          if (!moves.find(m => m.from === from && m.to === to))
            moves.push({ from, to, die });
        }
      }
    }
  }
  return moves;
}

function applyMove(state, from, to, die) {
  const color = state.current;
  const opp   = opponent(color);
  const s     = deepClone(state);

  // Remove from source
  if (from === 'bar') {
    s.bar[color]--;
  } else {
    s.points[from].count--;
    if (s.points[from].count === 0) s.points[from].color = null;
  }

  // Place at destination
  if (to === 'off') {
    s.off[color]++;
  } else {
    const dest = s.points[to];
    if (dest.color === opp && dest.count === 1) {
      dest.count = 0;
      dest.color = null;
      s.bar[opp]++;
    }
    dest.color = color;
    dest.count = (dest.count || 0) + 1;
  }

  // Consume the die — use the die stored in the move if provided
  // Falls back to computing from geometry (bar entry, normal move)
  let usedDie = die;
  if (usedDie === undefined) {
    if (from === 'bar') {
      usedDie = color === WHITE ? 25 - to : to;
    } else if (to !== 'off') {
      usedDie = Math.abs(to - from);
    }
    // For 'off' without a die, find the best match below
  }

  if (usedDie !== undefined) {
    const idx = s.movesLeft.indexOf(usedDie);
    if (idx >= 0) {
      s.movesLeft.splice(idx, 1);
    } else {
      // Fallback: remove first die
      s.movesLeft.splice(0, 1);
    }
  } else {
    // Bear-off without known die: find smallest die that works
    const pointVal = color === WHITE ? from : 25 - from;
    let bestIdx = -1, bestDie = Infinity;
    // Prefer exact match, then smallest overshoot
    const exactIdx = s.movesLeft.indexOf(pointVal);
    if (exactIdx >= 0) {
      bestIdx = exactIdx;
    } else {
      for (let i = 0; i < s.movesLeft.length; i++) {
        if (s.movesLeft[i] > pointVal && s.movesLeft[i] < bestDie) {
          bestDie = s.movesLeft[i];
          bestIdx = i;
        }
      }
    }
    if (bestIdx >= 0) s.movesLeft.splice(bestIdx, 1);
    else s.movesLeft.splice(0, 1);
  }

  // Win check
  if (s.off[color] === 15) {
    s.phase  = 'gameover';
    s.winner = color;
  }

  return s;
}

function checkTurnEnd(state) {
  if (state.phase === 'gameover') return state;
  if (state.movesLeft.length === 0) return endTurn(state);
  if (getValidMoves(state).length === 0) return endTurn(state);
  return state;
}

function endTurn(state) {
  const s = deepClone(state);
  s.current      = opponent(state.current);
  s.movesLeft    = [];
  s.dice         = [];
  s.phase        = 'rolling';
  s.selectedPoint = null;
  s.validMoves   = [];
  return s;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Board evaluation for AI: positive = good for BLACK
function evaluateBoard(state) {
  let score = 0;
  for (let i = 1; i <= 24; i++) {
    const pt = state.points[i];
    if (!pt.color || pt.count === 0) continue;
    const dist = pt.color === BLACK ? i : (25 - i);
    score += pt.color === BLACK ? dist * pt.count : -(dist * pt.count);
    if (pt.count >= 2) score += pt.color === BLACK ? 4 : -4; // reward blocks
  }
  score += state.bar[WHITE] * 30 - state.bar[BLACK] * 30;
  score += state.off[BLACK] * 35 - state.off[WHITE] * 35;
  return score;
}

window.BG = {
  WHITE, BLACK, opponent,
  createGameState, rollDice,
  getValidMoves, applyMove, checkTurnEnd, endTurn,
  allInHome, evaluateBoard, deepClone,
};
