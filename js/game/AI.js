/**
 * AI.js
 * CPU opponent decision making.
 * Strategy (best → worst): action card > colour-match number > type-match > wild+4 > wild
 */
const AI = {

  /**
   * Choose the best card to play from the AI's hand.
   * @param {object[]} hand        - Array of card objects
   * @param {object}   topCard     - Current discard top card
   * @param {string}   currentColor - Active colour
   * @returns {object|null} - Card to play, or null if should draw
   */
  chooseBestCard(hand, topCard, currentColor) {
    const playable = hand.filter(c => Rules.canPlay(c, topCard, currentColor));
    if (playable.length === 0) return null;

    // Score each playable card (higher = better to play now)
    const scored = playable.map(c => ({ card: c, score: this._score(c, currentColor, hand.length) }));
    scored.sort((a, b) => b.score - a.score);

    return scored[0].card;
  },

  /**
   * Heuristic score for a card.
   * Prefer action cards over numbers; save wilds for when stuck.
   */
  _score(card, currentColor, handSize) {
    let s = 0;

    // Colour match bonus
    if (card.color === currentColor) s += 2;

    // Action card bonuses
    if (card.value === 'skip')    s += 4;
    if (card.value === 'reverse') s += 3;
    if (card.value === 'draw2')   s += 5;
    if (card.value === 'wild4')   s += (handSize <= 3 ? 8 : 1); // save wild4 unless almost out
    if (card.value === 'wild')    s += (handSize <= 2 ? 6 : 0); // save plain wild unless needed

    // Prefer higher numbers to keep low-value cards
    if (!isNaN(Number(card.value))) {
      s += Number(card.value) * 0.1; // tiny bonus for higher numbers
    }

    return s;
  },

  /**
   * Pick the best wild colour based on what the AI holds most of.
   * @param {object[]} hand
   * @returns {string} colour
   */
  chooseBestColor(hand) {
    const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
    hand.forEach(c => { if (counts[c.color] !== undefined) counts[c.color]++; });
    // Return colour with highest count (ties broken by order)
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  },
};
