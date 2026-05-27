// ── Learn Page Application ──
// Single canvas, step panels are pure text/buttons.

const TOTAL_STEPS = 9;
let currentStep = 0;
let learnState  = null;
let selPt       = null;
let selMoves    = [];

const canvas      = document.getElementById('learnCanvas');
const diceDisplay = document.getElementById('learnDiceDisplay');
const feedback    = document.getElementById('learnFeedback');

// ── Init ──
async function initLearn() {
  initTheme();
  await new Promise(r => requestAnimationFrame(r));
  Renderer.init(canvas);
  window.addEventListener('resize', () => { Renderer.resize(); renderLearn(); });
  canvas.addEventListener('click', onLearnClick);
  canvas.addEventListener('touchend', e => {
    e.preventDefault();
    const t   = e.changedTouches[0];
    const rec = canvas.getBoundingClientRect();
    onLearnClick({ clientX: t.clientX, clientY: t.clientY, _rect: rec });
  }, { passive: false });

  loadStep(0);
}

// ── Step navigation ──
function loadStep(idx) {
  currentStep = Math.max(0, Math.min(idx, TOTAL_STEPS - 1));

  // Progress bar
  document.getElementById('learnProgressFill').style.width =
    ((currentStep + 1) / TOTAL_STEPS * 100) + '%';
  document.getElementById('learnStepCount').textContent =
    `${currentStep + 1} / ${TOTAL_STEPS}`;

  // Show active step panel
  document.querySelectorAll('.learn-step').forEach((el, i) => {
    el.classList.toggle('active', i === currentStep);
  });

  // Nav buttons
  document.getElementById('prevBtn').disabled = currentStep === 0;
  const nextBtn = document.getElementById('nextBtn');
  nextBtn.textContent = currentStep === TOTAL_STEPS - 1 ? 'play now →' : 'next →';

  // Reset interaction state
  selPt    = null;
  selMoves = [];

  // Set up board for this step
  setupStep(currentStep);
}

function prevStep() { loadStep(currentStep - 1); }
function nextStep() {
  if (currentStep === TOTAL_STEPS - 1) {
    window.location.href = 'game.html';
  } else {
    loadStep(currentStep + 1);
  }
}

// ── Board setups per step ──
function setupStep(step) {
  diceDisplay.innerHTML = '';
  diceDisplay.style.display = 'none';

  switch (step) {
    case 0:
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      setFeedback('the board above is interactive — try clicking on it after rolling');
      break;
    case 1:
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      setFeedback('point numbers are shown along the top and bottom edges');
      break;
    case 2:
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      setFeedback('click "show starting position" to see how pieces are arranged');
      break;
    case 3:
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      setFeedback('click "roll the dice" and watch the dice values appear');
      break;
    case 4:
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      setFeedback('click "set up a move" to get dice, then click a white checker');
      break;
    case 5:
      learnState = _hitDemo();
      learnState.phase = 'rolling';
      setFeedback('click "set up a hit" to see a scenario where white can hit black');
      break;
    case 6:
      learnState = _barDemo();
      learnState.phase = 'rolling';
      setFeedback('click "set up bar entry" to practice entering from the bar');
      break;
    case 7:
      learnState = _bearOffDemo();
      learnState.phase = 'rolling';
      setFeedback('click "try bearing off" to practice removing checkers from the board');
      break;
    case 8:
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      setFeedback('you\'re ready! click "play your first game →" when you\'re set');
      break;
  }
  renderLearn();
}

// ── Demo board states ──
function _hitDemo() {
  const s = BG.createGameState();
  s.points = Array.from({ length: 25 }, () => ({ count: 0, color: null }));
  s.points[24] = { count: 2, color: BG.WHITE };
  s.points[13] = { count: 5, color: BG.WHITE };
  s.points[8]  = { count: 3, color: BG.WHITE };
  s.points[6]  = { count: 4, color: BG.WHITE };
  s.points[1]  = { count: 2, color: BG.BLACK };
  s.points[5]  = { count: 1, color: BG.BLACK }; // blot to be hit
  s.points[12] = { count: 5, color: BG.BLACK };
  s.points[17] = { count: 3, color: BG.BLACK };
  s.points[19] = { count: 4, color: BG.BLACK };
  s.bar = { [BG.WHITE]: 0, [BG.BLACK]: 0 };
  s.off = { [BG.WHITE]: 0, [BG.BLACK]: 0 };
  s.current = BG.WHITE;
  return s;
}

