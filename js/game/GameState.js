/**
 * GameState.js
 * Central game state — owns all mutable game data and provides
 * high-level methods used by GameScene.
 */
const GameState = {

  // ── State ──────────────────────────────────────────────────────────────────

  players:          [],   // [{ name, isHuman, hand: Card[], calledUno: bool }]
  currentPlayerIdx: 0,
  direction:        1,    // 1 = clockwise, -1 = counter-clockwise
  drawPile:         [],
  discardPile:      [],
  currentColor:     null,
  gameOver:         false,
  winner:           null,
  numPlayers:       2,

  // ── Init ───────────────────────────────────────────────────────────────────

  init(numPlayers) {
    this.numPlayers       = numPlayers;
    this.currentPlayerIdx = 0;
    this.direction        = 1;
    this.gameOver         = false;
    this.winner           = null;
    this.drawPile         = [];
    this.discardPile      = [];
    this.currentColor     = null;

    // Build players
    this.players = [];
    for (let i = 0; i < numPlayers; i++) {
      this.players.push({
        name:      i === 0 ? 'You' : `CPU ${i}`,
        isHuman:   i === 0,
        hand:      [],
        calledUno: false,
      });
    }

    // Shuffle deck
    this.drawPile = Deck.createShuffled();

    // Deal 7 cards each (deal one at a time per player, round-robin)
    for (let round = 0; round < 7; round++) {
      for (let p = 0; p < numPlayers; p++) {
        const card = this.drawPile.pop();
        if (card) this.players[p].hand.push(card);
      }
    }

    // First discard card — must not be a wild
    let firstCard;
    let attempts = 0;
    do {
      firstCard = this.drawPile.pop();
      if (firstCard.color === 'wild') {
        this.drawPile.unshift(firstCard); // return to bottom
        firstCard = null;
      }
      attempts++;
    } while (!firstCard && attempts < 50);

    if (!firstCard) {
      // Fallback safety: just use any card
      firstCard = this.drawPile.pop();
    }

    this.discardPile  = [firstCard];
    this.currentColor = firstCard.color;
  },

  // ── Accessors ──────────────────────────────────────────────────────────────

  getTopCard() {
    return this.discardPile[this.discardPile.length - 1];
  },

  getCurrentPlayer() {
    return this.players[this.currentPlayerIdx];
  },

  getNextPlayerIdx(steps = 1) {
    const n = this.players.length;
    return ((this.currentPlayerIdx + this.direction * steps) % n + n) % n;
  },

  // ── Mutation ───────────────────────────────────────────────────────────────

  advanceTurn(steps = 1) {
    const n = this.players.length;
    this.currentPlayerIdx = ((this.currentPlayerIdx + this.direction * steps) % n + n) % n;
  },

  reverseDirection() {
    this.direction *= -1;
  },

  /**
   * Draw one card from the draw pile for a player.
   * Auto-reshuffles if draw pile is empty.
   * @returns {object|null} drawn card
   */
  drawOneCard(playerIdx) {
    if (this.drawPile.length === 0) {
      const newPile = Deck.reshuffleDiscard(this.discardPile);
      this.drawPile = newPile;
    }
    const card = this.drawPile.pop();
    if (card) {
      this.players[playerIdx].hand.push(card);
    }
    return card || null;
  },

  /**
   * Draw N cards for a player (penalty or effect).
   * @returns {object[]} drawn cards
   */
  drawCards(playerIdx, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      const c = this.drawOneCard(playerIdx);
      if (c) drawn.push(c);
    }
    return drawn;
  },

  /**
   * Play a card from a player's hand to the discard pile.
   * @param {object} card
   * @param {number} playerIdx
   * @param {string|null} chosenColor  - For wild cards
   * @returns {boolean} success
   */
  playCard(card, playerIdx, chosenColor = null) {
    const player  = this.players[playerIdx];
    const cardIdx = player.hand.findIndex(c => c === card);
    if (cardIdx === -1) return false;

    player.hand.splice(cardIdx, 1);
    this.discardPile.push(card);

    // Update current colour
    if (card.color === 'wild') {
      this.currentColor = chosenColor || 'red';
    } else {
      this.currentColor = card.color;
    }

    player.calledUno = false;

    // Win check
    if (player.hand.length === 0) {
      this.gameOver = true;
      this.winner   = player;
    }

    return true;
  },

  // ── UNO State ──────────────────────────────────────────────────────────────

  setCalledUno(playerIdx) {
    this.players[playerIdx].calledUno = true;
  },
};
