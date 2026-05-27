// ── Backgammon Board Renderer (Canvas 2D) ──
// Standard U-shape layout:
//   TOP:    13  14  15  16  17  18 | BAR | 19  20  21  22  23  24 | OFF
//   BOTTOM: 12  11  10   9   8   7 | BAR |  6   5   4   3   2   1 | OFF
// White moves 24→1 (counter-clockwise). Black moves 1→24 (clockwise).

// Polyfill ctx.roundRect for Safari < 15.4
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    const rad = Array.isArray(r) ? r[0] : r;
    this.beginPath();
    this.moveTo(x + rad, y);
    this.lineTo(x + w - rad, y);
    this.quadraticCurveTo(x + w, y, x + w, y + rad);
    this.lineTo(x + w, y + h - rad);
    this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    this.lineTo(x + rad, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - rad);
    this.lineTo(x, y + rad);
    this.quadraticCurveTo(x, y, x + rad, y);
    this.closePath();
    return this;
  };
}

const Renderer = (() => {
  const PAL = {
    board:        '#7a3e0c',
    boardEdge:    '#5c2e08',
    bar:          '#5c2e08',
    ptDark:       '#bc6c25',
    ptLight:      '#dda15e',
    offStrip:     '#6b3a0e',
    whiteBody0:   '#fff8e7',
    whiteBody1:   '#e8d4a8',
    whiteBorder:  '#c8a06a',
    blackBody0:   '#4a2800',
    blackBody1:   '#1a0800',
    blackBorder:  '#0a0400',
    selectedRing: 'rgba(255,240,180,0.95)',
    validDot:     'rgba(255,240,180,0.75)',
    validRing:    'rgba(255,240,180,0.80)',
    hintRing:     'rgba(255,200,80,0.90)',
    bearOffLabel: '#ffe090',
    barHit:       '#e05c00',
    label:        'rgba(255,240,200,0.55)',
  };

  let canvas, ctx;
  // Layout vars — recomputed in resize()
  let W, H, HALF_W, COL_W, BAR_W, OFF_W, BAR_X, OFF_X;
  let BOARD_TOP, BOARD_BOT, MID_Y, PT_H, R; // R = checker radius

  function init(el) {
    canvas = el;
    ctx    = el.getContext('2d');
    resize();
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr  = window.devicePixelRatio || 1;
    W = Math.max(rect.width,  200);
    H = Math.max(rect.height, 120);
    canvas.width  = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    _layout();
  }

  function _layout() {
    OFF_W  = Math.max(28, W * 0.062);
    BAR_W  = Math.max(20, W * 0.052);
    HALF_W = (W - OFF_W - BAR_W) / 2;
    COL_W  = HALF_W / 6;
    BAR_X  = HALF_W;               // bar starts here
    OFF_X  = HALF_W * 2 + BAR_W;   // off-strip starts here
    BOARD_TOP = H * 0.06;
    BOARD_BOT = H * 0.94;
    MID_Y     = (BOARD_TOP + BOARD_BOT) / 2;
    PT_H      = (BOARD_BOT - BOARD_TOP) * 0.44;
    R         = Math.min(COL_W * 0.43, PT_H / 5.4, 22);
  }

  // X-center of a point 1–24
  function px(p) {
    if (p >= 13 && p <= 18) return (p - 13 + 0.5) * COL_W;             // top-left
    if (p >= 7  && p <= 12) return (12 - p + 0.5) * COL_W;             // bottom-left
    if (p >= 19 && p <= 24) return BAR_X + BAR_W + (p - 19 + 0.5) * COL_W; // top-right
    if (p >= 1  && p <= 6)  return BAR_X + BAR_W + (6 - p + 0.5) * COL_W;  // bottom-right
    return 0;
  }

  // Whether a point is on the bottom half
  const isBot = p => p <= 12;

  // Y of the i-th checker on point p (0-indexed)
  function cy(p, i) {
    return isBot(p)
      ? BOARD_BOT - R - i * (R * 2 + 1.2)
      : BOARD_TOP + R + i * (R * 2 + 1.2);
  }

  // ── Drawing primitives ──
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function _drawTriangle(cx, bottom, color) {
    const baseY = bottom ? BOARD_BOT : BOARD_TOP;
    const tipY  = bottom ? BOARD_BOT - PT_H : BOARD_TOP + PT_H;
    const hw    = COL_W * 0.45;
    ctx.beginPath();
    ctx.moveTo(cx - hw, baseY);
    ctx.lineTo(cx + hw, baseY);
    ctx.lineTo(cx, tipY);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function _drawChecker(x, y, color, label) {
    const isW = color === 'white';
    // Drop shadow
    ctx.beginPath();
    ctx.arc(x, y + 2, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
    // Body gradient
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(x - R * 0.28, y - R * 0.28, R * 0.08, x, y, R);
    g.addColorStop(0, isW ? PAL.whiteBody0 : PAL.blackBody0);
    g.addColorStop(1, isW ? PAL.whiteBody1 : PAL.blackBody1);
    ctx.fillStyle = g;
    ctx.fill();
    // Outer ring
    ctx.beginPath();
    ctx.arc(x, y, R - 0.8, 0, Math.PI * 2);
    ctx.strokeStyle = isW ? PAL.whiteBorder : PAL.blackBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Inner ring
    ctx.beginPath();
    ctx.arc(x, y, R * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = isW ? 'rgba(180,130,60,0.4)' : 'rgba(255,160,40,0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Count label
    if (label && label > 1) {
      ctx.font = `bold ${Math.round(R * 0.72)}px Inter,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isW ? '#3d1f00' : '#fefae0';
      ctx.fillText(label, x, y + 0.5);
    }
  }

  function _drawBoard() {
    // Board background
    rr(0, 0, W, H, 12);
    ctx.fillStyle = PAL.board;
    ctx.fill();
    // Triangles
    for (let p = 1; p <= 24; p++) {
      const col = (p % 2 === 0) ? PAL.ptDark : PAL.ptLight;
      _drawTriangle(px(p), isBot(p), col);
    }
    // Top / bottom border strips
    ctx.fillStyle = PAL.boardEdge;
    ctx.fillRect(0, 0, W - OFF_W, BOARD_TOP);
    ctx.fillRect(0, BOARD_BOT, W - OFF_W, H - BOARD_BOT);
    // Bar
    ctx.fillStyle = PAL.bar;
    ctx.fillRect(BAR_X, BOARD_TOP, BAR_W, BOARD_BOT - BOARD_TOP);
    // Off strip
    rr(OFF_X, 0, OFF_W, H, [0, 12, 12, 0]);
    ctx.fillStyle = PAL.offStrip;
    ctx.fill();
    // Off divider line
    ctx.beginPath();
    ctx.moveTo(OFF_X, MID_Y);
    ctx.lineTo(W, MID_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function _drawLabels() {
    ctx.fillStyle = PAL.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fs = Math.max(9, Math.round(H * 0.025));
    ctx.font = `${fs}px Inter,sans-serif`;
    for (let p = 1; p <= 24; p++) {
      const x = px(p);
      const y = isBot(p) ? BOARD_BOT + (H - BOARD_BOT) / 2 : BOARD_TOP / 2;
      ctx.fillText(p, x, y);
    }
    // Off strip labels
    ctx.font = `${Math.max(8, fs - 1)}px Inter,sans-serif`;
    ctx.fillText('OFF', OFF_X + OFF_W / 2, BOARD_TOP * 0.5);
  }

  function _drawBarCheckers(state) {
    const bcx = BAR_X + BAR_W / 2;
    ['white', 'black'].forEach(color => {
      const n = state.bar[color];
      if (!n) return;
      // White bar checkers in top half of bar, Black in bottom half
      const baseY = color === 'white' ? MID_Y - R * 0.5 : MID_Y + R * 0.5;
      const dir   = color === 'white' ? -1 : 1;
      const show  = Math.min(n, 4);
      for (let i = 0; i < show; i++) {
        const y = baseY + dir * i * (R * 2 + 1);
        _drawChecker(bcx, y, color, i === 0 ? n : null);
        if (i === 0 && n > 1) break; // show first with count label
      }
    });
  }

  function _drawOffCheckers(state) {
    const ox   = OFF_X + OFF_W / 2;
    const bh   = (BOARD_BOT - BOARD_TOP - 8) / 15; // height per borne-off checker
    const oW   = OFF_W * 0.7;

    // White off — bottom half of off strip
    const wOff = state.off['white'];
    for (let i = 0; i < wOff; i++) {
      const y = BOARD_BOT - 4 - i * bh;
      ctx.fillStyle = '#e8d4a8';
      rr(ox - oW / 2, y - bh * 0.7, oW, bh * 0.65, 2);
      ctx.fill();
    }
    if (wOff > 0) {
      ctx.font = `bold ${Math.round(OFF_W * 0.28)}px Inter,sans-serif`;
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wOff, ox, BOARD_BOT - wOff * bh / 2 - 4);
    }

    // Black off — top half of off strip
    const bOff = state.off['black'];
    for (let i = 0; i < bOff; i++) {
      const y = BOARD_TOP + 4 + i * bh;
      ctx.fillStyle = '#2d1200';
      rr(ox - oW / 2, y, oW, bh * 0.65, 2);
      ctx.fill();
    }
    if (bOff > 0) {
      ctx.font = `bold ${Math.round(OFF_W * 0.28)}px Inter,sans-serif`;
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bOff, ox, BOARD_TOP + bOff * bh / 2 + 4);
    }
  }

  // ── Public render ──
  function render(state, selectedPt, validMoves, hints) {
    if (!ctx || !state) return;
    ctx.clearRect(0, 0, W, H);
    _drawBoard();
    _drawLabels();

    // Checkers on points
    for (let p = 1; p <= 24; p++) {
      const pt = state.points[p];
      if (!pt.color || pt.count === 0) continue;
      const x   = px(p);
      const vis = Math.min(pt.count, 5);
      for (let i = 0; i < vis; i++) {
        _drawChecker(x, cy(p, i), pt.color, i === vis - 1 && pt.count > 5 ? pt.count : null);
      }
    }

    // Hints: dashed ring around moveable checkers
    if (hints && hints.length) {
      const fromPts = [...new Set(hints.filter(m => m.from !== 'bar').map(m => m.from))];
      fromPts.forEach(p => {
        const x = px(p), y = cy(p, 0);
        ctx.beginPath();
        ctx.arc(x, y, R + 4, 0, Math.PI * 2);
        ctx.strokeStyle = PAL.hintRing;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      if (hints.some(m => m.from === 'bar')) {
        // Highlight bar area
        ctx.strokeStyle = PAL.hintRing;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(BAR_X + 2, BOARD_TOP + 2, BAR_W - 4, BOARD_BOT - BOARD_TOP - 4);
        ctx.setLineDash([]);
      }
    }

    // Selected checker highlight
    if (selectedPt !== null && selectedPt !== 'bar') {
      const x = px(selectedPt), y = cy(selectedPt, 0);
      ctx.beginPath();
      ctx.arc(x, y, R + 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = PAL.selectedRing;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (selectedPt === 'bar') {
      ctx.strokeStyle = PAL.selectedRing;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(BAR_X + 2, BOARD_TOP + 2, BAR_W - 4, BOARD_BOT - BOARD_TOP - 4);
    }

    // Valid move targets
    if (validMoves && validMoves.length) {
      const targets = [...new Set(validMoves.filter(m => m.to !== 'off').map(m => m.to))];
      targets.forEach(to => {
        const x = px(to);
        const hasChecker = !!(state.points[to]?.count);
        const y = cy(to, Math.max(0, state.points[to]?.count || 0));
        if (hasChecker) {
          ctx.beginPath();
          ctx.arc(x, y - (R * 2 + 1), R + 3, 0, Math.PI * 2);
          ctx.strokeStyle = PAL.validRing;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(x, cy(to, 0), R * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = PAL.validDot;
          ctx.fill();
        }
      });
      // Bear-off indicator in off strip
      if (validMoves.some(m => m.to === 'off')) {
        const oy = state.current === 'white' ? BOARD_BOT - 20 : BOARD_TOP + 20;
        ctx.font = `bold ${Math.round(OFF_W * 0.25)}px Inter,sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = PAL.bearOffLabel;
        ctx.fillText('▲ OFF', OFF_X + OFF_W / 2, oy);
        // Glow border
        ctx.strokeStyle = PAL.bearOffLabel;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(OFF_X + 3, BOARD_TOP + 3, OFF_W - 6, BOARD_BOT - BOARD_TOP - 6);
        ctx.setLineDash([]);
      }
    }

    _drawBarCheckers(state);
    _drawOffCheckers(state);
  }

  // ── Hit testing ──
  function getClickedPoint(mx, my) {
    // Off strip
    if (mx >= OFF_X) return 'off';
    // Bar
    if (mx >= BAR_X && mx <= BAR_X + BAR_W) return 'bar';
    // Points
    for (let p = 1; p <= 24; p++) {
      const x = px(p);
      if (Math.abs(mx - x) < COL_W * 0.5) {
        if (isBot(p) && my >= BOARD_BOT - PT_H && my <= BOARD_BOT) return p;
        if (!isBot(p) && my >= BOARD_TOP && my <= BOARD_TOP + PT_H) return p;
      }
    }
    return null;
  }

  return { init, resize, render, getClickedPoint };
})();

window.Renderer = Renderer;
