// ── Game Page Application ──

let state        = null;
let gameMode     = 'ai';
let aiDifficulty = 'medium';
let playerColor  = 'white';
let showingHints = false;
let aiThinking   = false;
let currentUser  = null;
let gameActive   = false;

// engine.js declares WHITE, BLACK, etc. as top-level globals — use them directly.
// window.BG also exposes the full API for cross-file access (used by ai.js, learn-app.js).

// DOM refs resolved at boot
let canvas, statusEl, diceArea, rollBtn, hintBtn, winOverlay, winTitle, winSub;
let mobDiceArea, mobRollBtn;

// ── Boot ──
document.addEventListener('DOMContentLoaded', () => {
  playerColor = window.BG.WHITE;

  canvas     = document.getElementById('gameCanvas');
  statusEl   = document.getElementById('gameStatus');
  diceArea   = document.getElementById('diceArea');
  rollBtn    = document.getElementById('rollBtn');
  hintBtn    = document.getElementById('hintBtn');
  winOverlay = document.getElementById('winOverlay');
  winTitle   = document.getElementById('winTitle');
  winSub     = document.getElementById('winSub');
  mobDiceArea = document.getElementById('mobDiceArea');
  mobRollBtn  = document.getElementById('mobRollBtn');

  initTheme();
  init();
});

async function init() {
  // Wait one rAF so CSS layout finishes before reading canvas dimensions
  await new Promise(r => requestAnimationFrame(r));
  Renderer.init(canvas);
  window.addEventListener('resize', () => { Renderer.resize(); if (state) renderAll(); });

  canvas.addEventListener('click', onCanvasClick);
  canvas.addEventListener('touchend', e => {
    e.preventDefault();
    const t = e.changedTouches[0];
    onCanvasClick({ clientX: t.clientX, clientY: t.clientY });
  }, { passive: false });

  currentUser = await getCurrentUser();
  updateUserUI();
  await loadStats();
  await loadHistory();

  state = createGameState();
  renderAll();
  setStatus('choose a game mode and press start');
}

// ── Game flow ──
function startNewGame() {
  state         = createGameState();
  state.phase   = 'rolling';
  gameActive    = true;
  showingHints  = false;
  aiThinking    = false;
  selClear();
  renderAll();
  updateDiceUI();
  updatePlayerCards();
  setStatus(state.current === playerColor ? 'your turn — roll the dice' : 'AI is thinking…');
  if (gameMode === 'ai' && state.current !== playerColor) scheduleAI();
}

function onRollClick() {
  if (!gameActive || state.phase !== 'rolling' || aiThinking) return;
  if (gameMode === 'ai' && state.current !== playerColor) return;
  doRoll();
}

function doRoll() {
  const { dice, movesLeft } = rollDice();
  state = deepClone(state);
  state.dice      = dice;
  state.movesLeft = movesLeft;
  state.phase     = 'moving';
  selClear();
  updateDiceUI();
  renderAll();

  const moves = getValidMoves(state);
  if (moves.length === 0) {
    setStatus('no moves available — turn passes');
    setTimeout(() => {
      state = endTurn(state);
      renderAll();
      updateDiceUI();
      afterTurnEnd();
    }, 1100);
    return;
  }
  setStatus(state.current === playerColor ? 'select a checker to move' : '');
}

function onCanvasClick(e) {
  if (!gameActive || !state || state.phase !== 'moving' || aiThinking) return;
  if (gameMode === 'ai' && state.current !== playerColor) return;

  const rect = canvas.getBoundingClientRect();
  const mx   = e.clientX - rect.left;
  const my   = e.clientY - rect.top;
  const hit  = Renderer.getClickedPoint(mx, my);
  handlePointClick(hit);
}

function handlePointClick(hit) {
  const cur = state.current;

  // Try to complete a selected move
  if (state.selectedPoint !== null) {
    const from = state.selectedPoint;
    const validForSel = getValidMoves(state).filter(m => m.from === from);
    const target = validForSel.find(m => {
      if (hit === 'off') return m.to === 'off';
      return m.to === hit;
    });

    if (target) {
      state = applyMove(state, target.from, target.to, target.die);
      selClear();
      updateDiceUI();
      renderAll();

      if (state.phase === 'gameover') { handleGameOver(); return; }

      state = checkTurnEnd(state);
      if (state.phase === 'rolling') { updateDiceUI(); renderAll(); afterTurnEnd(); return; }

      const rem = getValidMoves(state);
      if (rem.length === 0) {
        setStatus('no more moves — passing turn');
        setTimeout(() => {
          state = endTurn(state);
          updateDiceUI(); renderAll(); afterTurnEnd();
        }, 800);
        return;
      }
      setStatus('select next checker');
      return;
    }
  }

  // Select a checker source
  const isBar  = hit === 'bar';
  const pt     = (!isBar && hit >= 1 && hit <= 24) ? state.points[hit] : null;
  const isMine = isBar
    ? state.bar[cur] > 0
    : (pt && pt.color === cur && pt.count > 0);

  if (isMine) {
    state.selectedPoint = hit;
    state.validMoves    = getValidMoves(state).filter(m => m.from === hit);
    renderAll();
    setStatus(`${state.validMoves.length} move${state.validMoves.length !== 1 ? 's' : ''} available`);
  } else {
    selClear();
    renderAll();
  }
}