function _barDemo() {
  const s = BG.createGameState();
  s.points = Array.from({ length: 25 }, () => ({ count: 0, color: null }));
  s.points[13] = { count: 5, color: BG.WHITE };
  s.points[8]  = { count: 3, color: BG.WHITE };
  s.points[6]  = { count: 3, color: BG.WHITE };
  s.points[24] = { count: 1, color: BG.WHITE };
  s.bar = { [BG.WHITE]: 2, [BG.BLACK]: 0 };
  s.off = { [BG.WHITE]: 0, [BG.BLACK]: 0 };
  s.points[1]  = { count: 2, color: BG.BLACK };
  s.points[12] = { count: 5, color: BG.BLACK };
  s.points[17] = { count: 3, color: BG.BLACK };
  s.points[19] = { count: 5, color: BG.BLACK };
  s.current = BG.WHITE;
  return s;
}

function _bearOffDemo() {
  const s = BG.createGameState();
  s.points = Array.from({ length: 25 }, () => ({ count: 0, color: null }));
  s.points[1] = { count: 3, color: BG.WHITE };
  s.points[2] = { count: 4, color: BG.WHITE };
  s.points[3] = { count: 3, color: BG.WHITE };
  s.points[4] = { count: 2, color: BG.WHITE };
  s.points[5] = { count: 2, color: BG.WHITE };
  s.points[6] = { count: 1, color: BG.WHITE };
  s.points[19] = { count: 5, color: BG.BLACK };
  s.points[20] = { count: 5, color: BG.BLACK };
  s.points[21] = { count: 5, color: BG.BLACK };
  s.bar = { [BG.WHITE]: 0, [BG.BLACK]: 0 };
  s.off = { [BG.WHITE]: 0, [BG.BLACK]: 0 };
  s.current = BG.WHITE;
  return s;
}

// ── Step action buttons ──
function learnAction(fn) {
  switch (fn) {
    case 'showStart':
      learnState = BG.createGameState();
      learnState.phase = 'rolling';
      selPt = null; selMoves = [];
      setFeedback('this is the standard starting position. white (cream) moves 24→1, black moves 1→24.');
      break;

    case 'learnRoll': {
      const { dice, movesLeft } = BG.rollDice();
      learnState = BG.deepClone(learnState);
      learnState.dice = dice;
      learnState.movesLeft = movesLeft;
      learnState.phase = 'moving';
      learnState.current = BG.WHITE;
      selPt = null; selMoves = [];
      showDice(dice, movesLeft);
      setFeedback(
        dice[0] === dice[1]
          ? `doubles! you rolled ${dice[0]}-${dice[1]} — that's four moves of ${dice[0]}!`
          : `you rolled ${dice[0]} and ${dice[1]}. click a white checker to move it.`
      );
      break;
    }

    case 'learnMove': {
      learnState = BG.createGameState();
      learnState.current = BG.WHITE;
      const { dice, movesLeft } = BG.rollDice();
      learnState.dice = dice;
      learnState.movesLeft = movesLeft;
      learnState.phase = 'moving';
      selPt = null; selMoves = [];
      showDice(dice, movesLeft);
      setFeedback(`rolled ${dice[0]}-${dice[1]}. click a white checker — glowing points are valid destinations.`);
      break;
    }

    case 'learnHit': {
      learnState = _hitDemo();
      learnState.dice = [3, 2];
      learnState.movesLeft = [3, 2];
      learnState.phase = 'moving';
      selPt = null; selMoves = [];
      showDice([3, 2], [3, 2]);
      setFeedback('white rolled 3-2. click the checker on point 8 — it can hit the black blot on point 5!');
      break;
    }

    case 'learnEnter': {
      learnState = _barDemo();
      learnState.dice = [5, 3];
      learnState.movesLeft = [5, 3];
      learnState.phase = 'moving';
      selPt = null; selMoves = [];
      showDice([5, 3], [5, 3]);
      setFeedback('white has 2 checkers on the bar. click the bar to select them, then click a valid point in 19–24.');
      break;
    }

    case 'learnBearOff': {
      learnState = _bearOffDemo();
      const { dice, movesLeft } = BG.rollDice();
      learnState.dice = dice;
      learnState.movesLeft = movesLeft;
      learnState.phase = 'moving';
      selPt = null; selMoves = [];
      showDice(dice, movesLeft);
      setFeedback(`rolled ${dice[0]}-${dice[1]}. click a white checker, then click the glowing off strip on the right to bear it off!`);
      break;
    }
  }
  renderLearn();
}

