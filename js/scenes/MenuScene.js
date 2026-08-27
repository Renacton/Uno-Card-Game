/**
 * MenuScene.js
 * Animated main menu with floating cards, player count selector, and Play button.
 */
class MenuScene extends Phaser.Scene {
  constructor() { super({ key: 'Menu' }); }

  create() {
    const { width: W, height: H } = this.scale;

    this._selectedPlayers = 2; // default

    this._drawBackground(W, H);
    this._drawFloatingCards(W, H);
    this._drawTitle(W, H);
    this._drawPlayerPicker(W, H);
    this._drawPlayButton(W, H);
    this._drawCredits(W, H);
  }

  // ── Background ─────────────────────────────────────────────────────────────

  _drawBackground(W, H) {
    // Deep dark base
    this.add.rectangle(W / 2, H / 2, W, H, 0x0b0820);

    // Radial purple glow
    const gfx = this.add.graphics();
    gfx.fillGradientStyle(0x3b0764, 0x3b0764, 0x0b0820, 0x0b0820, 0.45, 0.45, 0, 0);
    gfx.fillRect(0, 0, W, H);

    // Table oval
    const tableGfx = this.add.graphics();
    tableGfx.fillStyle(0x1a4731, 0.35);
    tableGfx.fillEllipse(W / 2, H / 2 + 60, 650, 330);
    tableGfx.lineStyle(2, 0x2d7a52, 0.4);
    tableGfx.strokeEllipse(W / 2, H / 2 + 60, 650, 330);
  }

  // ── Floating background cards ──────────────────────────────────────────────

  _drawFloatingCards(W, H) {
    const cardKeys = ['red_7','blue_3','green_skip','yellow_reverse','wild','red_draw2',
                      'blue_9','green_5','yellow_draw2','wild4','red_1','blue_reverse'];
    const count = Math.min(cardKeys.length, 12);

    for (let i = 0; i < count; i++) {
      const x   = Phaser.Math.Between(50, W - 50);
      const y   = Phaser.Math.Between(20, H - 20);
      const rot = Phaser.Math.FloatBetween(-0.6, 0.6);
      const sc  = Phaser.Math.FloatBetween(0.55, 0.85);
      const key = cardKeys[i % cardKeys.length];

      const card = this.add.image(x, y, key)
        .setScale(sc)
        .setRotation(rot)
        .setAlpha(0.18 + Math.random() * 0.12)
        .setDepth(0);

      // Gentle float tween
      this.tweens.add({
        targets:  card,
        y:        y + Phaser.Math.Between(-22, 22),
        rotation: rot + Phaser.Math.FloatBetween(-0.15, 0.15),
        duration: Phaser.Math.Between(3000, 6000),
        yoyo:     true,
        repeat:   -1,
        ease:     'Sine.easeInOut',
        delay:    Phaser.Math.Between(0, 2000),
      });
    }
  }

  // ── Title ──────────────────────────────────────────────────────────────────