function selClear() {
  if (state) { state.selectedPoint = null; state.validMoves = []; }
}

function afterTurnEnd() {
  renderAll();
  updatePlayerCards();
  if (state.phase === 'gameover') { handleGameOver(); return; }
  if (gameMode === 'ai' && state.current !== playerColor) {
    scheduleAI();
  } else {
    const who = gameMode === '2p'
      ? (state.current === WHITE ? 'White' : 'Black')
      : 'Your';
    setStatus(`${who} turn — roll the dice`);
    updateDiceUI();
  }
}

async function scheduleAI() {
  aiThinking = true;
  setStatus('AI is rolling…');
  updateDiceUI();
  await sleep(480);

  const { dice, movesLeft } = rollDice();
  state = deepClone(state);
  state.dice      = dice;
  state.movesLeft = movesLeft;
  state.phase     = 'moving';
  updateDiceUI();
  renderAll();
  await sleep(500);
  setStatus('AI is thinking…');

  state = await AI.doAITurn(state, aiDifficulty, ns => {
    state = ns;
    renderAll();
    updateDiceUI();
  });

  aiThinking = false;
  renderAll();
  updateDiceUI();
  if (state.phase === 'gameover') { handleGameOver(); return; }
  afterTurnEnd();
}

async function handleGameOver() {
  const won = state.winner === playerColor;
  winTitle.textContent = won ? 'You Win!' : (gameMode === '2p' ? `${state.winner === WHITE ? 'White' : 'Black'} Wins!` : 'AI Wins');
  winSub.textContent   = won ? 'All 15 checkers borne off!' : 'Better luck next time.';
  document.getElementById('winTrophy').textContent = won ? '🏆' : '🎲';
  winOverlay.style.display = 'flex';
  gameActive = false;

  if (currentUser && gameMode === 'ai') {
    await dbSaveGame({
      result:   won ? 'win' : 'loss',
      opponent: `AI (${aiDifficulty})`,
      mode:     gameMode,
    });
    await loadStats();
    await loadHistory();
  }
}

// ── Hints ──
function toggleHints() {
  showingHints = !showingHints;
  if (hintBtn) {
    hintBtn.textContent = showingHints ? 'hints on' : 'hints off';
    hintBtn.style.background = showingHints ? 'rgba(188,108,37,0.25)' : '';
  }
  renderAll();
}

// ── Render ──
function renderAll() {
  if (!state) return;
  const hints = (showingHints && state.phase === 'moving') ? getValidMoves(state) : null;
  Renderer.render(state, state.selectedPoint, state.validMoves, hints);
  // Update off counts in player cards
  const wOff = document.getElementById('playerWhiteOff');
  const bOff = document.getElementById('playerBlackOff');
  if (wOff) wOff.textContent = `${state.off[WHITE] || 0} / 15 off`;
  if (bOff) bOff.textContent = `${state.off[BLACK] || 0} / 15 off`;
}

function updateDiceUI() {
  if (!state) return;
  const isMyTurn  = state.current === playerColor || gameMode === '2p';
  const canRoll   = gameActive && state.phase === 'rolling' && isMyTurn && !aiThinking;

  // Sidebar dice
  if (diceArea) {
    diceArea.innerHTML = '';
    if (state.dice && state.dice.length) {
      const slots = state.movesLeft.length > state.dice.length
        ? [...state.dice, ...state.dice]
        : [...state.dice];
      const used = slots.length - state.movesLeft.length;
      slots.forEach((d, i) => {
        const el = document.createElement('div');
        el.className = 'die-face' + (i < used ? ' used' : '');
        el.textContent = diceEmoji(d);
        diceArea.appendChild(el);
      });
    }
  }
  if (rollBtn) {
    rollBtn.disabled    = !canRoll;
    rollBtn.textContent = state.phase === 'moving' ? 'moving…' : 'roll dice';
  }

  // Mobile bar
  if (mobDiceArea) {
    mobDiceArea.innerHTML = '';
    if (state.dice && state.dice.length) {
      const slots = state.movesLeft.length > state.dice.length
        ? [...state.dice, ...state.dice]
        : [...state.dice];
      const used = slots.length - state.movesLeft.length;
      slots.forEach((d, i) => {
        const el = document.createElement('div');
        el.className = 'mobile-die' + (i < used ? ' used' : '');
        el.textContent = diceEmoji(d);
        mobDiceArea.appendChild(el);
      });
    }
  }
  if (mobRollBtn) mobRollBtn.disabled = !canRoll;
}

