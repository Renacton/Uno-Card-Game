/**
 * GameScene.js
 * Core gameplay scene. Handles rendering, animations, input, AI turns,
 * DOM overlay integration, and win detection.
 *
 * Layout (1024 × 640 canvas):
 *   Human hand  → arc at bottom  (y ~720, radius 420)
 *   AI top      → row at y ≈ 55
 *   AI left     → column at x ≈ 55  (3–4 player only)
 *   AI right    → column at x ≈ 969 (4 player only)
 *   Draw pile   → (360, 318)
 *   Discard     → (560, 318) — shifted centre-ish
 */
class GameScene extends Phaser.Scene {

  constructor() { super({ key: 'Game' }); }

  // ─────────────────────────────────────────────────────────────────────────
  //  Lifecycle
  // ─────────────────────────────────────────────────────────────────────────

  init(data) {
    this._numPlayers        = data.numPlayers || 2;
    this._locked            = false;
    this._animating         = false;
    this._unoTimer          = null;
    this._toastTimer        = null;
    this._pendingDraw       = 0;
    this._awaitingColor     = false;
    this._pendingColorCallback = null;
    // AbortController for DOM event cleanup on restart
    if (this._domAbort) this._domAbort.abort();
    this._domAbort = new AbortController();
  }

  create() {
    const { width: W, height: H } = this.scale;
    this.W = W; this.H = H;

    // Card sprite arrays per player  [playerIdx][cardIdx] = Phaser.Image
    this._cardSprites = [];

    // Persistent display objects
    this._drawPileSprite    = null;
    this._discardPileSprite = null;
    this._drawPileCount     = null;
    this._turnHighlight     = null;
    this._directionArrow    = null;
    this._colorIndicator    = null;

    // Player label texts
    this._playerLabels = [];

    // Build state
    GameState.init(this._numPlayers);

    // Render
    this._drawBackground();
    this._drawTable();
    this._drawCenterArea();
    this._buildPlayerAreas();
    this._buildHUD();
    this._bindDOMEvents();

    // Deal with animation
    this.cameras.main.fadeIn(400, 11, 8, 32);
    this.time.delayedCall(200, () => this._dealCards());
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Background / Layout
  // ─────────────────────────────────────────────────────────────────────────

  _drawBackground() {
    const { W, H } = this;
    this.add.rectangle(W / 2, H / 2, W, H, 0x0b0820);
    const gfx = this.add.graphics();
    gfx.fillGradientStyle(0x2d0f5e, 0x1a0840, 0x0b0820, 0x0d0b22, 0.5, 0.5, 0, 0);
    gfx.fillRect(0, 0, W, H);

    // Particle stars
    for (let i = 0; i < 70; i++) {
      const sx = Phaser.Math.Between(0, W);
      const sy = Phaser.Math.Between(0, H);
      const sa = Phaser.Math.FloatBetween(0.1, 0.7);
      const ss = Phaser.Math.FloatBetween(1, 3);
      const star = this.add.circle(sx, sy, ss / 2, 0xffffff, sa).setDepth(0);
      this.tweens.add({
        targets:  star,
        alpha:    sa * 0.3,
        duration: Phaser.Math.Between(1500, 4000),
        yoyo:     true, repeat: -1, ease: 'Sine.easeInOut',
        delay:    Phaser.Math.Between(0, 2000),
      });
    }
  }

  _drawTable() {
    const { W, H } = this;
    const gfx = this.add.graphics().setDepth(1);

    // Felt oval
    gfx.fillStyle(0x14532d, 0.7);
    gfx.fillEllipse(W / 2, H / 2 - 10, 750, 410);

    // Oval border glow rings
    gfx.lineStyle(3, 0x166534, 0.6);
    gfx.strokeEllipse(W / 2, H / 2 - 10, 750, 410);
    gfx.lineStyle(1, 0x4ade80, 0.12);
    gfx.strokeEllipse(W / 2, H / 2 - 10, 730, 390);
  }

  _drawCenterArea() {
    const { W, H } = this;
    const cx = W / 2;
    const cy = H / 2 - 10;
    const drawX  = cx - 115;
    const discX  = cx + 105;

    // Draw pile label
    this.add.text(drawX, cy - 100, 'DRAW PILE', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '11px', fontStyle: 'bold',
      color:      'rgba(237,232,255,0.45)',
      letterSpacing: 3,
    }).setOrigin(0.5).setDepth(3);

    // Draw pile card back
    this._drawPileSprite = this.add.image(drawX, cy - 5, 'card_back')
      .setScale(1.15).setDepth(3).setInteractive({ useHandCursor: true });
    this._drawPileSprite.on('pointerdown', () => this._onHumanDrawCard());
    this._drawPileSprite.on('pointerover', () => this._hoverCard(this._drawPileSprite, true));
    this._drawPileSprite.on('pointerout',  () => this._hoverCard(this._drawPileSprite, false));

    // Stack effect — extra card behind draw pile
    this.add.image(drawX + 3, cy - 2, 'card_back').setScale(1.15).setDepth(2).setAlpha(0.6);
    this.add.image(drawX + 6, cy + 1, 'card_back').setScale(1.15).setDepth(1).setAlpha(0.35);

    // Draw pile count
    this._drawPileCount = this.add.text(drawX, cy + 90, '', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '14px', fontStyle: 'bold',
      color:      'rgba(237,232,255,0.6)',
    }).setOrigin(0.5).setDepth(4);