  _drawTitle(W, H) {
    const cy = H * 0.22;

    // Glow behind title
    const glowGfx = this.add.graphics().setDepth(1);
    glowGfx.fillStyle(0xf5c518, 0.07);
    glowGfx.fillEllipse(W / 2, cy, 450, 120);

    // UNO
    const title = this.add.text(W / 2, cy, 'UNO', {
      fontFamily: "'Arial Black', Arial, sans-serif",
      fontSize:   '110px',
      fontStyle:  'bold',
      color:      '#F5C518',
      stroke:     '#E8392A',
      strokeThickness: 14,
      shadow: { offsetX: 4, offsetY: 6, color: '#000', blur: 16, fill: true },
    }).setOrigin(0.5).setDepth(2);

    // Pulse title
    this.tweens.add({
      targets:  title,
      scaleX:   1.04,
      scaleY:   1.04,
      duration: 1100,
      yoyo:     true,
      repeat:   -1,
      ease:     'Sine.easeInOut',
    });

    // Subtitle
    this.add.text(W / 2, cy + 72, 'THE CLASSIC CARD GAME', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '16px',
      fontStyle:  'bold',
      color:      'rgba(237,232,255,0.55)',
      letterSpacing: 6,
    }).setOrigin(0.5).setDepth(2);
  }

  // ── Player count picker ────────────────────────────────────────────────────

  _drawPlayerPicker(W, H) {
    const cy = H * 0.53;
    const gfx = this.add.graphics().setDepth(2);

    // Panel background
    gfx.fillStyle(0xffffff, 0.04);
    gfx.fillRoundedRect(W / 2 - 220, cy - 58, 440, 116, 18);
    gfx.lineStyle(1.5, 0xffffff, 0.12);
    gfx.strokeRoundedRect(W / 2 - 220, cy - 58, 440, 116, 18);

    this.add.text(W / 2, cy - 36, 'NUMBER OF OPPONENTS', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '12px',
      fontStyle:  'bold',
      color:      'rgba(237,232,255,0.5)',
      letterSpacing: 4,
    }).setOrigin(0.5).setDepth(3);

    // Buttons: 1, 2, 3 opponents (= 2, 3, 4 total players)
    this._pickerBtns = [];
    [1, 2, 3].forEach((opponents, idx) => {
      const bx = W / 2 - 100 + idx * 100;
      const by = cy + 12;

      const btnBg = this.add.graphics().setDepth(3);
      const btnTxt = this.add.text(bx, by, String(opponents), {
        fontFamily: "'Nunito', Arial, sans-serif",
        fontSize:   '30px',
        fontStyle:  'bold',
        color:      '#ede8ff',
      }).setOrigin(0.5).setDepth(4);

      this._pickerBtns.push({ bg: btnBg, txt: btnTxt, opponents });
      this._drawPickerBtn(btnBg, bx, by, opponents === 1); // default: 1 opponent
    });

    // Hit areas
    [1, 2, 3].forEach((opponents, idx) => {
      const bx = W / 2 - 100 + idx * 100;
      const by = cy + 12;
      const zone = this.add.zone(bx, by, 80, 56).setInteractive().setDepth(5);
      zone.on('pointerdown', () => {
        SoundManager.unlock();
        SoundManager.playButtonClick();
        this._selectedPlayers = opponents + 1;
        this._pickerBtns.forEach((b, i) => {
          this._drawPickerBtn(b.bg, W / 2 - 100 + i * 100, by, i === idx);
        });
      });
      zone.on('pointerover', () => this.input.setDefaultCursor('pointer'));
      zone.on('pointerout',  () => this.input.setDefaultCursor('default'));
    });
  }

  _drawPickerBtn(gfx, x, y, selected) {
    gfx.clear();
    if (selected) {
      gfx.fillStyle(0xa855f7, 0.85);
      gfx.fillRoundedRect(x - 32, y - 26, 64, 52, 14);
      gfx.lineStyle(2, 0xd8b4fe, 0.9);
      gfx.strokeRoundedRect(x - 32, y - 26, 64, 52, 14);
    } else {
      gfx.fillStyle(0xffffff, 0.06);
      gfx.fillRoundedRect(x - 32, y - 26, 64, 52, 14);
      gfx.lineStyle(1.5, 0xffffff, 0.15);
      gfx.strokeRoundedRect(x - 32, y - 26, 64, 52, 14);
    }
  }

  // ── Play button ────────────────────────────────────────────────────────────

  _drawPlayButton(W, H) {
    const cy = H * 0.74;
    const bw = 220, bh = 62;

    // Glow layer
    const glowGfx = this.add.graphics().setDepth(3);
    glowGfx.fillStyle(0xa855f7, 0.22);
    glowGfx.fillRoundedRect(W / 2 - bw / 2 - 10, cy - bh / 2 - 10, bw + 20, bh + 20, 40);

    // Button bg
    const btnGfx = this.add.graphics().setDepth(4);
    this._drawPlayBtnBg(btnGfx, W / 2, cy, bw, bh, false);

    const btnTxt = this.add.text(W / 2, cy, '▶  PLAY', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '26px',
      fontStyle:  'bold',
      color:      '#ffffff',
      letterSpacing: 3,
    }).setOrigin(0.5).setDepth(5);

    // Zone
    const zone = this.add.zone(W / 2, cy, bw, bh).setInteractive().setDepth(6);
    zone.on('pointerover', () => {
      this._drawPlayBtnBg(btnGfx, W / 2, cy, bw, bh, true);
      this.input.setDefaultCursor('pointer');
      this.tweens.add({ targets: [btnGfx, btnTxt], scaleX: 1.04, scaleY: 1.04, duration: 150, ease: 'Back.Out' });
    });
    zone.on('pointerout', () => {
      this._drawPlayBtnBg(btnGfx, W / 2, cy, bw, bh, false);
      this.input.setDefaultCursor('default');
      this.tweens.add({ targets: [btnGfx, btnTxt], scaleX: 1, scaleY: 1, duration: 150 });
    });
    zone.on('pointerdown', () => {
      SoundManager.unlock();
      SoundManager.playButtonClick();
      this.cameras.main.fadeOut(350, 11, 8, 32);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('Game', { numPlayers: this._selectedPlayers });
      });
    });

    // Idle glow pulse
    this.tweens.add({
      targets:  glowGfx,
      alpha:    0.45,
      duration: 1200,
      yoyo:     true,
      repeat:   -1,
      ease:     'Sine.easeInOut',
    });
  }

  _drawPlayBtnBg(gfx, cx, cy, w, h, hover) {
    gfx.clear();
    if (hover) {
      gfx.fillGradientStyle(0xc084fc, 0xa855f7, 0x9333ea, 0x7c3aed, 1);
    } else {
      gfx.fillGradientStyle(0xa855f7, 0x7c3aed, 0x6d28d9, 0x5b21b6, 1);
    }
    gfx.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 31);
    gfx.lineStyle(2, 0xd8b4fe, hover ? 0.9 : 0.5);
    gfx.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 31);
  }

  // ── Credits ────────────────────────────────────────────────────────────────

  _drawCredits(W, H) {
    this.add.text(W / 2, H - 22, 'Built with Phaser 3 · HTML · CSS · JS', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '12px',
      color:      'rgba(237,232,255,0.25)',
    }).setOrigin(0.5).setDepth(2);
  }
}