function updatePlayerCards() {
  if (!state) return;
  document.querySelectorAll('.player-card').forEach(c => {
    c.classList.toggle('active', c.dataset.color === state.current);
  });
}

function diceEmoji(n) { return ['','⚀','⚁','⚂','⚃','⚄','⚅'][n] || n; }

function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }

// ── Mode / difficulty ──
function selectMode(mode) {
  gameMode = mode;
  document.querySelectorAll('.mode-option').forEach(el =>
    el.classList.toggle('selected', el.dataset.mode === mode));
  const dr = document.getElementById('diffRow');
  if (dr) dr.style.display = mode === 'ai' ? 'flex' : 'none';
}

function selectDiff(diff) {
  aiDifficulty = diff;
  document.querySelectorAll('.diff-btn').forEach(el =>
    el.classList.toggle('active', el.dataset.diff === diff));
}

// ── Sidebar tabs ──
function selectTab(tab) {
  document.querySelectorAll('.sidebar-tab').forEach(el =>
    el.classList.toggle('active', el.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(el =>
    el.classList.toggle('active', el.id === 'tab-' + tab));
}

// ── Auth UI ──
async function updateUserUI() {
  const chip = document.getElementById('userChip');
  if (!currentUser) {
    if (chip) chip.innerHTML = `<button class="auth-link" onclick="openAuth('login')">sign in</button>`;
    const so = document.getElementById('signOutBtn');
    const si = document.getElementById('signInBtn');
    if (so) so.style.display = 'none';
    if (si) si.style.display = 'block';
    return;
  }
  const name    = currentUser.name || currentUser.email || 'Player';
  const initial = name[0].toUpperCase();
  if (chip) chip.innerHTML = `
    <div class="user-avatar">${initial}</div>
    <span>${name.split(' ')[0]}</span>
    <button class="auth-link" onclick="doSignOut()" style="font-size:0.74rem;margin-left:2px">out</button>
  `;
  const so = document.getElementById('signOutBtn');
  const si = document.getElementById('signInBtn');
  if (so) so.style.display = 'block';
  if (si) si.style.display = 'none';
}

async function doSignOut() {
  await signOut(); // from auth.js — redirects to index.html
}

let _authMode = 'login';
function openAuth(mode) {
  _authMode = mode;
  _updateAuthMode();
  document.getElementById('authModal').style.display = 'flex';
}
function closeAuthModal() {
  document.getElementById('authModal').style.display = 'none';
  document.getElementById('authError').style.display = 'none';
}
function switchAuthMode() {
  _authMode = _authMode === 'login' ? 'register' : 'login';
  _updateAuthMode();
}
function _updateAuthMode() {
  const isL = _authMode === 'login';
  document.getElementById('authTitle').textContent      = isL ? 'sign in' : 'create account';
  document.getElementById('authSubmitBtn').textContent  = isL ? 'sign in' : 'create account';
  document.getElementById('authSwitchText').textContent = isL ? "don't have an account?" : 'already have one?';
  document.getElementById('authSwitchBtn').textContent  = isL ? 'register' : 'sign in';
  document.getElementById('nameGroup').style.display    = isL ? 'none' : 'block';
}
async function handleAuth(e) {
  e.preventDefault();
  const err = document.getElementById('authError');
  err.style.display = 'none';
  const email = document.getElementById('authEmail').value;
  const pass  = document.getElementById('authPassword').value;
  const name  = document.getElementById('authName').value;
  try {
    currentUser = _authMode === 'login'
      ? await signIn(email, pass)
      : await signUp(email, pass, name);
    closeAuthModal();
    updateUserUI();
    await loadStats();
    await loadHistory();
  } catch (ex) {
    err.textContent    = ex.message || 'something went wrong';
    err.style.display  = 'block';
  }
}

// ── Stats & history ──
async function loadStats() {
  const s = await dbGetStats();
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('statWins',   s.wins);
  set('statLosses', s.losses);
  const total = s.wins + s.losses;
  set('statRate', total ? Math.round(s.wins / total * 100) + '%' : '—');
}

async function loadHistory() {
  const games = await dbGetHistory(8);
  const list  = document.getElementById('historyList');
  if (!list) return;
  if (!games.length) {
    list.innerHTML = '<p style="color:var(--c-text-muted);font-size:0.82rem;padding:8px 0">no games yet</p>';
    return;
  }
  list.innerHTML = games.map(g => {
    const won  = g.result === 'win';
    const date = new Date(g.created_at).toLocaleDateString();
    return `<div class="history-item">
      <div class="history-result ${won ? 'win' : 'loss'}">${won ? 'W' : 'L'}</div>
      <div class="history-info">
        <div class="history-opponent">${g.opponent || 'AI'}</div>
        <div class="history-date">${date}</div>
      </div>
    </div>`;
  }).join('');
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
  if (state) renderAll();
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
