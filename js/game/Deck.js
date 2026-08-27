/**
 * Deck.js
 * Builds and manages the standard 108-card UNO deck.
 *
 * Card object shape:
 *   { color: 'red'|'yellow'|'green'|'blue'|'wild',
 *     value: '0'-'9'|'skip'|'reverse'|'draw2'|'wild'|'wild4',
 *     key:   string  (Phaser texture key) }
 */
const Deck = {

  COLORS: ['red', 'yellow', 'green', 'blue'],

  NUMBER_VALUES: ['0','1','2','3','4','5','6','7','8','9'],

  ACTION_VALUES: ['skip', 'reverse', 'draw2'],

  /** Return a fully shuffled 108-card deck */
  createShuffled() {
    const cards = [];

    this.COLORS.forEach(color => {
      // One '0' per colour
      cards.push(this._card(color, '0'));

      // Two of '1'–'9' and action cards per colour
      for (let n = 1; n <= 9; n++) {
        cards.push(this._card(color, String(n)));
        cards.push(this._card(color, String(n)));
      }
      this.ACTION_VALUES.forEach(a => {
        cards.push(this._card(color, a));
        cards.push(this._card(color, a));
      });
    });

    // 4 Wild + 4 Wild Draw Four
    for (let i = 0; i < 4; i++) {
      cards.push(this._card('wild', 'wild'));
      cards.push(this._card('wild', 'wild4'));
    }

    this.shuffle(cards);
    return cards;
  },

  _card(color, value) {
    let key;
    if (color === 'wild') {
      key = value === 'wild4' ? 'wild4' : 'wild';
    } else if (['skip','reverse','draw2'].includes(value)) {
      key = `${color}_${value}`;
    } else {
      key = `${color}_${value}`;
    }
    return { color, value, key };
  },

  /** Fisher–Yates in-place shuffle */
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  },

  /** Make a fresh reshuffled draw pile from the discard pile (keep top) */
  reshuffleDiscard(discardPile) {
    const top  = discardPile.pop();
    const pile = [...discardPile];
    // Reset wild colour choices (colour stays 'wild' permanently for identity)
    discardPile.length = 0;
    discardPile.push(top);
    this.shuffle(pile);
    return pile;
  },
};