    // Discard pile label
    this.add.text(discX, cy - 100, 'DISCARD', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '11px', fontStyle: 'bold',
      color:      'rgba(237,232,255,0.45)',
      letterSpacing: 3,
    }).setOrigin(0.5).setDepth(3);

    // Discard pile slot (ghost)
    const slotGfx = this.add.graphics().setDepth(2);
    slotGfx.lineStyle(2, 0xffffff, 0.12);
    slotGfx.strokeRoundedRect(discX - 48, cy - 5 - 70, 96, 140, 12);

    // Discard sprite (top card, updated dynamically)
    this._discardPileSprite = this.add.image(discX, cy - 5, 'card_back')
      .setScale(1.15).setDepth(3).setVisible(false);

    // Direction arrow & colour indicator (below discard)
    this._directionArrow = this.add.text(cx, cy + 92, '⟳', {
      fontFamily: 'Arial, sans-serif',
      fontSize:   '26px',
      color:      'rgba(237,232,255,0.5)',
    }).setOrigin(0.5).setDepth(3);

    this._colorIndicator = this.add.graphics().setDepth(3);

    // Turn highlight ring around table
    this._turnHighlight = this.add.graphics().setDepth(4);

    // Store positions
    this._drawX  = drawX;
    this._discX  = discX;
    this._centerY = cy;
  }

  _buildPlayerAreas() {
    for (let i = 0; i < this._numPlayers; i++) {
      this._cardSprites.push([]);
      this._playerLabels.push(null);
    }
    this._buildPlayerLabels();
  }

  _buildPlayerLabels() {
    const { W, H } = this;
    const positions = this._getPlayerLabelPositions();
    positions.forEach((pos, i) => {
      if (i >= this._numPlayers) return;
      const player = GameState.players[i];
      const lbl = this.add.text(pos.x, pos.y, player.name, {
        fontFamily: "'Nunito', Arial, sans-serif",
        fontSize:   '14px', fontStyle: 'bold',
        color:      i === 0 ? '#c084fc' : 'rgba(237,232,255,0.55)',
        stroke:     '#000', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(6);
      this._playerLabels[i] = lbl;
    });
  }

  _getPlayerLabelPositions() {
    const { W, H } = this;
    // Positions for up to 4 players: [human, top-AI, left-AI, right-AI]
    return [
      { x: W / 2, y: H - 18 },        // human — bottom
      { x: W / 2, y: 18 },            // AI 1 — top
      { x: 54,    y: H / 2 - 10 },    // AI 2 — left
      { x: W - 54, y: H / 2 - 10 },   // AI 3 — right
    ];
  }

  _buildHUD() {
    const { W, H } = this;

    // UNO button
    this._unoBtnGfx = this.add.graphics().setDepth(10);
    this._unoBtnTxt = this.add.text(W - 72, H - 58, 'UNO!', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '16px', fontStyle: 'bold',
      color:      '#F5C518',
      stroke:     '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(11);
    this._drawUnoBtn(false);

    const unoZone = this.add.zone(W - 72, H - 58, 100, 46).setInteractive().setDepth(12);
    unoZone.on('pointerdown', () => this._onUnoButton());
    unoZone.on('pointerover', () => { this.input.setDefaultCursor('pointer'); });
    unoZone.on('pointerout',  () => { this.input.setDefaultCursor('default'); });

    // Card count text per player (updated dynamically)
    this._handCountTexts = [];
    for (let i = 0; i < this._numPlayers; i++) {
      const pos = this._getPlayerLabelPositions()[i];
      const txt = this.add.text(pos.x, pos.y + 16, '7 cards', {
        fontFamily: "'Nunito', Arial, sans-serif",
        fontSize:   '11px',
        color:      'rgba(237,232,255,0.4)',
        stroke:     '#000', strokeThickness: 2,
      }).setOrigin(0.5).setDepth(6);
      this._handCountTexts.push(txt);
    }

    // Main menu button
    const menuGfx = this.add.graphics().setDepth(10);
    menuGfx.fillStyle(0xffffff, 0.05);
    menuGfx.fillRoundedRect(10, 10, 90, 34, 8);
    menuGfx.lineStyle(1, 0xffffff, 0.15);
    menuGfx.strokeRoundedRect(10, 10, 90, 34, 8);
    const menuTxt = this.add.text(55, 27, '← Menu', {
      fontFamily: "'Nunito', Arial, sans-serif",
      fontSize:   '13px', color: 'rgba(237,232,255,0.55)',
    }).setOrigin(0.5).setDepth(11);
    const menuZone = this.add.zone(55, 27, 90, 34).setInteractive().setDepth(12);
    menuZone.on('pointerdown', () => {
      this._hideDOMOverlays();
      this.cameras.main.fadeOut(300, 11, 8, 32);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    });
    menuZone.on('pointerover', () => { menuTxt.setColor('#ede8ff'); this.input.setDefaultCursor('pointer'); });
    menuZone.on('pointerout',  () => { menuTxt.setColor('rgba(237,232,255,0.55)'); this.input.setDefaultCursor('default'); });
  }

  _drawUnoBtn(highlight) {
    const { W, H } = this;
    this._unoBtnGfx.clear();
    if (highlight) {
      this._unoBtnGfx.fillStyle(0xf5c518, 0.2);
      this._unoBtnGfx.fillRoundedRect(W - 122, H - 81, 100, 46, 23);
      this._unoBtnGfx.lineStyle(2, 0xf5c518, 0.9);
      this._unoBtnGfx.strokeRoundedRect(W - 122, H - 81, 100, 46, 23);
    } else {
      this._unoBtnGfx.fillStyle(0xffffff, 0.05);
      this._unoBtnGfx.fillRoundedRect(W - 122, H - 81, 100, 46, 23);
      this._unoBtnGfx.lineStyle(1.5, 0xffffff, 0.18);
      this._unoBtnGfx.strokeRoundedRect(W - 122, H - 81, 100, 46, 23);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  DOM Event Bindings
  // ─────────────────────────────────────────────────────────────────────────

  _bindDOMEvents() {
    const sig = this._domAbort.signal;

    // Color picker buttons
    document.querySelectorAll('.color-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const color = btn.dataset.color;
        document.getElementById('color-picker').classList.add('hidden');
        this._awaitingColor = false;
        if (this._pendingColorCallback) {
          this._pendingColorCallback(color);
          this._pendingColorCallback = null;
        }
      }, { signal: sig });
    });

    // Win screen
    document.getElementById('play-again-btn').addEventListener('click', () => {
      this._hideDOMOverlays();
      this.scene.restart({ numPlayers: this._numPlayers });
    }, { signal: sig });

    document.getElementById('main-menu-btn').addEventListener('click', () => {
      this._hideDOMOverlays();
      this.cameras.main.fadeOut(300, 11, 8, 32);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
    }, { signal: sig });
  }

  _hideDOMOverlays() {
    document.getElementById('color-picker').classList.add('hidden');
    document.getElementById('win-screen').classList.add('hidden');
    document.getElementById('uno-banner').classList.add('hidden');
    document.getElementById('toast').classList.add('hidden');
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Deal Animation
  // ─────────────────────────────────────────────────────────────────────────

  _dealCards() {
    SoundManager.playShuffle();
    const targets = this._getAllDealTargets();
    let delay = 0;

    // Deal 7 cards to each player (one at a time)
    for (let round = 0; round < 7; round++) {
      for (let p = 0; p < this._numPlayers; p++) {
        const card     = GameState.players[p].hand[round];
        const finalPos = this._getCardTargetPosition(p, round, GameState.players[p].hand.length);
        const isHuman  = p === 0;
        const textureKey = isHuman ? card.key : 'card_back';

        const sprite = this.add.image(this.W / 2, this.H / 2 - 20, textureKey)
          .setScale(1.1).setDepth(5 + round).setAlpha(0);

        this._cardSprites[p].push(sprite);

        this.time.delayedCall(delay, () => {
          SoundManager.playCardDraw();
          this.tweens.add({
            targets:  sprite,
            x: finalPos.x, y: finalPos.y,
            angle:    finalPos.angle || 0,
            alpha:    1,
            duration: 280,
            ease:     'Back.Out',
          });
        });
        delay += 60;
      }
    }

    // Place first discard card after deal
    this.time.delayedCall(delay + 200, () => {
      this._updateDiscardDisplay();
      this._updateDrawPileCount();
      this._repositionAllHands();
      this._updateHUD();
      this.time.delayedCall(400, () => this._startTurn());
    });
  }

  _getAllDealTargets() { return []; }  // unused — kept for structure

  // ─────────────────────────────────────────────────────────────────────────
  //  Turn Management
  // ─────────────────────────────────────────────────────────────────────────

  _startTurn() {
    if (GameState.gameOver) return;
    const p = GameState.currentPlayerIdx;
    this._updateTurnHighlight(p);
    this._updateDirectionArrow();
    this._updateHUD();
    this._updateColorIndicator();
    this._drawUnoBtn(p === 0 && GameState.players[0].hand.length === 1);

    if (GameState.players[p].isHuman) {
      this._enableHumanInput();
    } else {
      this._locked = true;
      const thinkDelay = Phaser.Math.Between(900, 1600);
      this.time.delayedCall(thinkDelay, () => this._doAITurn(p));
    }
  }

  _enableHumanInput() {
    this._locked = false;
    const top   = GameState.getTopCard();
    const color = GameState.currentColor;
    const hand  = GameState.players[0].hand;

    this._cardSprites[0].forEach((sprite, idx) => {
      const card = hand[idx];
      if (!card) return;

      sprite.setInteractive({ useHandCursor: true });
      sprite.removeAllListeners('pointerdown');
      sprite.removeAllListeners('pointerover');
      sprite.removeAllListeners('pointerout');

      const canPlay = Rules.canPlay(card, top, color);

      sprite.on('pointerover', () => {
        this._hoverCard(sprite, true, canPlay);
        this.input.setDefaultCursor('pointer');
      });
      sprite.on('pointerout', () => {
        this._hoverCard(sprite, false);
        this.input.setDefaultCursor('default');
      });
      sprite.on('pointerdown', () => {
        if (this._locked) return;
        this._onHumanPlayCard(card, sprite, idx);
      });
    });
  }

  _disableHumanInput() {
    this._locked = true;
    this._cardSprites[0].forEach(sprite => {
      sprite.disableInteractive();
      sprite.removeAllListeners('pointerdown');
      sprite.removeAllListeners('pointerover');
      sprite.removeAllListeners('pointerout');
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Human Actions
  // ─────────────────────────────────────────────────────────────────────────

  _onHumanPlayCard(card, sprite, cardIdx) {
    if (this._locked) return;
    const top   = GameState.getTopCard();
    const color = GameState.currentColor;

    if (!Rules.canPlay(card, top, color)) {
      this._shakeCard(sprite);
      this._showToast("Can't play that card!", 1400);
      SoundManager.playError();
      return;
    }

    this._locked = true;
    this._disableHumanInput();

    if (Rules.isWild(card)) {
      // Show colour picker, then play
      this._pickColor(chosenColor => {
        this._executePlay(0, card, sprite, chosenColor);
      });
    } else {
      this._executePlay(0, card, sprite, null);
    }
  }

  _onHumanDrawCard() {
    if (this._locked) return;
    if (GameState.currentPlayerIdx !== 0) return;

    this._locked = true;
    this._disableHumanInput();

    const drawnCard = GameState.drawOneCard(0);
    if (!drawnCard) {
      this._locked = false;
      this._enableHumanInput();
      return;
    }

    SoundManager.playCardDraw();
    const hand   = GameState.players[0].hand;
    const newIdx = hand.length - 1;

    // Create sprite at draw pile, animate to hand
    const sprite = this.add.image(this._drawX, this._centerY - 5, drawnCard.key)
      .setScale(1.1).setDepth(20);
    this._cardSprites[0].push(sprite);

    const targetPos = this._getCardTargetPosition(0, newIdx, hand.length);
    this._updateDrawPileCount();

    this.tweens.add({
      targets:  sprite,
      x: targetPos.x, y: targetPos.y,
      angle: targetPos.angle || 0,
      duration: 380, ease: 'Back.Out',
      onComplete: () => {
        this._repositionHand(0);
        this._updateHUD();

        // Check if drawn card is playable
        const top   = GameState.getTopCard();
        const color = GameState.currentColor;
        if (Rules.canPlay(drawnCard, top, color)) {
          this._showToast('Drawn card is playable — click to play it or pass!', 2000);
          // Re-enable only that card
          sprite.setInteractive({ useHandCursor: true });
          sprite.on('pointerover', () => this._hoverCard(sprite, true, true));
          sprite.on('pointerout',  () => this._hoverCard(sprite, false));
          sprite.on('pointerdown', () => {
            if (this._locked) return;
            this._locked = true;
            sprite.disableInteractive();
            if (Rules.isWild(drawnCard)) {
              this._pickColor(c => this._executePlay(0, drawnCard, sprite, c));
            } else {
              this._executePlay(0, drawnCard, sprite, null);
            }
          });

          // Add a pass button (draw pile click = pass)
          this._locked = false;
          this._drawPileSprite.removeAllListeners('pointerdown');
          this._drawPileSprite.once('pointerdown', () => {
            if (this._locked) return;
            this._locked = true;
            sprite.disableInteractive();
            GameState.advanceTurn();
            this.time.delayedCall(300, () => this._startTurn());
          });
        } else {
          // Must pass turn
          GameState.advanceTurn();
          this.time.delayedCall(400, () => this._startTurn());
        }
      },
    });
  }

  _onUnoButton() {
    SoundManager.playUno();
    GameState.setCalledUno(0);
    this._drawUnoBtn(false);
    this._showUnoBanner('You');
    this._showToast('UNO declared!', 1200);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  AI Turn
  // ─────────────────────────────────────────────────────────────────────────

  _doAITurn(playerIdx) {
    if (GameState.gameOver) return;

    const player = GameState.players[playerIdx];
    const top    = GameState.getTopCard();
    const color  = GameState.currentColor;
    const best   = AI.chooseBestCard(player.hand, top, color);

    if (!best) {
      // Draw a card
      SoundManager.playCardDraw();
      const drawn = GameState.drawOneCard(playerIdx);
      if (drawn) {
        const newIdx = player.hand.length - 1;
        const sprite = this.add.image(this._drawX, this._centerY - 5, 'card_back')
          .setScale(1.1).setDepth(20);
        this._cardSprites[playerIdx].push(sprite);
        const pos = this._getCardTargetPosition(playerIdx, newIdx, player.hand.length);
        this.tweens.add({
          targets: sprite, x: pos.x, y: pos.y, angle: pos.angle || 0,
          duration: 300, ease: 'Back.Out',
          onComplete: () => {
            this._updateDrawPileCount();
            this._updateHUD();
            this._repositionHand(playerIdx);

            // Check if drawn card can be played
            if (Rules.canPlay(drawn, GameState.getTopCard(), GameState.currentColor)) {
              const chosenColor = Rules.isWild(drawn) ? AI.chooseBestColor(player.hand) : null;
              this.time.delayedCall(600, () => {
                const drawnSpriteIdx = this._cardSprites[playerIdx].length - 1;
                const drawnSprite    = this._cardSprites[playerIdx][drawnSpriteIdx];
                this._executePlay(playerIdx, drawn, drawnSprite, chosenColor);
              });
            } else {
              GameState.advanceTurn();
              this.time.delayedCall(400, () => this._startTurn());
            }
          },
        });
      } else {
        GameState.advanceTurn();
        this.time.delayedCall(400, () => this._startTurn());
      }
    } else {
      // Play the best card
      const cardIdx = player.hand.indexOf(best);
      const sprite  = this._cardSprites[playerIdx][cardIdx];
      const chosen  = Rules.isWild(best) ? AI.chooseBestColor(player.hand) : null;

      // Brief highlight
      this.tweens.add({
        targets: sprite, scaleX: 1.22, scaleY: 1.22,
        duration: 180, yoyo: true, ease: 'Back.Out',
        onComplete: () => {
          this._executePlay(playerIdx, best, sprite, chosen);
        },
      });
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Play Execution
  // ─────────────────────────────────────────────────────────────────────────

  _executePlay(playerIdx, card, sprite, chosenColor) {
    const player = GameState.players[playerIdx];
    const handIdx = player.hand.indexOf(card);

    // Animate card to discard pile
    sprite.setDepth(30);
    const targetRot = Phaser.Math.FloatBetween(-20, 20);
    const discardX  = this._discX;
    const discardY  = this._centerY - 5;

    this.tweens.add({
      targets:  sprite,
      x:        discardX,
      y:        discardY,
      angle:    targetRot,
      scaleX:   1.15,
      scaleY:   1.15,
      duration: 340,
      ease:     'Cubic.Out',
      onComplete: () => {
        // Flip texture to correct card face
        sprite.setTexture(card.key);

        SoundManager.playCardPlay();

        // Update game state
        GameState.playCard(card, playerIdx, chosenColor);
        this._updateDiscardDisplay();
        this._updateDrawPileCount();
        this._updateColorIndicator();

        // Remove sprite from tracking
        this._cardSprites[playerIdx].splice(handIdx, 1);
        sprite.destroy();

        // Reposition remaining hand
        this._repositionHand(playerIdx);
        this._updateHUD();

        // UNO check
        if (player.hand.length === 1) {
          if (!player.isHuman) {
            GameState.setCalledUno(playerIdx);
            this._showUnoBanner(player.name);
          } else {
            this._drawUnoBtn(true);
            this._showToast('You have 1 card! Press UNO!', 2200);
          }
        }

        if (GameState.gameOver) {
          this.time.delayedCall(600, () => this._showWinScreen(GameState.winner));
          return;
        }

        // Apply card effect
        const effect = Rules.applyEffect(card, this._numPlayers);

        if (effect.reverse) {
          SoundManager.playReverse();
          GameState.reverseDirection();
        }
        if (card.value === 'skip') SoundManager.playSkip();
        if (card.value === 'wild' || card.value === 'wild4') SoundManager.playWild();

        // Handle draws on next player
        if (effect.drawCount > 0) {
          // Draw cards for the NEXT player, then skip them
          const nextIdx = GameState.getNextPlayerIdx();
          const drawn   = GameState.drawCards(nextIdx, effect.drawCount);
          this.time.delayedCall(350, () => {
            this._animateDrawCards(nextIdx, drawn, () => {
              GameState.advanceTurn(2); // advance 2 steps: skip the penalised player
              this._startTurn();
            });
          });
        } else if (effect.skip) {
          // Skip — advance 2 positions (past the skipped player)
          GameState.advanceTurn(2);
          this.time.delayedCall(300, () => this._startTurn());
        } else {
          GameState.advanceTurn(1);
          this.time.delayedCall(300, () => this._startTurn());
        }
      },
    });
  }

  /** Animate N cards flying from draw pile to a player's hand */
  _animateDrawCards(playerIdx, cards, onDone) {
    if (!cards || cards.length === 0) { onDone && onDone(); return; }
    let completed = 0;
    const hand = GameState.players[playerIdx].hand;

    cards.forEach((card, i) => {
      SoundManager.playCardDraw();
      const textureKey = playerIdx === 0 ? card.key : 'card_back';
      const sprite = this.add.image(this._drawX, this._centerY - 5, textureKey)
        .setScale(1.1).setDepth(20 + i);
      const newIdx = hand.length - cards.length + i;
      const pos    = this._getCardTargetPosition(playerIdx, newIdx, hand.length);
      this._cardSprites[playerIdx].push(sprite);

      this.time.delayedCall(i * 120, () => {
        this.tweens.add({
          targets:  sprite,
          x: pos.x, y: pos.y, angle: pos.angle || 0,
          duration: 320, ease: 'Back.Out',
          onComplete: () => {
            completed++;
            this._repositionHand(playerIdx);
            this._updateHUD();
            this._updateDrawPileCount();
            if (completed === cards.length) {
              onDone && onDone();
            }
          },
        });
      });
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Hand Layout
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Return target {x, y, angle} for card at index i in player p's hand.
   */
  _getCardTargetPosition(playerIdx, cardIdx, handSize) {
    const { W, H } = this;

    if (playerIdx === 0) {
      // Human — arc at bottom
      return this._arcPosition(
        W / 2, H + 380,   // arc centre (below screen)
        420,               // radius
        cardIdx, handSize,
        -Math.PI / 2,      // arc centre angle
        Math.min(Math.PI * 0.38, handSize * 0.052)  // half-span
      );
    }

    const aiPos = playerIdx - 1; // 0=top, 1=left, 2=right

    if (aiPos === 0) {
      // AI top — horizontal row
      return this._rowPosition(W / 2, 60, cardIdx, handSize, 'horizontal');
    }
    if (aiPos === 1) {
      // AI left — vertical row
      return this._rowPosition(52, H / 2 - 10, cardIdx, handSize, 'vertical');
    }
    // AI right
    return this._rowPosition(W - 52, H / 2 - 10, cardIdx, handSize, 'vertical');
  }

  _arcPosition(cx, cy, radius, idx, total, centerAngle, halfSpan) {
    const t = total === 1 ? 0 : (idx / (total - 1)) - 0.5;
    const angle = centerAngle + t * halfSpan * 2;
    const x   = cx + radius * Math.cos(angle);
    const y   = cy + radius * Math.sin(angle);
    const rot = Phaser.Math.RadToDeg(angle - centerAngle) * 1.1;
    return { x, y, angle: rot };
  }

  _rowPosition(cx, cy, idx, total, orientation) {
    const overlap = Math.min(36, 240 / Math.max(total, 1));
    const span    = (total - 1) * overlap;
    if (orientation === 'horizontal') {
      const x = cx - span / 2 + idx * overlap;
      return { x, y: cy, angle: 0 };
    } else {
      const y = cy - span / 2 + idx * overlap;
      return { x: cx, y, angle: 90 };
    }
  }

  /** Reposition all sprites in a single player's hand */
  _repositionHand(playerIdx) {
    const hand    = GameState.players[playerIdx].hand;
    const sprites = this._cardSprites[playerIdx];

    sprites.forEach((sprite, i) => {
      if (!sprite || !sprite.active) return;
      const pos = this._getCardTargetPosition(playerIdx, i, hand.length);
      this.tweens.add({
        targets:  sprite,
        x: pos.x, y: pos.y,
        angle: pos.angle || 0,
        duration: 220, ease: 'Cubic.Out',
      });
    });
  }

  /** Reposition all hands */
  _repositionAllHands() {
    for (let p = 0; p < this._numPlayers; p++) {
      this._repositionHand(p);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Card Hover Effect
  // ─────────────────────────────────────────────────────────────────────────

  _hoverCard(sprite, enter, canPlay = true) {
    if (!sprite || !sprite.active) return;
    if (enter) {
      this.tweens.killTweensOf(sprite);
      this.tweens.add({
        targets:  sprite,
        y:        sprite.y - 22,
        scaleX:   1.22, scaleY: 1.22,
        duration: 140, ease: 'Back.Out',
      });
      sprite.setTint(canPlay ? 0xffffff : 0xff6666);
    } else {
      this.tweens.killTweensOf(sprite);
      const origPos = this._getCardTargetPosition(
        0,
        this._cardSprites[0].indexOf(sprite),
        GameState.players[0].hand.length
      );
      this.tweens.add({
        targets:  sprite,
        y: origPos.y, scaleX: 1.1, scaleY: 1.1,
        duration: 140, ease: 'Cubic.Out',
      });
      sprite.clearTint();
    }
  }

  _shakeCard(sprite) {
    if (!sprite || !sprite.active) return;
    const ox = sprite.x;
    this.tweens.add({
      targets: sprite,
      x: ox + 10, duration: 50, yoyo: true, repeat: 5,
      ease: 'Linear',
      onComplete: () => { sprite.x = ox; },
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  HUD / Display Updates
  // ─────────────────────────────────────────────────────────────────────────

  _updateDiscardDisplay() {
    const top = GameState.getTopCard();
    if (!top) return;

    this._discardPileSprite.setTexture(top.key).setVisible(true).setScale(1.15);
    this._discardPileSprite.setAngle(Phaser.Math.FloatBetween(-18, 18));

    this.tweens.add({
      targets:  this._discardPileSprite,
      scaleX:   1.15, scaleY: 1.15,
      duration: 200, ease: 'Back.Out',
    });
  }

  _updateDrawPileCount() {
    const count = GameState.drawPile.length;
    this._drawPileCount.setText(`${count} left`);
    this._drawPileSprite.setAlpha(count > 0 ? 1 : 0.35);
  }

  _updateTurnHighlight(playerIdx) {
    const gfx = this._turnHighlight;
    gfx.clear();
    const { W, H } = this;

    // Glow under the active player area
    const zones = [
      { x: W / 2, y: H - 10, w: 600, h: 120 },    // human bottom
      { x: W / 2, y: 10,     w: 600, h: 100 },    // AI top
      { x: 10,    y: H / 2,  w: 100, h: 300 },    // AI left
      { x: W - 10, y: H / 2, w: 100, h: 300 },    // AI right
    ];
    const z = zones[playerIdx];
    if (!z) return;

    const col = playerIdx === 0 ? 0xa855f7 : 0xf472b6;
    gfx.fillStyle(col, 0.1);
    gfx.fillRoundedRect(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h, 18);
    gfx.lineStyle(2, col, 0.35);
    gfx.strokeRoundedRect(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h, 18);

    // Pulse the turn label
    const lbl = this._playerLabels[playerIdx];
    if (lbl) {
      this.tweens.add({
        targets: lbl, alpha: 0.5, duration: 500,
        yoyo: true, repeat: 2, ease: 'Sine.easeInOut',
        onComplete: () => lbl.setAlpha(1),
      });
    }
  }

  _updateDirectionArrow() {
    const arrow = GameState.direction === 1 ? '⟳' : '⟲';
    this._directionArrow.setText(arrow);
  }

  _updateColorIndicator() {
    const gfx = this._colorIndicator;
    gfx.clear();
    const colorHex = {
      red:    0xE8392A,
      yellow: 0xF5C518,
      green:  0x1DA462,
      blue:   0x1A73E8,
    };
    const col = colorHex[GameState.currentColor] || 0x888888;
    gfx.fillStyle(col, 0.85);
    gfx.fillCircle(this._discX + 62, this._centerY - 5, 12);
    gfx.lineStyle(2, 0xffffff, 0.6);
    gfx.strokeCircle(this._discX + 62, this._centerY - 5, 12);
  }

  _updateHUD() {
    GameState.players.forEach((p, i) => {
      const count = p.hand.length;
      if (this._handCountTexts[i]) {
        this._handCountTexts[i].setText(`${count} card${count !== 1 ? 's' : ''}`);
      }
      if (this._playerLabels[i]) {
        const isCurrent = GameState.currentPlayerIdx === i;
        this._playerLabels[i].setColor(
          isCurrent ? '#f0abfc' : (i === 0 ? '#c084fc' : 'rgba(237,232,255,0.55)')
        );
      }
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Color Picker
  // ─────────────────────────────────────────────────────────────────────────

  _pickColor(callback) {
    this._awaitingColor         = true;
    this._pendingColorCallback  = callback;
    document.getElementById('color-picker').classList.remove('hidden');
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  UNO Banner
  // ─────────────────────────────────────────────────────────────────────────

  _showUnoBanner(playerName) {
    const banner = document.getElementById('uno-banner');
    banner.classList.remove('hidden');
    banner.classList.add('show');
    banner.textContent = playerName === 'You' ? 'UNO!' : `${playerName}: UNO!`;
    SoundManager.playUno();

    clearTimeout(this._unoTimer);
    this._unoTimer = setTimeout(() => {
      banner.classList.remove('show');
      setTimeout(() => banner.classList.add('hidden'), 500);
    }, 1800);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Toast
  // ─────────────────────────────────────────────────────────────────────────

  _showToast(msg, duration = 2000) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden', 'show');
    void el.offsetWidth; // reflow
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.classList.add('hidden'), 400);
    }, duration);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Win Screen
  // ─────────────────────────────────────────────────────────────────────────

  _showWinScreen(winner) {
    SoundManager.playWin();
    this._spawnConfetti();

    const screen   = document.getElementById('win-screen');
    const title    = document.getElementById('win-title');
    const subtitle = document.getElementById('win-subtitle');
    const trophy   = document.getElementById('win-trophy');

    if (winner.isHuman) {
      title.textContent    = '🎉 You Win!';
      subtitle.textContent = 'Fantastic! You beat all the CPUs!';
      trophy.textContent   = '🏆';
    } else {
      title.textContent    = `${winner.name} Wins!`;
      subtitle.textContent = 'Better luck next time! Try again?';
      trophy.textContent   = '💀';
    }

    screen.classList.remove('hidden');
  }

  _spawnConfetti() {
    const container = document.getElementById('win-confetti');
    container.innerHTML = '';
    const colors = ['#E8392A','#F5C518','#1DA462','#1A73E8','#a855f7','#f472b6'];
    for (let i = 0; i < 80; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left    = `${Math.random() * 100}%`;
      piece.style.width   = `${6 + Math.random() * 8}px`;
      piece.style.height  = `${8 + Math.random() * 10}px`;
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDuration  = `${2 + Math.random() * 3}s`;
      piece.style.animationDelay     = `${Math.random() * 1.5}s`;
      container.appendChild(piece);
    }
  }
}