// ── Canvas interaction ──
function onLearnClick(e) {
  if (!learnState || learnState.phase !== 'moving') return;
  const rect = e._rect || canvas.getBoundingClientRect();
  const mx   = e.clientX - rect.left;
  const my   = e.clientY - rect.top;
  const hit  = Renderer.getClickedPoint(mx, my);
  handleLearnClick(hit);
}

function handleLearnClick(hit) {
  const cur = learnState.current;

  // Try to execute a move if something is selected
  if (selPt !== null) {
    const from = selPt;
    const target = selMoves.find(m => {
      if (hit === 'off') return m.to === 'off';
      return m.to === hit;
    });

    if (target) {
      learnState = BG.applyMove(learnState, target.from, target.to, target.die);
      selPt = null; selMoves = [];
      showDice(learnState.dice, learnState.movesLeft);

      if (learnState.phase === 'gameover') {
        setFeedback('🎉 all checkers beared off — you did it!');
        renderLearn();
        return;
      }

      learnState = BG.checkTurnEnd(learnState);
      if (learnState.phase === 'rolling') {
        setFeedback('all dice used! great move. click the button again to keep practising.');
        showDice([], []);
      } else {
        const left = BG.getValidMoves(learnState).length;
        setFeedback(`nice! ${left} move${left !== 1 ? 's' : ''} still available — select another checker.`);
      }
      renderLearn();
      return;
    }
  }

  // Select a source
  const isBar = hit === 'bar';
  const pt    = (!isBar && hit >= 1 && hit <= 24) ? learnState.points[hit] : null;
  const mine  = isBar
    ? learnState.bar[cur] > 0
    : (pt && pt.color === cur && pt.count > 0);

  if (mine) {
    selPt    = hit;
    selMoves = BG.getValidMoves(learnState).filter(m => m.from === (isBar ? 'bar' : hit));
    if (selMoves.length === 0) {
      setFeedback('no valid moves for that checker with the current dice. try another.');
      selPt = null;
    } else {
      setFeedback(`${selMoves.length} valid destination${selMoves.length !== 1 ? 's' : ''} — click a highlighted spot.`);
    }
  } else {
    selPt = null; selMoves = [];
  }
  renderLearn();
}

// ── Rendering ──
function renderLearn() {
  if (!learnState) return;
  const hints = learnState.phase === 'moving' ? BG.getValidMoves(learnState) : null;
  Renderer.render(learnState, selPt, selMoves, hints);
}

function setFeedback(msg) {
  if (feedback) feedback.textContent = msg;
}

function showDice(dice, movesLeft) {
  if (!diceDisplay) return;
  diceDisplay.innerHTML = '';
  if (!dice || dice.length === 0) {
    diceDisplay.style.display = 'none';
    return;
  }
  diceDisplay.style.display = 'flex';
  // For doubles show all 4 slots
  const slots = movesLeft && movesLeft.length > dice.length
    ? [...dice, ...dice]
    : [...dice];
  const usedCount = slots.length - (movesLeft ? movesLeft.length : 0);
  slots.forEach((d, i) => {
    const el = document.createElement('div');
    el.className = 'die-face' + (i < usedCount ? ' used' : '');
    el.textContent = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][d] || d;
    diceDisplay.appendChild(el);
  });
}

// ── Theme ──
function initTheme() {
  const saved = localStorage.getItem('bgTheme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  const ti = document.getElementById('themeToggle');
  if (ti) ti.querySelector('.theme-icon').textContent = saved === 'dark' ? '🌙' : '☀️';
}
function toggleTheme() {
  const cur  = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('bgTheme', next);
  const ti = document.getElementById('themeToggle');
  if (ti) ti.querySelector('.theme-icon').textContent = next === 'dark' ? '🌙' : '☀️';
  renderLearn();
}

document.addEventListener('DOMContentLoaded', initLearn);
