/**
 * CardRenderer.js
 * Procedurally draws all 108 UNO card faces and the card back
 * using HTML5 Canvas 2D API, then registers them as Phaser textures.
 */
const CardRenderer = {
  W: 90,
  H: 130,

  PALETTE: {
    red:    { main: '#E8392A', light: '#FF6B5B', dark: '#B22B1F', name: 'red' },
    yellow: { main: '#F5C518', light: '#FFE566', dark: '#C49A10', name: 'yellow' },
    green:  { main: '#1DA462', light: '#36D47A', dark: '#157A48', name: 'green' },
    blue:   { main: '#1A73E8', light: '#4DA3FF', dark: '#1258B8', name: 'blue' },
  },

  /** Entry point — call once in BootScene */
  createAllTextures(scene) {
    const colors = ['red', 'yellow', 'green', 'blue'];
    colors.forEach(color => {
      for (let n = 0; n <= 9; n++) this._numberCard(scene, color, n);
      ['skip', 'reverse', 'draw2'].forEach(a => this._actionCard(scene, color, a));
    });
    this._wildCard(scene, 'wild');
    this._wildCard(scene, 'wild4');
    this._cardBack(scene);
    console.log('[CardRenderer] All textures created.');
  },

  // ── Helpers ───────────────────────────────────────────────────────────────

  _canvas() {
    const c = document.createElement('canvas');
    c.width = this.W; c.height = this.H;
    return c;
  },

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y,     x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x,     y + h, r);
    ctx.arcTo(x,     y + h, x,     y,     r);
    ctx.arcTo(x,     y,     x + w, y,     r);
    ctx.closePath();
  },

  /** Draw the colored card background with gradient + inner oval */
  _base(ctx, color) {
    const p = this.PALETTE[color];
    const [W, H] = [this.W, this.H];

    // Drop shadow
    ctx.shadowColor   = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur    = 12;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0,   p.light);
    bg.addColorStop(0.5, p.main);
    bg.addColorStop(1,   p.dark);
    this._roundRect(ctx, 3, 3, W - 6, H - 6, 10);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.shadowColor = 'transparent';

    // White border
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth   = 2.5;
    this._roundRect(ctx, 3, 3, W - 6, H - 6, 10);
    ctx.stroke();

    // Inner oval (dark colour layer that cards traditionally have)
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.18);
    // Outer glow ring of oval
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dark oval core
    ctx.fillStyle = p.dark;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  /** Small corner labels top-left + bottom-right (rotated 180°) */
  _corners(ctx, text, color = 'white') {
    const [W, H] = [this.W, this.H];
    ctx.save();
    ctx.font         = 'bold 13px Arial, sans-serif';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';

    // Shadow pass
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillText(text, 15, 18);
    // Main pass
    ctx.fillStyle = color;
    ctx.fillText(text, 14, 17);

    // Bottom-right (rotated)
    ctx.translate(W - 14, H - 17);
    ctx.rotate(Math.PI);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillText(text, 1, 1);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  },

  /** Large centre text with drop shadow */
  _centerText(ctx, text, size, color = 'white') {
    const [W, H] = [this.W, this.H];
    ctx.save();
    ctx.font         = `900 ${size}px 'Arial Black', Arial, sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'rgba(0,0,0,0.3)';
    ctx.fillText(text, W / 2 + 2, H / 2 + 3);
    ctx.fillStyle    = color;
    ctx.fillText(text, W / 2,     H / 2);
    ctx.restore();
  },

  // ── Card Types ────────────────────────────────────────────────────────────

  _numberCard(scene, color, n) {
    const canvas = this._canvas();
    const ctx    = canvas.getContext('2d');
    this._base(ctx, color);
    this._centerText(ctx, String(n), 50);
    this._corners(ctx, String(n));
    scene.textures.addCanvas(`${color}_${n}`, canvas);
  },

  _actionCard(scene, color, action) {
    const canvas = this._canvas();
    const ctx    = canvas.getContext('2d');
    this._base(ctx, color);

    const [W, H] = [this.W, this.H];
    const cx = W / 2, cy = H / 2;
    const p  = this.PALETTE[color];

    ctx.lineCap  = 'round';
    ctx.lineJoin = 'round';

    if (action === 'skip') {
      // Circle with diagonal strike
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth   = 6;
      ctx.beginPath(); ctx.arc(cx + 1, cy + 2, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 14, cy - 14 + 2); ctx.lineTo(cx + 14, cy + 14 + 2); ctx.stroke();

      ctx.strokeStyle = 'white';
      ctx.lineWidth   = 5;
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 14, cy - 14); ctx.lineTo(cx + 14, cy + 14); ctx.stroke();

      this._corners(ctx, '⊘');

    } else if (action === 'reverse') {
      // Two circular arrows
      const drawArc = (flip) => {
        const oy = flip ? -10 : 10;
        const dir = flip ? false : true;
        ctx.beginPath();
        ctx.arc(cx, cy + oy, 16, 0, Math.PI, dir);
        ctx.stroke();
        // Arrowhead
        const ex = flip ? cx + 16 : cx - 16;
        const ey = cy + oy;
        const angle = flip ? -Math.PI / 4 : (Math.PI + Math.PI / 4);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-6, -6); ctx.moveTo(0, 0); ctx.lineTo(6, -6);
        ctx.stroke();
        ctx.restore();
      };
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 5.5;
      ctx.save(); ctx.translate(1, 2); drawArc(false); drawArc(true); ctx.restore();
      ctx.strokeStyle = 'white'; ctx.lineWidth = 4.5;
      drawArc(false); drawArc(true);
      this._corners(ctx, '↺');

    } else if (action === 'draw2') {
      // Two overlapping mini cards
      const miniCard = (ox, oy) => {
        const mw = 22, mh = 30;
        this._roundRect(ctx, cx + ox - mw / 2, cy + oy - mh / 2, mw, mh, 3);
        ctx.fillStyle   = 'white';
        ctx.fill();
        ctx.strokeStyle = p.dark;
        ctx.lineWidth   = 1.5;
        ctx.stroke();
        // "+2" inside
        ctx.fillStyle    = p.main;
        ctx.font         = 'bold 9px Arial';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+2', cx + ox, cy + oy);
      };
      miniCard(-8, -6);
      miniCard(2,  4);
      this._corners(ctx, '+2');
    }

    scene.textures.addCanvas(`${color}_${action}`, canvas);
  },

  _wildCard(scene, type) {
    const canvas = this._canvas();
    const ctx    = canvas.getContext('2d');
    const [W, H] = [this.W, this.H];
    const cx = W / 2, cy = H / 2 - 6;

    // Dark card base
    ctx.shadowColor   = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur    = 12;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;
    this._roundRect(ctx, 3, 3, W - 6, H - 6, 10);
    ctx.fillStyle = '#12102a';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth   = 2.5;
    this._roundRect(ctx, 3, 3, W - 6, H - 6, 10);
    ctx.stroke();

    // 4-colour pie
    const R = 28;
    const wedgeColors = ['#E8392A', '#F5C518', '#1DA462', '#1A73E8'];
    wedgeColors.forEach((c, i) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, (-Math.PI / 2) + i * (Math.PI / 2), (-Math.PI / 2) + (i + 1) * (Math.PI / 2));
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
    });

    // White divider lines
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth   = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    [0, 1, 2, 3].forEach(i => {
      const angle = (-Math.PI / 2) + i * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * R, cy + Math.sin(angle) * R);
      ctx.stroke();
    });

    // Centre dot
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#12102a';
    ctx.fill();

    // Corner labels
    const lbl = type === 'wild4' ? '+4' : 'W';
    ctx.save();
    ctx.font         = 'bold 11px Arial, sans-serif';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'white';
    ctx.fillText(lbl, 14, 17);
    ctx.translate(W - 14, H - 17);
    ctx.rotate(Math.PI);
    ctx.fillText(lbl, 0, 0);
    ctx.restore();

    // Bottom label
    ctx.save();
    ctx.font      = 'bold 8.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(type === 'wild4' ? 'WILD +4' : 'WILD', cx, cy + R + 13);
    ctx.restore();

    const key = type === 'wild4' ? 'wild4' : 'wild';
    scene.textures.addCanvas(key, canvas);
  },

  _cardBack(scene) {
    const canvas = this._canvas();
    const ctx    = canvas.getContext('2d');
    const [W, H] = [this.W, this.H];

    // Red gradient
    ctx.shadowColor   = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur    = 12;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#c0392b');
    bg.addColorStop(1, '#7b241c');
    this._roundRect(ctx, 3, 3, W - 6, H - 6, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth   = 2.5;
    this._roundRect(ctx, 3, 3, W - 6, H - 6, 10);
    ctx.stroke();

    // Inner border
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth   = 1;
    this._roundRect(ctx, 10, 10, W - 20, H - 20, 7);
    ctx.stroke();

    // UNO text
    ctx.save();
    ctx.font         = '900 26px "Arial Black", Arial, sans-serif';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle  = 'rgba(0,0,0,0.55)';
    ctx.lineWidth    = 3;
    ctx.strokeText('UNO', W / 2, H / 2);
    ctx.fillStyle    = '#F5C518';
    ctx.fillText('UNO', W / 2, H / 2);
    ctx.restore();

    scene.textures.addCanvas('card_back', canvas);
  },
};
